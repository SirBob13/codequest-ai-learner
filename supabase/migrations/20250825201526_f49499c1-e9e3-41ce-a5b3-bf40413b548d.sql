-- Fix RLS policies for profiles table - users should only see their own profiles by default
DROP POLICY IF EXISTS "Users can view all profiles" ON public.profiles;

-- Create secure profile viewing policy - users can only see their own profile
CREATE POLICY "Users can view their own profile" 
ON public.profiles 
FOR SELECT 
USING (auth.uid() = user_id);

-- Fix database function security by adding proper search path
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create secure function for incrementing profile values
CREATE OR REPLACE FUNCTION public.increment_profile_xp(
  user_profile_id uuid,
  xp_amount integer
)
RETURNS void AS $$
BEGIN
  UPDATE public.profiles 
  SET 
    total_xp = total_xp + xp_amount,
    challenges_completed = challenges_completed + 1,
    updated_at = now()
  WHERE user_id = user_profile_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;