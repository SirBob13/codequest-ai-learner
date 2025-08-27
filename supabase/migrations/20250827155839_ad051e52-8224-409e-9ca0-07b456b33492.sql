-- Fix RLS policies for user_challenge_attempts to allow service role access
-- Drop existing policies that might be too restrictive
DROP POLICY IF EXISTS "Users can create their own attempts" ON public.user_challenge_attempts;
DROP POLICY IF EXISTS "Users can update their own attempts" ON public.user_challenge_attempts;
DROP POLICY IF EXISTS "Users can view their own attempts" ON public.user_challenge_attempts;

-- Create new policies that work with edge functions
CREATE POLICY "Enable read access for users on their own attempts" 
ON public.user_challenge_attempts 
FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Enable insert for authenticated users" 
ON public.user_challenge_attempts 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Enable update for users on their own attempts" 
ON public.user_challenge_attempts 
FOR UPDATE 
USING (auth.uid() = user_id);

-- Also fix profiles policies to allow service role access in edge functions
-- Update profiles RLS to allow service role to read for leaderboard
CREATE POLICY "Enable service role read access for leaderboard" 
ON public.profiles 
FOR SELECT 
TO service_role
USING (true);

-- Allow service role to insert/update profiles for auto-creation
CREATE POLICY "Enable service role insert access" 
ON public.profiles 
FOR INSERT 
TO service_role
WITH CHECK (true);

CREATE POLICY "Enable service role update access" 
ON public.profiles 
FOR UPDATE 
TO service_role
USING (true);