import React, { useState, useEffect, useRef } from 'react'
import { APP_ACCENT } from './constants'
import { color, radius, type, touch, elevation } from './theme'

export const wInp = {
  width: '100%', minHeight: touch.min, padding: '12px 14px',
  border: `2px solid ${color.outline}`, borderRadius: radius.md,
  fontSize: type.input, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box',
  background: color.surfaceInput, color: color.onSurface,
}
export const wLbl = {
  display: 'block', fontSize: type.label, fontWeight: 700, color: color.onSurfaceVariant, marginBottom: 4,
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

// Focus ring used by every text input.
const focusRing = accent => `0 0 0 3px ${accent}25`

export function WF({ label, v, set, type: inputType = 'text', ph, accent = APP_ACCENT }) {
  const [focused, setFocused] = useState(false)
  const isNumeric = inputType === 'number'
  const { localValue, onChangeValue, commitNow } = useTextField(v, set)

  return (
    <div style={{ marginBottom: 12 }}>
      {label && <label style={{ ...wLbl, color: accent !== APP_ACCENT ? accent : wLbl.color }}>{label}</label>}
      <input
        type={isNumeric ? 'text' : inputType}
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
          borderColor: focused || localValue ? accent : color.outline,
          boxShadow: focused ? focusRing(accent) : 'none',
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
          minHeight: touch.min * 2,
          height: 'auto', resize: 'vertical',
          borderColor: focused || localValue ? accent : color.outline,
          boxShadow: focused ? focusRing(accent) : 'none',
        }} />
    </div>
  )
}

// Segmented / option buttons. Single-select unless `multi` is set.
export function WCB({ label, options, value, onChange, multi, accent = APP_ACCENT }) {
  return (
    <div style={{ marginBottom: 14 }}>
      {label && <label style={wLbl}>{label}</label>}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: label ? 4 : 0 }}>
        {options.map(o => {
          const sel = multi ? (value || []).includes(o) : value === o
          return (
            <button key={o} onClick={() => onChange(o)} style={{
              minHeight: touch.min, padding: '10px 14px', borderRadius: radius.md,
              border: `2px solid ${sel ? accent : color.outline}`,
              background: sel ? accent : color.surface,
              color: sel ? color.onPrimary : color.onSurface,
              fontFamily: 'inherit', fontSize: type.body, cursor: 'pointer', fontWeight: sel ? 700 : 400,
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
    <div style={{ marginBottom: 10, marginTop: 4, paddingBottom: 6, borderBottom: `2px solid ${accent}30` }}>
      <div style={{ fontSize: type.label, fontWeight: 700, color: accent, textTransform: 'uppercase', letterSpacing: '0.07em' }}>{label}</div>
      {sub && <div style={{ fontSize: type.caption, color: color.onSurfaceVariant, marginTop: 2, lineHeight: 1.4 }}>{sub}</div>}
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
        width: '100%', minHeight: touch.min, padding: '12px 14px', borderRadius: radius.md, marginBottom: 8,
        border: `2px solid ${confirmed ? accent : color.outlineVariant}`,
        background: confirmed ? accent + '12' : color.surface,
        boxShadow: elevation.level1,
        cursor: 'pointer', fontFamily: 'inherit',
        display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left',
      }}
    >
      <span style={{
        width: 24, height: 24, borderRadius: '50%', flexShrink: 0,
        background: confirmed ? accent : color.surfaceVariant,
        border: `2px solid ${confirmed ? accent : color.outline}`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 13, color: confirmed ? color.onPrimary : 'transparent', fontWeight: 700,
      }}>✓</span>
      <span style={{
        fontSize: type.body, lineHeight: 1.45,
        fontWeight: confirmed ? 600 : 400,
        color: confirmed ? color.onSurface : '#374151',
      }}>{label}</span>
    </button>
  )
}
