// Canonical TagTime schedule algorithm
// Pure, deterministic — no DOM/browser dependencies.
// Reference: https://github.com/tagtime/TagTime

const URPING = 1184097393; // epoch of the first ping (Unix seconds)
const SEED = 11193462;
const IM = 2147483647; // 2^31 - 1 (Mersenne prime)
const IA = 16807;
const DEFAULT_GAP = 2700; // 45 minutes in seconds

/** One step of the linear congruential generator. */
export function lcg(state: number): number {
  return (IA * state) % IM;
}

/** Produce an exponential random gap (in seconds) from LCG state. */
export function gap(state: number, avgGap: number = DEFAULT_GAP): { gap: number; nextState: number } {
  const nextState = lcg(state);
  // Uniform (0,1) from LCG, then inverse-CDF of exponential distribution
  const u = nextState / IM;
  const g = Math.max(1, Math.round(-avgGap * Math.log(u)));
  return { gap: g, nextState };
}

// Cache to avoid re-walking from URPING every call
let cache: { pingTime: number; state: number } | null = null;

/** Find the next ping at or after `t` (Unix seconds). */
export function nextPingAfter(
  t: number,
  avgGap: number = DEFAULT_GAP,
): { time: number; state: number } {
  let pingTime: number;
  let state: number;

  // Start from cache if it's before our target
  if (cache && cache.pingTime < t && avgGap === DEFAULT_GAP) {
    pingTime = cache.pingTime;
    state = cache.state;
  } else {
    pingTime = URPING;
    state = SEED;
  }

  // Walk forward until we pass t
  while (pingTime < t) {
    const result = gap(state, avgGap);
    pingTime += result.gap;
    state = result.nextState;
  }

  // Update cache for default gap
  if (avgGap === DEFAULT_GAP) {
    cache = { pingTime, state };
  }

  return { time: pingTime, state };
}

/** Reset the internal cache (useful for testing). */
export function resetCache(): void {
  cache = null;
}
