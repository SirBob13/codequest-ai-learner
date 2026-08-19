import { describe, it, expect } from "vitest";
import { deriveTaskStatus, TASK_STATUS_META } from "../lib/taskStatus";

const now = new Date("2026-08-19T12:00:00Z");
const future = new Date("2026-08-19T18:00:00Z").toISOString();
const past = new Date("2026-08-19T11:00:00Z").toISOString();

describe("deriveTaskStatus", () => {
  it("maps a null attempt to available", () => {
    expect(deriveTaskStatus({ attemptStatus: null, expiresAt: future, now })).toBe("available");
  });

  it("maps an in_progress attempt", () => {
    expect(deriveTaskStatus({ attemptStatus: "in_progress", expiresAt: future, now })).toBe("in_progress");
  });

  it("maps a completed attempt to completed", () => {
    expect(deriveTaskStatus({ attemptStatus: "completed", expiresAt: future, now })).toBe("completed");
  });

  it("expired takes precedence over completed", () => {
    expect(deriveTaskStatus({ attemptStatus: "completed", expiresAt: past, now })).toBe("expired");
  });

  it("expired takes precedence over available", () => {
    expect(deriveTaskStatus({ attemptStatus: null, expiresAt: past, now })).toBe("expired");
  });

  it("treats a null expiry as not expired", () => {
    expect(deriveTaskStatus({ attemptStatus: "in_progress", expiresAt: null, now })).toBe("in_progress");
  });
});

describe("TASK_STATUS_META", () => {
  it("provides sensible action labels for every state", () => {
    expect(TASK_STATUS_META.available.actionLabel).toBe("Start Task");
    expect(TASK_STATUS_META.in_progress.actionLabel).toBe("Continue");
    expect(TASK_STATUS_META.completed.actionLabel).toBe("Completed");
    expect(TASK_STATUS_META.expired.actionLabel).toBe("No longer available");
  });
});
