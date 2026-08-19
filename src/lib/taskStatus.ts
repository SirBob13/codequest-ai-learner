// Pure helpers for deriving a task's lifecycle state. Kept free of React so
// the same logic is unit-testable and reusable across components/hooks.

export type TaskStatus = "available" | "in_progress" | "completed" | "expired";

/**
 * Derive a user-facing status for a task instance given its raw inputs.
 *
 * The lifecycle is: available -> in_progress -> completed (terminal within a cycle),
 * with `expired` taking precedence over everything else because an expired task
 * must never appear actionable.
 */
export function deriveTaskStatus(input: {
  attemptStatus: string | null | undefined;
  expiresAt: string | Date | null | undefined;
  now?: Date;
}): TaskStatus {
  const now = input.now ?? new Date();

  const expired =
    input.expiresAt != null && new Date(input.expiresAt).getTime() <= now.getTime();

  if (expired) return "expired";

  switch (input.attemptStatus) {
    case "completed":
      return "completed";
    case "in_progress":
      return "in_progress";
    default:
      return "available";
  }
}

export const TASK_STATUS_META: Record<
  TaskStatus,
  { label: string; actionLabel: string; completed?: boolean }
> = {
  available: { label: "Available", actionLabel: "Start Task" },
  in_progress: { label: "In Progress", actionLabel: "Continue" },
  completed: { label: "Completed ✓", actionLabel: "Completed", completed: true },
  expired: { label: "Expired", actionLabel: "No longer available" },
};
