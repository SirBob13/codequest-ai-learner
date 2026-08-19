import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { deriveTaskStatus, type TaskStatus } from "@/lib/taskStatus";

interface ChallengeStatus {
  status: TaskStatus;
  /** Backward-compatible booleans kept for any existing consumers. */
  completed: boolean;
  canAttempt: boolean;
  loading: boolean;
}

/**
 * Fetch a user's status for a single challenge from the current daily cycle.
 * Uses maybeSingle() so a missing attempt row is treated as "available" instead
 * of surfacing an error (the previous implementation used .single()).
 */
export const useChallengeStatus = (challengeId: string): ChallengeStatus => {
  const { user } = useAuth();
  const [status, setStatus] = useState<ChallengeStatus>({
    status: "available",
    completed: false,
    canAttempt: true,
    loading: true,
  });

  useEffect(() => {
    let active = true;

    const checkStatus = async () => {
      if (!user || !challengeId) {
        if (active) {
          setStatus({ status: "available", completed: false, canAttempt: true, loading: false });
        }
        return;
      }

      try {
        // Resolve the active cycle, then read the attempt for this cycle.
        const { data: cycle } = await supabase.rpc("ensure_daily_cycle").single();
        const cycleId = (cycle as { id?: number } | null)?.id ?? null;

        const { data } = await supabase
          .from("user_challenge_attempts")
          .select("status, cycle_id")
          .eq("user_id", user.id)
          .eq("challenge_id", challengeId)
          .maybeSingle();

        const attemptStatus = data && (cycleId === null || data.cycle_id === cycleId)
          ? data.status
          : null;

        const expiresAt = (cycle as { expires_at?: string } | null)?.expires_at;
        const derived = deriveTaskStatus({ attemptStatus, expiresAt });
        const completed = derived === "completed";

        if (active) {
          setStatus({ status: derived, completed, canAttempt: derived !== "completed", loading: false });
        }
      } catch (error) {
        console.error("Error checking challenge status:", error);
        if (active) {
          setStatus({ status: "available", completed: false, canAttempt: true, loading: false });
        }
      }
    };

    checkStatus();
    return () => {
      active = false;
    };
  }, [user, challengeId]);

  return status;
};
