import { WORKER_URL, APP_ID, getDeviceId } from '../auth/auth'
import { getEnvironment, getErrorLog } from './errorLog'
import { loadQueue, saveQueue } from './feedbackPayload'

let flushing = false

// Returns:
//   'sent'      — accepted
//   'retry'     — keep it and try later (offline, 429, 5xx)
//   'forbidden' — this device is not authorised; drop it (403)
//   'drop'      — malformed or too large; retrying will not help (400, 413)
export async function postFeedback(payload) {
  try {
    const res = await fetch(WORKER_URL + '/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, deviceId: getDeviceId(), app: APP_ID }),
    })
    if (res.ok) return 'sent'
    if (res.status >= 500 || res.status === 429) return 'retry'
    if (res.status === 403) return 'forbidden'
    return 'drop' // 400 malformed, 413 too large
  } catch {
    return 'retry' // offline or network error
  }
}

// Sends queued reports in order. Stops at the first retry, so an offline
// device doesn't keep hitting the Worker. Anything else is removed from the
// queue, whether it was sent, forbidden or malformed.
export async function flushFeedbackQueue() {
  if (flushing) return
  flushing = true
  try {
    const q = loadQueue()
    let i = 0
    for (; i < q.length; i++) {
      const r = await postFeedback(q[i])
      if (r === 'retry') break
    }
    // Remove the reports handled so far. New reports added during the flush stay.
    if (i > 0) saveQueue(loadQueue().slice(i))
  } finally {
    flushing = false
  }
}

export function buildDiagnostics() {
  const env = getEnvironment()
  const { userAgent, ...device } = env
  const recent = getErrorLog()
    .slice(-5)
    .map(e => `${e.at} [${e.stage}] ${e.error}`)
    .join('\n')
  return [
    `app ${device.appVersion}`,
    `${device.platform} ${device.osVersion}`,
    `standalone=${device.standalone} viewport=${device.viewport}`,
    `userAgent=${userAgent}`,
    recent ? `\nRecent errors:\n${recent}` : '',
  ].join('\n')
}
