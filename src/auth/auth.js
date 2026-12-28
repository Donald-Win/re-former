/**
 * re-former Auth Module
 * ─────────────────────────────────────────────────────────────────────────────
 * Handles device identity, Cloudflare Worker calls, caching, and
 * event-driven revocation detection (no timer — see RE-CHECK TRIGGERS).
 *
 * Usage (see AuthGate.jsx for the React integration):
 *   import { getDeviceId, checkAccessOnline, ... } from './auth'
 */

import { validateCheckResult, normaliseGraceDays, WIZARD_CHECK_MIN_GAP_MS } from './authPolicy'

// ── CONFIG ────────────────────────────────────────────────────────────────────
// Replace with your actual Cloudflare Worker URL after deployment.
export const WORKER_URL = 'https://re-former-auth.donald-c-win-2a0.workers.dev'

// Identifies this app to the Worker. Must match a key in APP_COLUMN_MAP.
export const APP_ID = 'reformer'

const DEVICE_ID_KEY  = 'dcw-device-id'
const AUTH_CACHE_KEY = 're-former-auth-cache'
const CHECK_COOLDOWN = 120_000  // 2 minutes — minimum gap between visibility/online checks

// How long one access check may take before it is abandoned. On a weak
// signal the browser can otherwise leave the request open for a very long
// time, which kept the "Checking access…" screen up with no way out.
// An abandoned check is treated like any network error.
const CHECK_TIMEOUT_MS = 8_000

let _lastCheckedAt = 0  // timestamp of most recent check attempt (success OR failure)

// ── DEVICE ID ─────────────────────────────────────────────────────────────────
// Uses crypto.randomUUID() for a truly stable, unpredictable device identity.
// Stored in localStorage so it survives app restarts but is unique per device/browser.
// Format: DCW-XXXX-XXXX-XXXX

function generateDeviceId() {
  const uuid = (crypto.randomUUID ? crypto.randomUUID() : ([1e7]+-1e3+-4e3+-8e3+-1e11).replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16))).replace(/-/g, '').toUpperCase()
  return `DCW-${uuid.slice(0, 4)}-${uuid.slice(4, 8)}-${uuid.slice(8, 12)}`
}

function isValidId(id) {
  return typeof id === 'string' && /^DCW-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}$/.test(id)
}

// Read device ID from cookie (backup store)
function readIdFromCookie() {
  const match = document.cookie.match(/(?:^|;\s*)dcw-device-id=([^;]+)/)
  return match ? decodeURIComponent(match[1]) : null
}

// Write device ID to a 10-year cookie (backup store). The Secure flag is only
// added on HTTPS: browsers refuse Secure cookies on plain HTTP, which would
// otherwise silently drop the backup copy during local development.
function writeIdToCookie(id) {
  const expires = new Date(Date.now() + 10 * 365 * 24 * 60 * 60 * 1000).toUTCString()
  const secure = location.protocol === 'https:' ? ';Secure' : ''
  document.cookie = `dcw-device-id=${encodeURIComponent(id)};expires=${expires};path=/;SameSite=Strict${secure}`
}

export function getDeviceId() {
  // Request persistent storage so Chrome won't evict localStorage under pressure
  if (navigator.storage && navigator.storage.persist) {
    navigator.storage.persist()
  }

  let id = localStorage.getItem(DEVICE_ID_KEY)

  // localStorage was cleared — try restoring from cookie backup
  if (!isValidId(id)) {
    const cookieId = readIdFromCookie()
    if (isValidId(cookieId)) {
      console.log('[re-former auth] Restored device ID from cookie backup')
      id = cookieId
      localStorage.setItem(DEVICE_ID_KEY, id)
    }
  }

  // Still no valid ID — generate a new one
  if (!isValidId(id)) {
    id = generateDeviceId()
    console.log('[re-former auth] Generated new device ID:', id)
  }

  // Always write to both stores
  localStorage.setItem(DEVICE_ID_KEY, id)
  writeIdToCookie(id)

  return id
}

// ── CACHE ─────────────────────────────────────────────────────────────────────

function cacheResult(result) {
  try {
    localStorage.setItem(AUTH_CACHE_KEY, JSON.stringify({
      ...result,
      offlineGraceDays: normaliseGraceDays(result.offlineGraceDays),
      cachedAt: Date.now(),
    }))
  } catch { /* storage full — not critical */ }
}

