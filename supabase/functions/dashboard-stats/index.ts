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

    // Get user from auth header
    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'No authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create a client with the user token for auth context
    const userSupabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? ''
    );

    const { data: { user }, error: userError } = await userSupabase.auth.getUser(
      authHeader.replace('Bearer ', '')
    );

    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: 'Invalid token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get or create user profile using service role
    let { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();

    if (profileError) {
      console.error('Profile error:', profileError);
      return new Response(
        JSON.stringify({ error: 'Failed to fetch profile' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create profile if it doesn't exist
    if (!profile) {
      const { data: newProfile, error: createError } = await supabase
        .from('profiles')
        .insert({
          user_id: user.id,
          display_name: user.email?.split('@')[0] || 'User',
          total_xp: 0,
          level: 0,
          current_streak: 0,
          best_streak: 0,
          challenges_completed: 0
        })
        .select()
        .single();

      if (createError) {
        console.error('Profile creation error:', createError);
        return new Response(
          JSON.stringify({ error: 'Failed to create profile' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      profile = newProfile;
    }

    // Get today's daily challenges
    const { data: dailyChallenges, error: dailyError } = await supabase
      .from('daily_challenge_assignments')
      .select('challenge_id')
      .eq('assigned_date', new Date().toISOString().split('T')[0]);

    if (dailyError) {
      console.error('Daily challenges error:', dailyError);
      return new Response(
        JSON.stringify({ error: 'Failed to fetch daily challenges' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get completed challenges for today
    const today = new Date().toISOString().split('T')[0];
    const { data: completedToday, error: completedError } = await supabase
      .from('user_challenge_attempts')
      .select('challenge_id')
      .eq('user_id', user.id)
      .eq('status', 'completed')
      .gte('completed_at', `${today}T00:00:00.000Z`)
      .lt('completed_at', `${today}T23:59:59.999Z`);

    if (completedError) {
      console.error('Completed challenges error:', completedError);
    }

    const totalDailyChallenges = dailyChallenges?.length || 4;
    const completedDailyChallenges = completedToday?.length || 0;
    const progressPercentage = totalDailyChallenges > 0 
      ? Math.round((completedDailyChallenges / totalDailyChallenges) * 100) 
      : 0;

    // Calculate XP progress to next level
    const currentXP = profile.total_xp || 0;
    const currentLevel = profile.level || 0;
    const xpForCurrentLevel = currentLevel * 1000;
    const xpForNextLevel = (currentLevel + 1) * 1000;
    const xpProgress = currentXP - xpForCurrentLevel;
    const xpNeeded = xpForNextLevel - xpForCurrentLevel;
    const xpProgressPercentage = Math.round((xpProgress / xpNeeded) * 100);

    const stats = {
      todaysProgress: {
        completed: completedDailyChallenges,
        total: totalDailyChallenges,
        percentage: progressPercentage
      },
      level: {
        current: currentLevel,
        xpProgress: xpProgress,
        xpNeeded: xpNeeded,
        xpProgressPercentage: xpProgressPercentage,
        totalXP: currentXP
      },
      streak: {
        current: profile.current_streak || 0,
        best: profile.best_streak || 0
      },
      totalChallengesCompleted: profile.challenges_completed || 0
    };

    return new Response(
      JSON.stringify(stats),
      { 
        status: 200, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );

  } catch (error) {
    console.error('Dashboard stats error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});