-- =============================================================================
-- BOBQuest: daily task lifecycle, completion enforcement & hints
--
-- Goals:
--   1. Introduce a deterministic 24-hour "daily cycle" model with server-side
--      activated_at / expires_at metadata (replacing the old date-only model).
--   2. Scope user completion to a cycle so a task can never be resubmitted
--      within its cycle, while a fresh cycle still gets a fresh task set.
--   3. Enforce completion/expiry atomically in the database (race-safe).
--   4. Add optional per-challenge hint data + per-user hint counters.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Optional hand-authored hints on the challenge record
-- ---------------------------------------------------------------------------
ALTER TABLE public.challenges
  ADD COLUMN IF NOT EXISTS hints JSONB;

-- ---------------------------------------------------------------------------
-- 2. Daily cycles table — the single source of truth for a rotation window.
--    cycle_number is derived deterministically from server time, so rotation
--    keeps working even if no one uses the app when a window rolls over.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.daily_cycles (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cycle_number INTEGER NOT NULL UNIQUE,
  activated_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.daily_cycles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Daily cycles are publicly readable"
  ON public.daily_cycles FOR SELECT
  USING (true);

-- ---------------------------------------------------------------------------
-- 3. Extend daily_challenge_assignments with cycle metadata
-- ---------------------------------------------------------------------------
ALTER TABLE public.daily_challenge_assignments
  ADD COLUMN IF NOT EXISTS cycle_id BIGINT REFERENCES public.daily_cycles(id),
  ADD COLUMN IF NOT EXISTS activated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;

-- ---------------------------------------------------------------------------
-- 4. Extend user_challenge_attempts: cycle scoping + hint counter.
--    Completion is now keyed by (user_id, challenge_id, cycle_id).
-- ---------------------------------------------------------------------------
ALTER TABLE public.user_challenge_attempts
  ADD COLUMN IF NOT EXISTS cycle_id BIGINT REFERENCES public.daily_cycles(id),
  ADD COLUMN IF NOT EXISTS hints_used INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.user_challenge_attempts
  DROP CONSTRAINT IF EXISTS user_challenge_attempts_user_id_challenge_id_key;

CREATE UNIQUE INDEX IF NOT EXISTS user_challenge_attempts_user_challenge_cycle_key
  ON public.user_challenge_attempts (user_id, challenge_id, cycle_id);

CREATE UNIQUE INDEX IF NOT EXISTS daily_assignments_cycle_position_key
  ON public.daily_challenge_assignments (cycle_id, position);

CREATE INDEX IF NOT EXISTS daily_cycles_active_idx
  ON public.daily_cycles (is_active, expires_at);

-- ---------------------------------------------------------------------------
-- 5. Deterministic cycle math (single place to configure the rotation).
--    To change the cadence later, edit cycle_duration_seconds() / cycle_epoch().
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cycle_epoch()
RETURNS timestamptz
LANGUAGE sql IMMUTABLE
AS $$ SELECT '2025-01-01 00:00:00+00'::timestamptz $$;

-- Daily rotation length, in seconds (86400 = 24 hours). Configurable here.
CREATE OR REPLACE FUNCTION public.cycle_duration_seconds()
RETURNS double precision
LANGUAGE sql IMMUTABLE
AS $$ SELECT 86400.0::double precision $$;

-- Which cycle does this timestamp fall into?
CREATE OR REPLACE FUNCTION public.cycle_number_for(ts timestamptz)
RETURNS integer
LANGUAGE sql IMMUTABLE
AS $$
  SELECT FLOOR(
    EXTRACT(EPOCH FROM (ts - public.cycle_epoch())) / public.cycle_duration_seconds()
  )::integer;
$$;

CREATE OR REPLACE FUNCTION public.cycle_activated_at(cycle_num integer)
RETURNS timestamptz
LANGUAGE sql IMMUTABLE
AS $$
  SELECT public.cycle_epoch()
       + make_interval(secs => (cycle_num * public.cycle_duration_seconds()));
$$;

CREATE OR REPLACE FUNCTION public.cycle_expires_at(cycle_num integer)
RETURNS timestamptz
LANGUAGE sql IMMUTABLE
AS $$
  SELECT public.cycle_epoch()
       + make_interval(secs => ((cycle_num + 1) * public.cycle_duration_seconds()));
$$;

-- ---------------------------------------------------------------------------
-- 6. ensure_daily_cycle(): idempotently activate the cycle for "now" and,
--    if it has no task set yet, generate one. Safe to call from cron and/or
--    from any edge-function request. Returns the active cycle row.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.ensure_daily_cycle()
RETURNS SETOF public.daily_cycles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cycle_num integer := public.cycle_number_for(now());
  v_cycle public.daily_cycles%ROWTYPE;
  v_assignment_count integer;
  v_task_count integer := 4; -- daily task count (configurable later)
BEGIN
  SELECT * INTO v_cycle
  FROM public.daily_cycles
  WHERE cycle_number = v_cycle_num;

  IF NOT FOUND THEN
    INSERT INTO public.daily_cycles (cycle_number, activated_at, expires_at, is_active)
    VALUES (
      v_cycle_num,
      public.cycle_activated_at(v_cycle_num),
      public.cycle_expires_at(v_cycle_num),
      true
    )
    RETURNING * INTO v_cycle;
  END IF;

  -- Only one cycle may be active at a time.
  UPDATE public.daily_cycles
  SET is_active = false
  WHERE is_active = true AND id <> v_cycle.id;

  -- Generate the task set exactly once per cycle (no duplicates).
  SELECT COUNT(*) INTO v_assignment_count
  FROM public.daily_challenge_assignments
  WHERE cycle_id = v_cycle.id;

  IF v_assignment_count = 0 THEN
    INSERT INTO public.daily_challenge_assignments
      (challenge_id, position, assigned_date, cycle_id, activated_at, expires_at)
    SELECT
      id,
      ROW_NUMBER() OVER (ORDER BY RANDOM()),
      CURRENT_DATE,
      v_cycle.id,
      v_cycle.activated_at,
      v_cycle.expires_at
    FROM public.challenges
    WHERE category IN ('HTML', 'CSS', 'JavaScript')
    ORDER BY RANDOM()
    LIMIT v_task_count;
  END IF;

  RETURN v_cycle;
END;
$$;

-- ---------------------------------------------------------------------------
-- 7. Backfill legacy rows into historical (inactive) cycles so the new
--    unique constraints hold and existing data remains consistent.
-- ---------------------------------------------------------------------------
INSERT INTO public.daily_cycles (cycle_number, activated_at, expires_at, is_active)
SELECT
  public.cycle_number_for(a.created_at),
  public.cycle_activated_at(public.cycle_number_for(a.created_at)),
  public.cycle_expires_at(public.cycle_number_for(a.created_at)),
  false
FROM public.daily_challenge_assignments a
WHERE a.cycle_id IS NULL
ON CONFLICT (cycle_number) DO NOTHING;

UPDATE public.daily_challenge_assignments a
SET
  cycle_id = c.id,
  activated_at = c.activated_at,
  expires_at = c.expires_at
FROM public.daily_cycles c
WHERE a.cycle_id IS NULL
  AND c.cycle_number = public.cycle_number_for(a.created_at);

INSERT INTO public.daily_cycles (cycle_number, activated_at, expires_at, is_active)
SELECT
  public.cycle_number_for(a.created_at),
  public.cycle_activated_at(public.cycle_number_for(a.created_at)),
  public.cycle_expires_at(public.cycle_number_for(a.created_at)),
  false
FROM public.user_challenge_attempts a
WHERE a.cycle_id IS NULL
ON CONFLICT (cycle_number) DO NOTHING;

UPDATE public.user_challenge_attempts a
SET cycle_id = c.id
FROM public.daily_cycles c
WHERE a.cycle_id IS NULL
  AND c.cycle_number = public.cycle_number_for(a.created_at);

-- ---------------------------------------------------------------------------
-- 8. submit_challenge(): atomic, race-safe completion.
--    - rejects tasks that are not part of the current active cycle (expired)
--    - locks the user's attempt row so concurrent submissions serialize
--    - refuses to re-complete an already-completed task
--    - awards XP exactly once (inside the same transaction)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.submit_challenge(
  p_user_id uuid,
  p_challenge_id uuid,
  p_code jsonb,
  p_passed boolean,
  p_xp_reward integer,
  p_cycle_id bigint
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_attempt public.user_challenge_attempts%ROWTYPE;
  v_active boolean;
BEGIN
  -- Server-side expiry guard: the challenge must belong to the current,
  -- non-expired, active cycle.
  SELECT c.is_active
  INTO v_active
  FROM public.daily_challenge_assignments a
  JOIN public.daily_cycles c ON c.id = a.cycle_id
  WHERE a.challenge_id = p_challenge_id
    AND c.id = p_cycle_id
    AND c.is_active = true
    AND c.activated_at <= now()
    AND c.expires_at > now()
  LIMIT 1;

  IF v_active IS NULL OR v_active = false THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'expired', 'code', 'EXPIRED');
  END IF;

  -- Serialize concurrent submissions for this (user, challenge, cycle).
  SELECT * INTO v_attempt
  FROM public.user_challenge_attempts
  WHERE user_id = p_user_id
    AND challenge_id = p_challenge_id
    AND cycle_id = p_cycle_id
  FOR UPDATE;

  IF FOUND AND v_attempt.status = 'completed' THEN
    RETURN jsonb_build_object(
      'ok', false, 'reason', 'already_completed', 'code', 'ALREADY_COMPLETED'
    );
  END IF;

  IF FOUND THEN
    UPDATE public.user_challenge_attempts
    SET
      status = CASE WHEN p_passed THEN 'completed' ELSE 'failed' END,
      code = p_code,
      attempts_count = attempts_count + 1,
      xp_earned = CASE WHEN p_passed THEN p_xp_reward ELSE 0 END,
      completed_at = CASE WHEN p_passed THEN now() ELSE completed_at END,
      updated_at = now()
    WHERE id = v_attempt.id;
  ELSE
    INSERT INTO public.user_challenge_attempts
      (user_id, challenge_id, cycle_id, status, code, attempts_count, xp_earned, completed_at)
    VALUES
      (
        p_user_id, p_challenge_id, p_cycle_id,
        CASE WHEN p_passed THEN 'completed' ELSE 'failed' END,
        p_code, 1,
        CASE WHEN p_passed THEN p_xp_reward ELSE 0 END,
        CASE WHEN p_passed THEN now() ELSE NULL END
      );
  END IF;

  IF p_passed THEN
    PERFORM public.update_user_progress(p_user_id, p_xp_reward);
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'completed', p_passed,
    'code', CASE WHEN p_passed THEN 'COMPLETED' ELSE 'FAILED' END
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- 9. Hint counter helper: bump hints_used and return the new count.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.consume_hint(
  p_user_id uuid,
  p_challenge_id uuid,
  p_cycle_id bigint
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_hints integer;
BEGIN
  UPDATE public.user_challenge_attempts
  SET hints_used = hints_used + 1, updated_at = now()
  WHERE user_id = p_user_id
    AND challenge_id = p_challenge_id
    AND cycle_id = p_cycle_id
  RETURNING hints_used INTO v_hints;

  IF v_hints IS NULL THEN
    INSERT INTO public.user_challenge_attempts
      (user_id, challenge_id, cycle_id, status, hints_used)
    VALUES (p_user_id, p_challenge_id, p_cycle_id, 'in_progress', 1)
    RETURNING hints_used INTO v_hints;
  END IF;

  RETURN v_hints;
END;
$$;

-- ---------------------------------------------------------------------------
-- 10. Keep the legacy cron entry working by routing it through ensure_daily_cycle.
--     (Rotation is ALSO triggered on-demand by the challenges-today function,
--      so the system keeps working even if cron is unavailable.)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rotate_daily_challenges()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT NULL FROM public.ensure_daily_cycle();
$$;

-- ---------------------------------------------------------------------------
-- 11. Permissions: these functions mutate state and must only be reachable
--     through the edge functions (which use the service-role key).
-- ---------------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION public.submit_challenge(uuid, uuid, jsonb, boolean, integer, bigint) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.consume_hint(uuid, uuid, bigint) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.ensure_daily_cycle() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_challenge(uuid, uuid, jsonb, boolean, integer, bigint) TO service_role;
GRANT EXECUTE ON FUNCTION public.consume_hint(uuid, uuid, bigint) TO service_role;
GRANT EXECUTE ON FUNCTION public.ensure_daily_cycle() TO service_role;
