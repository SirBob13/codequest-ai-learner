import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { nextHint } from '../_shared/hints.ts'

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
    const { challengeId } = await req.json()

    if (!challengeId) {
      return json({ error: 'Challenge ID is required' }, 400)
    }

    const serviceClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Authenticate the user.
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

    // Resolve the current active cycle (also ensures one exists).
    const { data: cycle, error: cycleError } = await serviceClient.rpc('ensure_daily_cycle').single()
    if (cycleError || !cycle) {
      console.error('ensure_daily_cycle error:', cycleError)
      return json({ error: 'Daily cycle unavailable' }, 500)
    }

    // Fetch the challenge content needed to generate context-aware hints.
    const { data: challenge, error: challengeError } = await serviceClient
      .from('challenges')
      .select(
        'id, title, description, difficulty, category, problem_statement, function_signature, example_input, example_output, expected_elements, hints'
      )
      .eq('id', challengeId)
      .single()

    if (challengeError || !challenge) {
      return json({ error: 'Challenge not found' }, 404)
    }

    // Guard: a completed task should not keep granting hints.
    const { data: attempt } = await serviceClient
      .from('user_challenge_attempts')
      .select('status, hints_used')
      .eq('user_id', user.id)
      .eq('challenge_id', challengeId)
      .eq('cycle_id', cycle.id)
      .maybeSingle()

    if (attempt?.status === 'completed') {
      return json({ error: 'Challenge already completed', code: 'ALREADY_COMPLETED' }, 409)
    }

    // Consume one hint (atomically) and use the new count to pick the tier.
    const { data: hintsUsed, error: hintError } = await serviceClient.rpc('consume_hint', {
      p_user_id: user.id,
      p_challenge_id: challengeId,
      p_cycle_id: cycle.id,
    })

    if (hintError) {
      console.error('consume_hint error:', hintError)
      return json({ error: 'Failed to record hint usage' }, 500)
    }

    const result = nextHint(challenge, (hintsUsed ?? 1) - 1)

    return json({
      hint: result,
      hintsUsed: hintsUsed,
    })
  } catch (error) {
    console.error('Unexpected error:', error)
    return json({ error: 'Internal server error' }, 500)
  }
})