export function getCachedResult() {
  try {
    const raw = localStorage.getItem(AUTH_CACHE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

// ── NETWORK CHECK ─────────────────────────────────────────────────────────────

/**
 * Check device access against the Cloudflare Worker.
 *
 * The request is abandoned after CHECK_TIMEOUT_MS. The abort surfaces as an
 * ordinary error, so callers (AuthGate, recheck) handle it exactly like any
 * other network failure: keep the current state or fall back to the cache.
 *
 * _lastCheckedAt is updated in a finally block, so the cooldown window applies
 * after ANY attempt — success, server error, timeout or network failure.
 */
export async function checkAccessOnline() {
  const deviceId = getDeviceId()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS)
  try {
    const res = await fetch(WORKER_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceId, app: APP_ID }),
      cache: 'no-store',
      signal: controller.signal,
    })
    if (!res.ok) throw new Error(`Worker responded ${res.status}`)
    // validateCheckResult throws on a malformed reply or the Worker's
    // 'kv_unavailable' ("I don't know") answer, so neither is ever cached or
    // mistaken for a block — they behave exactly like a network error.
    const result = validateCheckResult(await res.json())
    // Cache all definite results including denied — so offline behaviour is correct.
    cacheResult(result)
    return result
  } finally {
    clearTimeout(timer)
    // Always record the attempt time, regardless of outcome, so that
    // addVisibilityListener / addOnlineListener respect the cooldown
    // even when the network is unreliable.
    _lastCheckedAt = Date.now()
  }
}

// ── RE-CHECK TRIGGERS ─────────────────────────────────────────────────────────
// There is deliberately no timer. A device is re-verified when:
//   • the app opens                          (AuthGate, on mount)
//   • the app returns to the foreground      (addVisibilityListener)
//   • the network comes back                 (addOnlineListener)
//   • the tech opens a form                  (ensureFreshAccess, from App.jsx)
// The last three are throttled by a minimum gap since the previous attempt
// so rapid app-switching can't hammer the Worker. A single module-level
// callback, set by AuthGate, is invoked when any of them finds the device
// blocked. It receives the device ID and the full check result, so the gate
// can tell an invalid ID apart from a plain denial.

let _onRevoked        = null
let _listeningOnline  = false
let _listeningVisible = false

export function setRevokedCallback(fn) {
  _onRevoked = fn
}

/** Shared by every trigger: throttled live check; lock the app if blocked. */
async function recheck(minGapMs) {
  if (!navigator.onLine || !_onRevoked) return
  if (Date.now() - _lastCheckedAt < minGapMs) return
  try {
    const result = await checkAccessOnline()
    if (!result.allowed) _onRevoked(getDeviceId(), result)
  } catch { /* network error / timeout / service hiccup — keep the current state */ }
}

/**
 * Called when the tech opens a form. Cheap no-op if the device was checked
 * within the last few minutes (app open, resume, or an earlier form).
 * Never throws.
 */
export function ensureFreshAccess(minGapMs = WIZARD_CHECK_MIN_GAP_MS) {
  return recheck(minGapMs)
}

/** Re-checks when the app comes back into view (catches revocations while backgrounded). */
export function addVisibilityListener() {
  if (_listeningVisible) return
  _listeningVisible = true
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') recheck(CHECK_COOLDOWN)
  })
}

/** Re-checks when the device regains a network connection. */
export function addOnlineListener() {
  if (_listeningOnline) return
  _listeningOnline = true
  window.addEventListener('online', () => recheck(CHECK_COOLDOWN))
}

// ── DEBUG HELPERS (available in browser console) ─────────────────────────────

// Console helpers for development only. Left out of production builds so a
// field device can't reset its own identity or clear the cached access result.
if (import.meta.env.DEV) window.__reformerAuth = {
  getDeviceId,
  getCachedResult,
  checkAccessOnline,
  clearCache: () => {
    localStorage.removeItem(AUTH_CACHE_KEY)
    console.log('[re-former auth] Cache cleared. Reload to re-check.')
  },
  resetDeviceId: () => {
    localStorage.removeItem(DEVICE_ID_KEY)
    localStorage.removeItem(AUTH_CACHE_KEY)
    console.log('[re-former auth] Device ID and cache cleared. Reload to generate new ID.')
  },
}
