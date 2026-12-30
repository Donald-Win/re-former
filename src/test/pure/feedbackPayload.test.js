import { describe, it, expect } from 'vitest'
import { buildPayload, enqueue, loadQueue, LIMITS, QUEUE_MAX } from '../../shared/feedbackPayload'

describe('buildPayload', () => {
  it('requires a non-empty title', () => {
    expect(buildPayload({ type: 'bug', title: '   ' })).toBeNull()
    expect(buildPayload({ type: 'bug' })).toBeNull()
  })

  it('normalises an unknown type to bug', () => {
    expect(buildPayload({ type: 'praise', title: 'x' }).type).toBe('bug')
    expect(buildPayload({ type: 'feature', title: 'x' }).type).toBe('feature')
  })

  it('caps the title at its limit', () => {
    const p = buildPayload({ type: 'bug', title: 'a'.repeat(500) })
    expect(p.title.length).toBe(LIMITS.title)
  })

  it('keeps diagnostics within the limit, including the truncation marker', () => {
    const p = buildPayload({ type: 'bug', title: 'x', diagnostics: 'd'.repeat(5000) })
    expect(p.diagnostics.length).toBe(LIMITS.diagnostics)
    expect(p.diagnostics.endsWith(' [truncated]')).toBe(true)
  })

  it('leaves short diagnostics unchanged', () => {
    expect(buildPayload({ type: 'bug', title: 'x', diagnostics: 'short' }).diagnostics).toBe('short')
  })
})

describe('offline queue', () => {
  const store = {}
  globalThis.localStorage = {
    getItem: k => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v) },
    removeItem: k => { delete store[k] },
  }

  it('keeps only the newest reports', () => {
    for (let i = 0; i < QUEUE_MAX + 5; i++) enqueue({ title: `r${i}` })
    const q = loadQueue()
    expect(q.length).toBe(QUEUE_MAX)
    expect(q[q.length - 1].title).toBe(`r${QUEUE_MAX + 4}`)
  })
})
