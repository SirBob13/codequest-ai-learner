-- Update profiles table to support level calculation and better streak tracking
ALTER TABLE public.profiles 
ADD COLUMN level integer NOT NULL DEFAULT 0,
ADD COLUMN last_challenge_date date,
ADD COLUMN best_streak integer NOT NULL DEFAULT 0;

-- Create function to calculate level from XP (every 1000 XP = 1 level)
CREATE OR REPLACE FUNCTION public.calculate_level(total_xp integer)
RETURNS integer
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT FLOOR(total_xp / 1000.0)::integer;
$$;

-- Create function to update user progress after challenge completion
CREATE OR REPLACE FUNCTION public.update_user_progress(
  user_profile_id uuid, 
  xp_amount integer
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  current_date_val date := CURRENT_DATE;
  last_date date;
  current_streak_val integer;
BEGIN
  -- Get current streak and last challenge date
  SELECT current_streak, last_challenge_date 
  INTO current_streak_val, last_date
  FROM public.profiles 
  WHERE user_id = user_profile_id;
  
  -- Calculate new streak
  IF last_date IS NULL THEN
    -- First challenge ever
    current_streak_val := 1;
  ELSIF last_date = current_date_val THEN
    -- Already completed a challenge today, keep streak
    current_streak_val := current_streak_val;
  ELSIF last_date = current_date_val - INTERVAL '1 day' THEN
    -- Completed yesterday, increment streak
    current_streak_val := current_streak_val + 1;
  ELSE
    -- Gap in dates, reset streak
    current_streak_val := 1;
  END IF;
  
  -- Update profile with new XP, level, streak, and completion info
  UPDATE public.profiles 
  SET 
    total_xp = total_xp + xp_amount,
    level = calculate_level(total_xp + xp_amount),
    challenges_completed = challenges_completed + 1,
    current_streak = current_streak_val,
    best_streak = GREATEST(best_streak, current_streak_val),
    last_challenge_date = current_date_val,
    updated_at = now()
  WHERE user_id = user_profile_id;
END;
$$;