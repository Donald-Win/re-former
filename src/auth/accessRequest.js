import { WORKER_URL, APP_ID, getDeviceId } from './auth'

const COOLDOWN_KEY = 're-former-access-request-at'
const COOLDOWN_MS = 60_000
const LIMITS = { company: 100, name: 60, location: 100 }

const tidy = (v, max) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, max)

// Returns one of:
// { result: 'sent' } | { result: 'cooldown', seconds } | { result: 'offline' }
// | { result: 'invalid' } | { result: 'rateLimited' } | { result: 'failed' }
export async function sendAccessRequest({ company, name, location }) {
  const body = {
    company: tidy(company, LIMITS.company),
    name: tidy(name, LIMITS.name),
    location: tidy(location, LIMITS.location),
  }
  if (!body.company || !body.name || !body.location) return { result: 'invalid' }

  const last = Number(localStorage.getItem(COOLDOWN_KEY) || 0)
  const waitMs = COOLDOWN_MS - (Date.now() - last)
  if (last && waitMs > 0) return { result: 'cooldown', seconds: Math.ceil(waitMs / 1000) }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { result: 'offline' }

  try {
    const res = await fetch(WORKER_URL + '/access-request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceId: getDeviceId(), app: APP_ID, ...body }),
    })
    if (res.ok) {
      localStorage.setItem(COOLDOWN_KEY, String(Date.now()))
      return { result: 'sent' }
    }
    if (res.status === 400) return { result: 'invalid' }
    if (res.status === 429) return { result: 'rateLimited' }
    return { result: 'failed' }
  } catch {
    return { result: 'offline' }
  }
}
