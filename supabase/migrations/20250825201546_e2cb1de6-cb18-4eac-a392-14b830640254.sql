-- Fix the remaining database function that needs search_path security
CREATE OR REPLACE FUNCTION public.rotate_daily_challenges()
RETURNS void AS $$
BEGIN
  -- Clear previous day assignments
  DELETE FROM daily_challenge_assignments 
  WHERE assigned_date < CURRENT_DATE;
  
  -- Assign new challenges for today (4 challenges: mix of HTML, CSS, JS)
  INSERT INTO daily_challenge_assignments (challenge_id, position, assigned_date)
  SELECT 
    id, 
    ROW_NUMBER() OVER (ORDER BY RANDOM()), 
    CURRENT_DATE
  FROM challenges 
  WHERE category IN ('HTML', 'CSS', 'JavaScript')
  ORDER BY RANDOM()
  LIMIT 4;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;