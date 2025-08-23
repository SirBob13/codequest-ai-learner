import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Simple code execution simulation (in production, use secure Docker sandboxing)
const executeCode = async (code: string, language: string, testCases: any[]) => {
  try {
    // This is a simplified version - in production, use Docker containers
    const results = []
    
    for (const testCase of testCases) {
      try {
        let result
        if (language === 'javascript') {
          // Create a function and test it
          const funcCode = `(${code})`
          const func = eval(funcCode)
          result = func(testCase.input.nums || testCase.input.s || testCase.input.head || testCase.input.root, testCase.input.target)
        } else if (language === 'python') {
          // For Python, this would need a proper execution environment
          // This is just a placeholder
          result = testCase.output // Simplified for demo
        }
        
        const passed = JSON.stringify(result) === JSON.stringify(testCase.output)
        results.push({ passed, expected: testCase.output, actual: result })
      } catch (err) {
        results.push({ passed: false, error: err.message, expected: testCase.output, actual: null })
      }
    }
    
    return results
  } catch (error) {
    throw new Error(`Execution failed: ${error.message}`)
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const { challengeId, code, language } = await req.json()
    
    if (!challengeId || !code || !language) {
      return new Response(JSON.stringify({ error: 'Missing required fields' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? ''
    )

    // Get user from auth header
    const authHeader = req.headers.get('Authorization')
    const token = authHeader?.replace('Bearer ', '')
    
    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
    
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Authentication required' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Fetch challenge test cases
    const { data: challenge, error: challengeError } = await supabase
      .from('challenges')
      .select('test_cases, xp_reward')
      .eq('id', challengeId)
      .single()

    if (challengeError || !challenge) {
      return new Response(JSON.stringify({ error: 'Challenge not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Execute code against test cases
    const testResults = await executeCode(code, language, challenge.test_cases)
    const allPassed = testResults.every(result => result.passed)
    
    // Update or create user attempt
    const attemptData = {
      user_id: user.id,
      challenge_id: challengeId,
      status: allPassed ? 'completed' : 'failed',
      code: { [language]: code },
      xp_earned: allPassed ? challenge.xp_reward : 0,
      completed_at: allPassed ? new Date().toISOString() : null
    }

    const { error: upsertError } = await supabase
      .from('user_challenge_attempts')
      .upsert(attemptData, { 
        onConflict: 'user_id,challenge_id',
        ignoreDuplicates: false 
      })

    if (upsertError) {
      console.error('Error updating attempt:', upsertError)
    }

    // Update user profile if challenge completed
    if (allPassed) {
      const { error: profileError } = await supabase.rpc('increment', {
        table_name: 'profiles',
        column_name: 'total_xp',
        amount: challenge.xp_reward,
        user_id: user.id
      })

      if (profileError) {
        console.error('Error updating profile:', profileError)
      }
    }

    return new Response(JSON.stringify({
      success: allPassed,
      results: testResults,
      xpEarned: allPassed ? challenge.xp_reward : 0
    }), {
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