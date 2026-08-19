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
    const serviceClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Determine the current user (optional — public visitors get "available").
    let userId: string | null = null
    const authHeader = req.headers.get('authorization')
    if (authHeader) {
      try {
        const userClient = createClient(
          Deno.env.get('SUPABASE_URL') ?? '',
          Deno.env.get('SUPABASE_ANON_KEY') ?? ''
        )
        const { data: { user } } = await userClient.auth.getUser(
          authHeader.replace('Bearer ', '')
        )
        userId = user?.id ?? null
      } catch {
        userId = null
      }
    }

    // Ensure the correct cycle is active for the current server time, then load it.
    const { data: cycle, error: cycleError } = await serviceClient.rpc('ensure_daily_cycle').single()
    if (cycleError || !cycle) {
      console.error('ensure_daily_cycle error:', cycleError)
      return json({ error: 'Failed to load daily cycle' }, 500)
    }

    const { data: assignments, error: assignmentError } = await serviceClient
      .from('daily_challenge_assignments')
      .select(`
        position,
        challenges (
          id,
          title,
          description,
          difficulty,
          category,
          xp_reward,
          time_estimate
        )
      `)
      .eq('cycle_id', cycle.id)
      .order('position')

    if (assignmentError) {
      console.error('Error fetching assignments:', assignmentError)
      return json({ error: 'Failed to fetch challenges' }, 500)
    }

    // Load the user's attempts for this cycle so the UI reflects real state.
    let statusMap: Record<string, string> = {}
    if (userId) {
      const { data: attempts } = await serviceClient
        .from('user_challenge_attempts')
        .select('challenge_id, status')
        .eq('user_id', userId)
        .eq('cycle_id', cycle.id)
      statusMap = (attempts ?? []).reduce<Record<string, string>>((acc, a) => {
        acc[a.challenge_id] = a.status
        return acc
      }, {})
    }

    const challenges = (assignments ?? []).map((assignment) => {
      const challenge = assignment.challenges
      return {
        position: assignment.position,
        id: challenge.id,
        title: challenge.title,
        description: challenge.description,
        difficulty: challenge.difficulty,
        category: challenge.category,
        xp_reward: challenge.xp_reward,
        time_estimate: challenge.time_estimate,
        status: statusMap[challenge.id] ?? 'available',
      }
    })

    return json({
      cycle: {
        number: cycle.cycle_number,
        activatedAt: cycle.activated_at,
        expiresAt: cycle.expires_at,
        serverTime: new Date().toISOString(),
      },
      challenges,
    })
  } catch (error) {
    console.error('Unexpected error:', error)
    return json({ error: 'Internal server error' }, 500)
  }
})
