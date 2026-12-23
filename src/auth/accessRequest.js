import { WORKER_URL, APP_ID, getDeviceId } from './auth'

const COOLDOWN_KEY = 're-former-access-request-at'
const COOLDOWN_MS = 60_000
const NAME_MAX = 60

// Sends an access request for this device. Returns one of:
// { result: 'sent' } | { result: 'cooldown', seconds } | { result: 'offline' } | { result: 'failed' }
export async function sendAccessRequest(name) {
  const last = Number(localStorage.getItem(COOLDOWN_KEY) || 0)
  const waitMs = COOLDOWN_MS - (Date.now() - last)
  if (last && waitMs > 0) return { result: 'cooldown', seconds: Math.ceil(waitMs / 1000) }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { result: 'offline' }

  try {
    const res = await fetch(WORKER_URL + '/access-request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deviceId: getDeviceId(),
        app: APP_ID,
        name: String(name || '').slice(0, NAME_MAX).trim(),
      }),
    })
    if (res.ok) {
      localStorage.setItem(COOLDOWN_KEY, String(Date.now()))
      return { result: 'sent' }
    }
    return { result: 'failed' }
  } catch {
    return { result: 'offline' }
  }
}
