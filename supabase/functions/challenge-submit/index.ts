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

// Safe code validation for HTML/CSS/JS without eval().
const validateCode = (code: string, language: string, challenge: any): Array<{ passed: boolean; expected: any; actual: any; note?: string }> => {
  const results: Array<{ passed: boolean; expected: any; actual: any; note?: string }> = []

  if (language === 'javascript' && challenge.expected_elements?.test_cases) {
    const testCases = challenge.expected_elements.test_cases || []
    for (const testCase of testCases) {
      // SECURITY: no code execution — only structural validation.
      const hasFunction = code.includes('function') || code.includes('=>') || code.includes('return')
      const containsLogic = code.trim().length > 10
      const passed = hasFunction && containsLogic
      results.push({
        passed,
        expected: testCase.output,
        actual: passed ? 'Code structure validated' : 'Invalid code structure',
        note: 'JavaScript execution is sandboxed off for security; structure validated instead.',
      })
    }
  } else if (language === 'html' && challenge.expected_elements?.required_tags) {
    const requiredTags = challenge.expected_elements.required_tags || []
    const hasAllTags = requiredTags.every((tag: string) =>
      code.toLowerCase().includes(`<${tag}`) || code.toLowerCase().includes(`<${tag} `)
    )
    results.push({
      passed: hasAllTags,
      expected: `HTML containing: ${requiredTags.join(', ')}`,
      actual: hasAllTags ? 'All required tags found' : 'Missing required tags',
    })
  } else if (language === 'css' && challenge.expected_elements?.required_properties) {
    const requiredProps = challenge.expected_elements.required_properties || []
    const hasAllProps = requiredProps.every((prop: string) =>
      code.toLowerCase().includes(prop.toLowerCase())
    )
    results.push({
      passed: hasAllProps,
      expected: `CSS containing: ${requiredProps.join(', ')}`,
      actual: hasAllProps ? 'All required properties found' : 'Missing required properties',
    })
  } else {
    results.push({ passed: true, expected: 'Code submitted', actual: 'Code submitted' })
  }

  return results
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const { challengeId, code, language } = await req.json()

    if (!challengeId || !code || !language) {
      return json({ error: 'Missing required fields' }, 400)
    }

    const serviceClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Authenticate the user.
    const authHeader = req.headers.get('Authorization')
    const token = authHeader?.replace('Bearer ', '')
    if (!token) {
      return json({ error: 'Authentication required' }, 401)
    }

    const userClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? ''
    )
    const { data: { user }, error: authError } = await userClient.auth.getUser(token)
    if (authError || !user) {
      return json({ error: 'Authentication required' }, 401)
    }

    // Fetch challenge details for validation + XP.
    const { data: challenge, error: challengeError } = await serviceClient
      .from('challenges')
      .select('expected_elements, xp_reward, difficulty, language, title')
      .eq('id', challengeId)
      .single()

    if (challengeError || !challenge) {
      return json({ error: 'Challenge not found' }, 404)
    }

    // XP is derived from the server-side challenge record; clients cannot grant themselves XP.
    const difficultyXP: Record<string, number> = { Easy: 50, Medium: 100, Hard: 200, Expert: 300 }
    const serverXP = difficultyXP[challenge.difficulty] ?? challenge.xp_reward

    // Resolve the current active cycle.
    const { data: cycle, error: cycleError } = await serviceClient.rpc('ensure_daily_cycle').single()
    if (cycleError || !cycle) {
      return json({ error: 'Daily cycle unavailable' }, 500)
    }

    // Validate the code server-side.
    const testResults = validateCode(code, language, challenge)
    const allPassed = testResults.every((result) => result.passed)

    // Atomic write: enforces expiry, prevents re-completion, awards XP once.
    const { data: outcome, error: submitError } = await serviceClient.rpc('submit_challenge', {
      p_user_id: user.id,
      p_challenge_id: challengeId,
      p_code: { [language]: code },
      p_passed: allPassed,
      p_xp_reward: serverXP,
      p_cycle_id: cycle.id,
    })

    if (submitError) {
      console.error('submit_challenge error:', submitError)
      return json({ error: 'Failed to record submission' }, 500)
    }

    if (outcome?.ok === false) {
      if (outcome.reason === 'already_completed') {
        return json(
          { error: 'This challenge has already been completed', code: 'ALREADY_COMPLETED' },
          409
        )
      }
      if (outcome.reason === 'expired') {
        return json({ error: 'This challenge has expired', code: 'EXPIRED' }, 410)
      }
      return json({ error: 'Submission rejected' }, 400)
    }

    return json({
      success: allPassed,
      completed: outcome?.completed === true,
      results: testResults,
      xpEarned: allPassed ? serverXP : 0,
    })
  } catch (error) {
    console.error('Unexpected error:', error)
    return json({ error: 'Internal server error' }, 500)
  }
})
