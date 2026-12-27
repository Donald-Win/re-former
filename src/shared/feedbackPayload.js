// Pure helpers for feedback reports and the offline queue.
export const LIMITS = { title: 120, description: 2000, diagnostics: 1200, name: 60 }
const TRUNCATED_MARK = ' [truncated]'

// Keeps diagnostics within LIMITS.diagnostics, including the marker, so a
// cut report is visibly marked and never exceeds the limit.
function capDiagnostics(value) {
  const text = String(value ?? '')
  if (text.length <= LIMITS.diagnostics) return text
  return text.slice(0, LIMITS.diagnostics - TRUNCATED_MARK.length) + TRUNCATED_MARK
}
export const QUEUE_MAX = 10
const QUEUE_KEY = 're-former-feedback-queue'

export function buildPayload({ type, title, description, diagnostics, name }) {
  const t = String(title ?? '').slice(0, LIMITS.title).trim()
  if (!t) return null
  return {
    type: type === 'feature' ? 'feature' : 'bug',
    title: t,
    description: String(description ?? '').slice(0, LIMITS.description).trim(),
    diagnostics: capDiagnostics(diagnostics),
    name: String(name ?? '').slice(0, LIMITS.name).trim(),
  }
}

export function loadQueue() {
  try {
    const a = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]')
    return Array.isArray(a) ? a : []
  } catch {
    return []
  }
}

// Keeps only the newest QUEUE_MAX reports, so an old backlog can't grow forever.
export function saveQueue(items) {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(items.slice(-QUEUE_MAX)))
  } catch {
    // Storage full: the report is lost, but the app keeps working.
  }
}

export function enqueue(payload) {
  const q = loadQueue()
  q.push(payload)
  saveQueue(q)
  return Math.min(q.length, QUEUE_MAX)
}

