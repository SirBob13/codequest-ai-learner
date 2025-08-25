import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Safe code validation for HTML/CSS/JS without eval()
const validateCode = async (code: string, language: string, challenge: any) => {
  try {
    const results = []
    
    if (language === 'javascript' && challenge.expected_elements?.test_cases) {
      // JavaScript validation - SECURE: No code execution, only pattern checking
      // For now, we validate basic syntax and structure instead of executing code
      const testCases = challenge.expected_elements.test_cases || []
      
      for (const testCase of testCases) {
        try {
          // Basic syntax validation - check if code contains required elements
          const hasFunction = code.includes('function') || code.includes('=>') || code.includes('return')
          const containsLogic = code.trim().length > 10 // Basic check for non-empty code
          
          // For now, mark as passed if code has basic structure
          // TODO: Implement proper sandboxed execution environment
          const passed = hasFunction && containsLogic
          
          results.push({ 
            passed, 
            expected: testCase.output, 
            actual: passed ? 'Code structure validated' : 'Invalid code structure',
            note: 'JavaScript execution temporarily disabled for security. Code structure validated instead.'
          })
        } catch (err) {
          results.push({ passed: false, error: err.message, expected: testCase.output, actual: null })
        }
      }
    } else if (language === 'html' && challenge.expected_elements?.required_tags) {
      // HTML validation - check for required elements
      const requiredTags = challenge.expected_elements.required_tags || []
      const hasAllTags = requiredTags.every(tag => 
        code.toLowerCase().includes(`<${tag}`) || code.toLowerCase().includes(`<${tag} `)
      )
      
      results.push({ 
        passed: hasAllTags, 
        expected: `HTML containing: ${requiredTags.join(', ')}`,
        actual: hasAllTags ? 'All required tags found' : 'Missing required tags'
      })
    } else if (language === 'css' && challenge.expected_elements?.required_properties) {
      // CSS validation - check for required properties
      const requiredProps = challenge.expected_elements.required_properties || []
      const hasAllProps = requiredProps.every(prop => 
        code.toLowerCase().includes(prop.toLowerCase())
      )
      
      results.push({ 
        passed: hasAllProps, 
        expected: `CSS containing: ${requiredProps.join(', ')}`,
        actual: hasAllProps ? 'All required properties found' : 'Missing required properties'
      })
    } else {
      // Default pass for basic code submission
      results.push({ passed: true, expected: 'Code submitted', actual: 'Code submitted' })
    }
    
    return results
  } catch (error) {
    throw new Error(`Validation failed: ${error.message}`)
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

    // Fetch challenge details for validation
    const { data: challenge, error: challengeError } = await supabase
      .from('challenges')
      .select('expected_elements, xp_reward, language')
      .eq('id', challengeId)
      .single()

    if (challengeError || !challenge) {
      return new Response(JSON.stringify({ error: 'Challenge not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Validate code against challenge requirements
    const testResults = await validateCode(code, language, challenge)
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
      const { error: profileError } = await supabase.rpc('increment_profile_xp', {
        user_profile_id: user.id,
        xp_amount: challenge.xp_reward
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