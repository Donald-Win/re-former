/**
 * announcement.js — fetches the notice published from the access control admin
 * page, and remembers which notices this device has dismissed.
 *
 * The endpoint is public and needs no device ID, so nothing about the device
 * is sent. Every failure returns null, so a missing notice never blocks the app.
 */
import { WORKER_URL, APP_ID } from '../auth/auth'

const DISMISS_KEY = 're-former-announcement-dismissed'
const TIMEOUT_MS = 6000
const MAX_REMEMBERED = 50

/** The live notice, or null if there is none, it has expired, or the check failed. */
export async function fetchAnnouncement() {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(WORKER_URL + '/announcement?app=' + APP_ID, {
      cache: 'no-store',
      signal: controller.signal,
    })
    if (!res.ok) return null
    const data = await res.json()
    const a = data && data.announcement
    return a && typeof a.id === 'string' && typeof a.body === 'string' ? a : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

function dismissedIds() {
  try {
    const list = JSON.parse(localStorage.getItem(DISMISS_KEY) || '[]')
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

export function isDismissed(id) {
  return dismissedIds().includes(id)
}

/** Remember that this device has dismissed the notice with this id. */
export function dismissAnnouncement(id) {
  const list = dismissedIds()
  if (!list.includes(id)) list.push(id)
  try {
    localStorage.setItem(DISMISS_KEY, JSON.stringify(list.slice(-MAX_REMEMBERED)))
  } catch {
    // Storage is full or unavailable. The notice may show again next time, which is harmless.
  }
}

