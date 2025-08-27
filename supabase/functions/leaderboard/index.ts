import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Get current user (if authenticated)
    let currentUserId = null;
    const authHeader = req.headers.get('authorization');
    if (authHeader) {
      // Create a client with anon key for auth verification
      const userSupabase = createClient(
        Deno.env.get('SUPABASE_URL') ?? '',
        Deno.env.get('SUPABASE_ANON_KEY') ?? ''
      );
      
      const { data: { user } } = await userSupabase.auth.getUser(
        authHeader.replace('Bearer ', '')
      );
      currentUserId = user?.id;
    }

    // Get top users by XP with rank using service role
    const { data: topUsers, error: topError } = await supabase
      .from('profiles')
      .select('user_id, display_name, total_xp, level, current_streak, challenges_completed')
      .order('total_xp', { ascending: false })
      .limit(10);

    if (topError) {
      console.error('Leaderboard error:', topError);
      return new Response(
        JSON.stringify({ error: 'Failed to fetch leaderboard' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Add rank and format leaderboard
    const leaderboard = topUsers?.map((user, index) => ({
      rank: index + 1,
      userId: user.user_id,
      username: user.display_name || `User${user.user_id.slice(0, 8)}`,
      level: user.level || 0,
      xp: user.total_xp || 0,
      streak: user.current_streak || 0,
      challengesCompleted: user.challenges_completed || 0,
      isCurrentUser: user.user_id === currentUserId
    })) || [];

    // If current user is not in top 10, find their position
    let currentUserEntry = null;
    if (currentUserId && !leaderboard.some(entry => entry.isCurrentUser)) {
      // Get user's profile
      const { data: userProfile } = await supabase
        .from('profiles')
        .select('user_id, display_name, total_xp, level, current_streak, challenges_completed')
        .eq('user_id', currentUserId)
        .maybeSingle();

      if (userProfile) {
        // Count how many users have more XP
        const { count } = await supabase
          .from('profiles')
          .select('*', { count: 'exact', head: true })
          .gt('total_xp', userProfile.total_xp);

        const userRank = (count || 0) + 1;

        currentUserEntry = {
          rank: userRank,
          userId: userProfile.user_id,
          username: userProfile.display_name || `User${userProfile.user_id.slice(0, 8)}`,
          level: userProfile.level || 0,
          xp: userProfile.total_xp || 0,
          streak: userProfile.current_streak || 0,
          challengesCompleted: userProfile.challenges_completed || 0,
          isCurrentUser: true
        };
      }
    }

    return new Response(
      JSON.stringify({
        leaderboard,
        currentUserEntry,
        totalUsers: topUsers?.length || 0
      }),
      { 
        status: 200, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );

  } catch (error) {
    console.error('Leaderboard error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});