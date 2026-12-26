const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;

interface Attempt {
  count: number;
  windowStartedAt: number;
}

/**
 * Failed-login budget from PRD §5.2.
 *
 * Five failed attempts per identifier and per IP are allowed in a 15 minute
 * window. The sixth attempt is rejected with 429 until the window expires.
 * Successful login clears the identifier budget.
 *
 * v1.0 runs as a single instance (PRD §2.4), so an in-process store is the
 * correct scope; a shared store is required before horizontal scaling.
 */
class LoginAttemptStore {
  private readonly attempts = new Map<string, Attempt>();

  private current(key: string): Attempt | null {
    const attempt = this.attempts.get(key);
    if (attempt === undefined) {
      return null;
    }

    if (Date.now() - attempt.windowStartedAt >= WINDOW_MS) {
      this.attempts.delete(key);
      return null;
    }

    return attempt;
  }

  isBlocked(key: string): boolean {
    const attempt = this.current(key);
    return attempt !== null && attempt.count >= MAX_FAILURES;
  }

  recordFailure(key: string): void {
    const attempt = this.current(key);
    if (attempt === null) {
      this.attempts.set(key, { count: 1, windowStartedAt: Date.now() });
      return;
    }

    attempt.count += 1;
  }

  reset(key: string): void {
    this.attempts.delete(key);
  }

  /** Clears every budget. Used by tests to isolate cases. */
  clear(): void {
    this.attempts.clear();
  }

  /** Removes expired entries so the map cannot grow without bound. */
  prune(): void {
    const now = Date.now();
    for (const [key, attempt] of this.attempts) {
      if (now - attempt.windowStartedAt >= WINDOW_MS) {
        this.attempts.delete(key);
      }
    }
  }
}

export const loginAttempts = new LoginAttemptStore();

// Bound memory use without a scheduler dependency.
setInterval(() => {
  loginAttempts.prune();
}, WINDOW_MS).unref();

export function identifierKey(identifier: string): string {
  return `identifier:${identifier}`;
}

export function ipKey(ip: string | undefined): string {
  return `ip:${ip ?? "unknown"}`;
}
