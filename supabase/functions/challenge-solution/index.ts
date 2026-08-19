import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const url = new URL(req.url)
    const challengeId = url.pathname.split('/').pop()

    if (!challengeId) {
      return json({ error: 'Challenge ID is required' }, 400)
    }

    const serviceClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const authHeader = req.headers.get('authorization')
    if (!authHeader) {
      return json({ error: 'Authentication required' }, 401)
    }

    const userClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? ''
    )
    const { data: { user }, error: userError } = await userClient.auth.getUser(
      authHeader.replace('Bearer ', '')
    )
    if (userError || !user) {
      return json({ error: 'Invalid token' }, 401)
    }

    const { data: cycle, error: cycleError } = await serviceClient.rpc('ensure_daily_cycle').single()
    if (cycleError || !cycle) {
      return json({ error: 'Daily cycle unavailable' }, 500)
    }

    // Only reveal the solution once the user has completed this cycle's task.
    const { data: attempt } = await serviceClient
      .from('user_challenge_attempts')
      .select('status')
      .eq('user_id', user.id)
      .eq('challenge_id', challengeId)
      .eq('cycle_id', cycle.id)
      .eq('status', 'completed')
      .maybeSingle()

    if (!attempt) {
      return json({ error: 'Challenge not completed yet' }, 403)
    }

    const { data: challenge, error } = await serviceClient
      .from('challenges')
      .select('example_output, function_signature, language, category, title')
      .eq('id', challengeId)
      .single()

    if (error || !challenge) {
      return json({ error: 'Challenge not found' }, 404)
    }

    const solution = {
      languages: challenge.language || ['javascript'],
      code: challenge.function_signature || challenge.example_output || '// Solution code will be available here',
    }

    return json(solution)
  } catch (error) {
    console.error('Unexpected error:', error)
    return json({ error: 'Internal server error' }, 500)
  }
})
