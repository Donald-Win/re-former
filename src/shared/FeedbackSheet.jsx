import { useState } from 'react'
import { X, Bug, Lightbulb, Send } from 'lucide-react'
import { APP_ACCENT } from './constants'
import { wInp, wLbl } from './WizardInputs'
import { getUserPrefs } from './userPrefs'
import { buildPayload, enqueue, LIMITS } from './feedbackPayload'
import { postFeedback, flushFeedbackQueue, buildDiagnostics } from './feedbackSend'
import { color, radius, type as typo, touch } from './theme'

const TONE = {
  ok:    '#166534',
  error: color.error,
}

export function FeedbackSheet({ onClose, accent = APP_ACCENT }) {
  const [type, setType] = useState('bug')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [includeDiag, setIncludeDiag] = useState(true)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState({ text: '', tone: 'ok' })

  const pickType = t => {
    setType(t)
    setIncludeDiag(t === 'bug')
  }

  const submit = async () => {
    const payload = buildPayload({
      type,
      title,
      description,
      diagnostics: includeDiag ? buildDiagnostics() : '',
      name: getUserPrefs().namePrint,
    })
    if (!payload) return
    setBusy(true)
    const result = await postFeedback(payload)
    setBusy(false)

    if (result === 'sent') {
      setMessage({ text: 'Thanks, your feedback has been sent.', tone: 'ok' })
      setTitle('')
      setDescription('')
      flushFeedbackQueue() // clear any backlog while we're online
    } else if (result === 'retry') {
      enqueue(payload)
      setMessage({ text: 'Saved. It will be sent when this device is back online.', tone: 'ok' })
      setTitle('')
      setDescription('')
    } else if (result === 'forbidden') {
      setMessage({ text: 'This device is not authorised to send feedback.', tone: 'error' })
    } else {
      setMessage({ text: 'Could not send that report. Please check it and try again.', tone: 'error' })
    }
  }

  const typeBtn = (id, label, Icon) => {
    const on = type === id
    return (
      <button
        type="button"
        onClick={() => pickType(id)}
        style={{
          flex: 1, minHeight: touch.min, padding: '10px 8px', borderRadius: radius.md, cursor: 'pointer', fontFamily: 'inherit',
          border: `2px solid ${on ? accent : color.outlineVariant}`,
          background: on ? accent : color.surface, color: on ? color.onPrimary : '#374151',
          fontWeight: 700, fontSize: typo.body,
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
        }}
      >
        <Icon size={18} /> {label}
      </button>
    )
  }

  const canSend = !busy && title.trim().length > 0

  return (
    <>
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 400 }} />
      <div style={{
        position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 401,
        background: color.surface, borderRadius: `${radius.xl}px ${radius.xl}px 0 0`,
        boxShadow: '0 -4px 32px rgba(0,0,0,0.18)', maxHeight: '85vh',
        display: 'flex', flexDirection: 'column',
        fontFamily: "'Segoe UI', system-ui, sans-serif",
      }}>
        <div style={{ display: 'flex', alignItems: 'center', padding: '14px 18px 10px', gap: 10 }}>
          <span style={{ fontWeight: 700, fontSize: typo.title, color: color.onSurface, flex: 1 }}>Report or request</span>
          <button onClick={onClose} aria-label="Close" style={{
            width: touch.min, height: touch.min, border: 'none', background: color.surfaceVariant,
            borderRadius: radius.md, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <X size={20} color={color.onSurfaceVariant} />
          </button>
        </div>

        <div style={{ overflowY: 'auto', padding: '4px 18px 24px' }}>
          <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
            {typeBtn('bug', 'Bug', Bug)}
            {typeBtn('feature', 'Feature', Lightbulb)}
          </div>

          <div style={{ marginBottom: 12 }}>
            <label style={wLbl}>Title</label>
            <input
              type="text"
              value={title}
              maxLength={LIMITS.title}
              onChange={e => setTitle(e.target.value)}
              placeholder={type === 'bug' ? 'e.g. Photos not printing' : 'e.g. Add a site sketch option'}
              style={{ ...wInp, borderColor: title ? accent : color.outline }}
            />
          </div>

          <div style={{ marginBottom: 12 }}>
            <label style={wLbl}>Details (optional)</label>
            <textarea
              value={description}
              maxLength={LIMITS.description}
              rows={4}
              onChange={e => setDescription(e.target.value)}
              style={{ ...wInp, height: 'auto', resize: 'vertical' }}
            />
          </div>

          <label style={{
            display: 'flex', alignItems: 'center', gap: 10, minHeight: touch.min,
            fontSize: typo.body, color: '#374151', marginBottom: 16,
          }}>
            <input
              type="checkbox"
              checked={includeDiag}
              onChange={e => setIncludeDiag(e.target.checked)}
              style={{ width: 20, height: 20 }}
            />
            Include app and device details
          </label>

          <button
            onClick={submit}
            disabled={!canSend}
            style={{
              width: '100%', minHeight: touch.min + 4, padding: 12, borderRadius: radius.md, border: 'none', fontFamily: 'inherit',
              fontSize: typo.body + 1, fontWeight: 700, color: color.onPrimary,
              cursor: canSend ? 'pointer' : 'default',
              background: canSend ? accent : color.outline,
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            }}
          >
            <Send size={18} /> {busy ? 'Sending…' : 'Send'}
          </button>

          {message.text && (
            <div style={{ marginTop: 12, fontSize: typo.body, color: TONE[message.tone], textAlign: 'center' }}>
              {message.text}
            </div>
          )}
        </div>
      </div>
    </>
  )
}
