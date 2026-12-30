import React, { useState, useEffect, useRef } from 'react'
import { APP_ACCENT } from './constants'

export const wInp = {
  width: '100%', padding: '9px 11px', border: '2px solid #ddd', borderRadius: 8,
  fontSize: 15, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box',
  background: '#fafafa', color: '#222',
}
export const wLbl = {
  display: 'block', fontSize: 12, fontWeight: 700, color: '#555', marginBottom: 3,
  textTransform: 'uppercase', letterSpacing: '0.05em',
}

// Typing updates local state straight away. The debounced write to the wizard
// (TEXT_DEBOUNCE_MS) keeps one keystroke from re-rendering the whole step. A
// pending write is flushed on blur.
const TEXT_DEBOUNCE_MS = 250

// Shared state for WF and WTA.
//
// - Outside changes (draft restore, GPS autofill, dev fill) are copied in only when
//   they differ from the last value this field sent, so a pending write can't
//   overwrite text typed after it.
// - A pending edit is written at once when the app is hidden or the field unmounts.
//   A timer that hasn't fired yet would be lost if iOS suspends the app.
function useTextField(v, set) {
  const [localValue, setLocalValue] = useState(v || '')
  const debounceRef = useRef(null)
  const latestRef   = useRef(v || '')  // what the field currently shows
  const lastSentRef = useRef(v || '')  // what this field last sent to the wizard
  const setRef      = useRef(set)

  useEffect(() => { setRef.current = set }, [set])

  // Outside changes only (see note 1 above).
  useEffect(() => {
    const incoming = v || ''
    if (incoming === lastSentRef.current) return
    if (debounceRef.current) {
      clearTimeout(debounceRef.current)
      debounceRef.current = null
    }
    lastSentRef.current = incoming
    latestRef.current = incoming
    setLocalValue(incoming)
  }, [v])

  // Send the latest value to the wizard now and cancel the pending timer.
  const commitNow = () => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current)
      debounceRef.current = null
    }
    lastSentRef.current = latestRef.current
    setRef.current(latestRef.current)
  }

  // Only sends when a write is actually pending.
  const flushIfPending = () => {
    if (debounceRef.current) commitNow()
  }

  const onChangeValue = next => {
    latestRef.current = next
    setLocalValue(next)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      debounceRef.current = null
      lastSentRef.current = next
      setRef.current(next)
    }, TEXT_DEBOUNCE_MS)
  }

  // Note 2: save pending text when the app is hidden or this field unmounts.
  // The handlers use only refs, so attaching them once on mount is safe.
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushIfPending()
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', flushIfPending)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', flushIfPending)
      flushIfPending()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return { localValue, onChangeValue, commitNow }
}

export function WF({ label, v, set, type = 'text', ph, accent = APP_ACCENT }) {
  const [focused, setFocused] = useState(false)
  const isNumeric = type === 'number'
  const { localValue, onChangeValue, commitNow } = useTextField(v, set)

  return (
    <div style={{ marginBottom: 12 }}>
      {label && <label style={{ ...wLbl, color: accent !== APP_ACCENT ? accent : wLbl.color }}>{label}</label>}
      <input
        type={isNumeric ? 'text' : type}
        inputMode={isNumeric ? 'numeric' : undefined}
        pattern={isNumeric ? '[0-9]*' : undefined}
        value={localValue}
        onChange={e => {
          const raw = e.target.value
          // Strip non-digits on desktop for numeric fields.
          // Mobile keyboards are already constrained via inputMode/pattern.
          onChangeValue(isNumeric ? raw.replace(/[^0-9]/g, '') : raw)
        }}
        placeholder={ph}
        onFocus={() => setFocused(true)}
        onBlur={() => { setFocused(false); commitNow() }}
        style={{
          ...wInp,
          borderColor: focused ? accent : localValue ? accent : '#ddd',
          boxShadow: focused ? `0 0 0 3px ${accent}25` : 'none',
        }} />
    </div>
  )
}

export function WTA({ label, v, set, rows = 3, ph, accent = APP_ACCENT }) {
  const [focused, setFocused] = useState(false)
  const { localValue, onChangeValue, commitNow } = useTextField(v, set)

  return (
    <div style={{ marginBottom: 12 }}>
      {label && <label style={{ ...wLbl, color: accent !== APP_ACCENT ? accent : wLbl.color }}>{label}</label>}
      <textarea value={localValue}
        onChange={e => onChangeValue(e.target.value)}
        rows={rows} placeholder={ph}
        onFocus={() => setFocused(true)}
        onBlur={() => { setFocused(false); commitNow() }}
        style={{
          ...wInp,
          height: 'auto', resize: 'vertical',
          borderColor: focused ? accent : localValue ? accent : '#ddd',
          boxShadow: focused ? `0 0 0 3px ${accent}25` : 'none',
        }} />
    </div>
  )
}

export function WCB({ label, options, value, onChange, multi, accent = APP_ACCENT }) {
  return (
    <div style={{ marginBottom: 14 }}>
      {label && <label style={wLbl}>{label}</label>}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: label ? 4 : 0 }}>
        {options.map(o => {
          const sel = multi ? (value || []).includes(o) : value === o
          return (
            <button key={o} onClick={() => onChange(o)} style={{
              padding: '7px 12px', borderRadius: 8,
              border: `2px solid ${sel ? accent : '#ddd'}`,
              background: sel ? accent : '#fff',
              color: sel ? '#fff' : '#333',
              fontFamily: 'inherit', fontSize: 13, cursor: 'pointer', fontWeight: sel ? 700 : 400,
            }}>{o}</button>
          )
        })}
      </div>
    </div>
  )
}

// Generic section header — pass accent to override colour
export function SectionHead({ label, sub, accent = APP_ACCENT }) {
  return (
    <div style={{ marginBottom: 10, marginTop: 4, paddingBottom: 5, borderBottom: `2px solid ${accent}30` }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: accent, textTransform: 'uppercase', letterSpacing: '0.07em' }}>{label}</div>
      {sub && <div style={{ fontSize: 11, color: '#888', marginTop: 1 }}>{sub}</div>}
    </div>
  )
}


// Tick row used on checklist steps. Tapping it toggles `confirmed`.
export function ConfirmToggle({ label, confirmed, onToggle, accent = APP_ACCENT }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      style={{
        width: '100%', padding: '11px 14px', borderRadius: 10, marginBottom: 6,
        border: `2px solid ${confirmed ? accent : '#e5e7eb'}`,
        background: confirmed ? accent + '12' : '#fff',
        cursor: 'pointer', fontFamily: 'inherit',
        display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left',
      }}
    >
      <span style={{
        width: 22, height: 22, borderRadius: '50%', flexShrink: 0,
        background: confirmed ? accent : '#f3f4f6',
        border: `2px solid ${confirmed ? accent : '#d1d5db'}`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 12, color: confirmed ? '#fff' : 'transparent', fontWeight: 700,
      }}>✓</span>
      <span style={{
        fontSize: 13, lineHeight: 1.45,
        fontWeight: confirmed ? 600 : 400,
        color: confirmed ? '#111827' : '#374151',
      }}>{label}</span>
    </button>
  )
}
