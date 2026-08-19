-- Server-authoritative progression: one completion transaction updates every stat.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS last_cycle_number integer;

CREATE TABLE IF NOT EXISTS public.achievements (
  id text PRIMARY KEY,
  name text NOT NULL,
  description text NOT NULL,
  icon text NOT NULL DEFAULT 'trophy',
  sort_order integer NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS public.user_achievements (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  achievement_id text NOT NULL REFERENCES public.achievements(id) ON DELETE CASCADE,
  unlocked_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, achievement_id)
);
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_achievements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Achievements are readable" ON public.achievements FOR SELECT USING (true);
CREATE POLICY "Users read own achievements" ON public.user_achievements FOR SELECT USING (auth.uid() = user_id);

INSERT INTO public.achievements (id,name,description,icon,sort_order) VALUES
 ('first-challenge','First Challenge','Complete your first challenge','target',1),
 ('five-tasks','5 Tasks Completed','Complete 5 challenges','zap',2),
 ('twenty-five-tasks','25 Tasks Completed','Complete 25 challenges','code',3),
 ('daily-master','Daily Master','Complete all challenges in a daily cycle','trophy',4),
 ('level-5','Level 5','Reach level 5','star',5),
 ('level-10','Level 10','Reach level 10','star',6),
 ('streak-3','3-Day Streak','Complete a challenge for 3 consecutive cycles','flame',7),
 ('streak-7','7-Day Streak','Complete a challenge for 7 consecutive cycles','flame',8),
 ('streak-14','14-Day Streak','Complete a challenge for 14 consecutive cycles','flame',9),
 ('streak-30','30-Day Streak','Complete a challenge for 30 consecutive cycles','flame',10)
ON CONFLICT (id) DO UPDATE SET name=excluded.name,description=excluded.description,icon=excluded.icon,sort_order=excluded.sort_order;

CREATE OR REPLACE FUNCTION public.calculate_level(total_xp integer) RETURNS integer
LANGUAGE sql IMMUTABLE AS $$ SELECT FLOOR(GREATEST(total_xp,0) / 1000.0)::integer $$;

CREATE OR REPLACE FUNCTION public.update_user_progress(user_profile_id uuid, xp_amount integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p profiles%ROWTYPE; c daily_cycles%ROWTYPE; new_level integer; new_streak integer; unlocked text[] := '{}'; aid text;
BEGIN
 SELECT * INTO p FROM profiles WHERE user_id=user_profile_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'profile not found'; END IF;
 SELECT * INTO c FROM ensure_daily_cycle() LIMIT 1;
 new_level := calculate_level(p.total_xp + GREATEST(xp_amount,0));
 IF p.last_cycle_number IS NULL THEN new_streak:=1;
 ELSIF p.last_cycle_number = c.cycle_number THEN new_streak:=p.current_streak;
 ELSIF p.last_cycle_number = c.cycle_number-1 THEN new_streak:=p.current_streak+1;
 ELSE new_streak:=1; END IF;
 UPDATE profiles SET total_xp=total_xp+GREATEST(xp_amount,0), level=new_level,
   challenges_completed=challenges_completed+1,current_streak=new_streak,
   best_streak=GREATEST(best_streak,new_streak),last_cycle_number=c.cycle_number,
   last_challenge_date=CURRENT_DATE,updated_at=now() WHERE user_id=user_profile_id;
 FOR aid IN SELECT id FROM achievements WHERE
   (id='first-challenge' AND p.challenges_completed+1>=1) OR
   (id='five-tasks' AND p.challenges_completed+1>=5) OR (id='twenty-five-tasks' AND p.challenges_completed+1>=25) OR
   (id='level-5' AND new_level>=5) OR (id='level-10' AND new_level>=10) OR
   (id='streak-3' AND new_streak>=3) OR (id='streak-7' AND new_streak>=7) OR
   (id='streak-14' AND new_streak>=14) OR (id='streak-30' AND new_streak>=30)
 LOOP
   INSERT INTO user_achievements(user_id,achievement_id) VALUES(user_profile_id,aid) ON CONFLICT DO NOTHING;
   IF FOUND THEN unlocked := array_append(unlocked,aid); END IF;
 END LOOP;
 -- Daily master is evaluated against this cycle and is idempotent.
 IF (SELECT count(*) FROM daily_challenge_assignments WHERE cycle_id=c.id) > 0 AND
    (SELECT count(*) FROM user_challenge_attempts WHERE user_id=user_profile_id AND cycle_id=c.id AND status='completed') >=
    (SELECT count(*) FROM daily_challenge_assignments WHERE cycle_id=c.id) THEN
   INSERT INTO user_achievements(user_id,achievement_id) VALUES(user_profile_id,'daily-master') ON CONFLICT DO NOTHING;
   IF FOUND THEN unlocked := array_append(unlocked,'daily-master'); END IF;
 END IF;
 RETURN jsonb_build_object('level',new_level,'streak',new_streak,'unlocked',unlocked);
END; $$;
GRANT EXECUTE ON FUNCTION public.update_user_progress(uuid,integer) TO service_role;
