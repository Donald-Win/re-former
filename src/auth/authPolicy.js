/**
 * authPolicy.js — pure decision logic for the device access check.
 *
 * Kept free of window / localStorage / fetch so it can be unit-tested in
 * plain Node (auth.js touches `window` at import time and can't be).
 */

const DAY_MS = 24 * 60 * 60 * 1000

// The offline window used when the Worker does not send a usable
// offlineGraceDays. This is the one named fallback.
export const DEFAULT_OFFLINE_GRACE_DAYS = 10

// Minimum gap between live checks triggered by opening a form.
export const WIZARD_CHECK_MIN_GAP_MS = 5 * 60 * 1000 // 5 minutes

/**
 * A whole number of days from 1 to 60 is kept. Anything else becomes the
 * fallback, so a bad or missing value from the Worker cannot stretch or
 * remove the window.
 */
export function normaliseGraceDays(value) {
  return Number.isInteger(value) && value >= 1 && value <= 60
    ? value
    : DEFAULT_OFFLINE_GRACE_DAYS
}

/** How long a cached "allowed" result is trusted offline, in ms. */
export function offlineWindowMs(cached) {
  return normaliseGraceDays(cached?.offlineGraceDays) * DAY_MS
}

/**
 * True when a cached result is an "allowed" one that has outlived its
 * offline window (the Worker's offlineGraceDays, or the fallback). A cached
 * denial never lapses (it stays denied until a live check says otherwise),
 * and a missing cache is not "expired" — the caller handles the no-cache
 * case separately.
 *
 * `cachedAt` is refreshed by every successful live check (see auth.js), so
 * in effect this measures "time since this device was last verified".
 */
export function isCacheExpired(cached, now = Date.now(), maxAgeMs = offlineWindowMs(cached)) {
  if (!cached || !cached.allowed) return false
  const at = Number(cached.cachedAt)
  if (!Number.isFinite(at) || at <= 0) return true
  return now - at > maxAgeMs
}

/**
 * Throws unless `result` is a trustworthy answer from the access Worker.
 * Anything that isn't a definite allow/deny must NOT be cached or acted on
 * — it is treated exactly like a network error (keep the previous state).
 *
 * In particular the Worker answers `reason: 'kv_unavailable'` (HTTP 503,
 * allowed:false) when its storage has a sustained problem. That is "I don't
 * know", not "blocked", so it must never reach the lock screen or the cache.
 */
export function validateCheckResult(result) {
  if (!result || typeof result.allowed !== 'boolean') {
    throw new Error('Unexpected response from access service')
  }
  if (result.reason === 'kv_unavailable') {
    throw new Error('Access service temporarily unavailable')
  }
  return result
}


