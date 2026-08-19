import { useEffect, useState } from "react";

export interface CountdownState {
  remainingMs: number;
  isExpired: boolean;
}

/**
 * Synchronized countdown to a server-provided expiry timestamp.
 *
 * Accepts an optional server/offset so the ticking clock matches the backend
 * rather than relying solely on the (possibly skewed) browser clock.
 */
export function useCountdown(
  expiresAt: string | Date | null | undefined,
  serverNow?: string | Date | null,
  onExpire?: () => void
): CountdownState {
  const [remainingMs, setRemainingMs] = useState<number>(0);

  useEffect(() => {
    if (!expiresAt) {
      setRemainingMs(0);
      return;
    }

    const expiry = new Date(expiresAt).getTime();
    const offset = serverNow
      ? new Date(serverNow).getTime() - Date.now()
      : 0;

    const compute = () => {
      // Apply the server offset so the countdown tracks the server clock.
      const now = Date.now() + offset;
      setRemainingMs(expiry - now);
    };

    compute();
    const id = setInterval(() => {
      compute();
    }, 1000);

    return () => clearInterval(id);
  }, [expiresAt, serverNow]);

  const isExpired = !!expiresAt && remainingMs <= 0;

  useEffect(() => {
    if (isExpired) {
      onExpire?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isExpired]);

  return { remainingMs, isExpired };
}
