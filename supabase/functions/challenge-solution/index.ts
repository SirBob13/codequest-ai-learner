import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const url = new URL(req.url);
    const challengeId = url.pathname.split('/').pop();

    if (!challengeId) {
      return new Response(JSON.stringify({ error: 'Challenge ID is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? ''
    )

    // Get user from auth header
    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Authentication required' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { data: { user }, error: userError } = await supabase.auth.getUser(
      authHeader.replace('Bearer ', '')
    );

    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: 'Invalid token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if user has completed this challenge
    const { data: attempt, error: attemptError } = await supabase
      .from('user_challenge_attempts')
      .select('status')
      .eq('user_id', user.id)
      .eq('challenge_id', challengeId)
      .eq('status', 'completed')
      .single();

    if (attemptError || !attempt) {
      return new Response(
        JSON.stringify({ error: 'Challenge not completed yet' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { data: challenge, error } = await supabase
      .from('challenges')
      .select('example_output, function_signature, language, category, title')
      .eq('id', challengeId)
      .single()

    if (error || !challenge) {
      console.error('Error fetching solution:', error)
      return new Response(JSON.stringify({ error: 'Challenge not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Return the solution based on challenge type
    const solution = {
      languages: challenge.language || ['javascript'],
      code: challenge.function_signature || challenge.example_output || '// Solution code will be available here'
    }

    return new Response(JSON.stringify(solution), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  } catch (error) {
    console.error('Unexpected error:', error)
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})