-- Create demo users for the leaderboard (using fake UUIDs)
-- First ensure we have some demo profiles to show on leaderboard
INSERT INTO public.profiles (user_id, display_name, total_xp, level, current_streak, best_streak, challenges_completed) 
VALUES 
  ('11111111-1111-1111-1111-111111111111', 'Alice', 1250, 1, 5, 7, 8),
  ('22222222-2222-2222-2222-222222222222', 'Bob', 850, 0, 3, 5, 5),
  ('33333333-3333-3333-3333-333333333333', 'Charlie', 2100, 2, 12, 15, 14),
  ('44444444-4444-4444-4444-444444444444', 'Diana', 650, 0, 2, 4, 4),
  ('55555555-5555-5555-5555-555555555555', 'Eve', 1800, 1, 8, 10, 12)
ON CONFLICT (user_id) DO UPDATE SET
  display_name = EXCLUDED.display_name,
  total_xp = EXCLUDED.total_xp,
  level = EXCLUDED.level,
  current_streak = EXCLUDED.current_streak,
  best_streak = EXCLUDED.best_streak,
  challenges_completed = EXCLUDED.challenges_completed;