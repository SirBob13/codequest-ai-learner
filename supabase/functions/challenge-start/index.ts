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

    const { data: challenge, error } = await serviceClient
      .from('challenges')
      .select('*')
      .eq('id', challengeId)
      .single()

    if (error || !challenge) {
      return json({ error: 'Challenge not found' }, 404)
    }

    // Resolve the current active cycle and check this task is still live.
    const { data: cycle, error: cycleError } = await serviceClient.rpc('ensure_daily_cycle').single()
    if (cycleError || !cycle) {
      return json({ error: 'Daily cycle unavailable' }, 500)
    }

    const { data: assignment } = await serviceClient
      .from('daily_challenge_assignments')
      .select('cycle_id')
      .eq('challenge_id', challengeId)
      .eq('cycle_id', cycle.id)
      .maybeSingle()

    const expired = !assignment || new Date(cycle.expires_at).getTime() <= Date.now()

    // Load (or lazily create) the user's attempt so "In Progress" is persisted.
    let status = 'available'
    let savedCode: Record<string, unknown> | null = null
    if (!expired) {
      const { data: attempt } = await serviceClient
        .from('user_challenge_attempts')
        .select('status, code')
        .eq('user_id', user.id)
        .eq('challenge_id', challengeId)
        .eq('cycle_id', cycle.id)
        .maybeSingle()

      if (attempt?.status) {
        status = attempt.status
        savedCode = (attempt.code as Record<string, unknown>) ?? null
      } else {
        // First open of an available task -> mark in progress.
        const { error: startError } = await serviceClient
          .from('user_challenge_attempts')
          .upsert(
            {
              user_id: user.id,
              challenge_id: challengeId,
              cycle_id: cycle.id,
              status: 'in_progress',
              code: {},
            },
            { onConflict: 'user_id,challenge_id,cycle_id', ignoreDuplicates: true }
          )
        if (!startError) {
          status = 'in_progress'
        }
      }
    }

    return json({
      challenge,
      status: expired ? 'expired' : status,
      savedCode,
      cycle: {
        number: cycle.cycle_number,
        expiresAt: cycle.expires_at,
        serverTime: new Date().toISOString(),
      },
    })
  } catch (error) {
    console.error('Unexpected error:', error)
    return json({ error: 'Internal server error' }, 500)
  }
})
