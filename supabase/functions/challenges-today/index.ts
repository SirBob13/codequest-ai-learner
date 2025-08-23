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
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? ''
    )

    const today = new Date().toISOString().split('T')[0]
    
    const { data: assignments, error: assignmentError } = await supabase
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
      .eq('assigned_date', today)
      .order('position')

    if (assignmentError) {
      console.error('Error fetching assignments:', assignmentError)
      return new Response(JSON.stringify({ error: 'Failed to fetch challenges' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // If no challenges for today, assign new ones
    if (!assignments || assignments.length === 0) {
      const { data: allChallenges } = await supabase
        .from('challenges')
        .select('id')
        .order('created_at')

      if (allChallenges && allChallenges.length >= 4) {
        // Randomly select 4 challenges
        const shuffled = allChallenges.sort(() => 0.5 - Math.random())
        const selected = shuffled.slice(0, 4)

        const assignmentData = selected.map((challenge, index) => ({
          challenge_id: challenge.id,
          assigned_date: today,
          position: index + 1
        }))

        await supabase
          .from('daily_challenge_assignments')
          .insert(assignmentData)

        // Fetch the newly assigned challenges
        const { data: newAssignments } = await supabase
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
          .eq('assigned_date', today)
          .order('position')

        return new Response(JSON.stringify({ challenges: newAssignments }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }
    }

    return new Response(JSON.stringify({ challenges: assignments }), {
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