/**
 * LimitedFields — text inputs that refuse any keystroke that would run past the printed
 * space on the form. The space comes from formLimits.js, so the wizard and PDF agree.
 */
import { useEffect, useState } from 'react'
import { wInp, wLbl } from './WizardInputs'
import { APP_ACCENT } from './constants'
import { acceptEdit, placeInLines } from './textFit'
import { measureText, loadMeasureFont, isMeasureReady, onMeasureReady } from './textMeasure'

/** True once the form font has loaded. Limited inputs stay disabled until then. */
export function useMeasureReady() {
  const [ready, setReady] = useState(isMeasureReady())
  useEffect(() => {
    if (isMeasureReady()) { setReady(true); return undefined }
    const off = onMeasureReady(() => setReady(true))
    loadMeasureFont()
    return off
  }, [])
  return ready
}

const hintStyle = { fontSize: 11, color: '#9ca3af', marginTop: 4 }

/** Single-line field. spec is a 'line' spec from formLimits.js. */
export function LimitedWF({ label, v, set, spec, size = 8, accent = APP_ACCENT, ph }) {
  const ready = useMeasureReady()
  const [focused, setFocused] = useState(false)
  const value = v || ''
  return (
    <div style={{ marginBottom: 12 }}>
      {label && <label style={wLbl}>{label}</label>}
      <input
        type="text"
        value={value}
        disabled={!ready}
        placeholder={ready ? ph : 'Loading…'}
        onChange={e => set(acceptEdit(value, e.target.value, spec, size, measureText))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{
          ...wInp,
          borderColor: focused || value ? accent : '#ddd',
          boxShadow: focused ? `0 0 0 3px ${accent}25` : 'none',
        }}
      />
      {focused && ready && (
        <div style={hintStyle}>
          Printed space: {Math.round(measureText(value, size))} of {Math.round(spec.x1 - spec.x0)} pt
        </div>
      )}
    </div>
  )
}

/** Multi-line field. spec is a 'lines' spec from formLimits.js. */
export function LimitedTA({ label, v, set, spec, size = 8, accent = APP_ACCENT, ph }) {
  const ready = useMeasureReady()
  const [focused, setFocused] = useState(false)
  const value = v || ''
  const used = ready ? placeInLines(value, spec.lines, size, measureText).placed.length : 0
  return (
    <div style={{ marginBottom: 12 }}>
      {label && <label style={wLbl}>{label}</label>}
      <textarea
        value={value}
        rows={spec.lines.length}
        disabled={!ready}
        placeholder={ready ? ph : 'Loading…'}
        onChange={e => set(acceptEdit(value, e.target.value, spec, size, measureText))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{
          ...wInp,
          height: 'auto',
          resize: 'vertical',
          borderColor: focused || value ? accent : '#ddd',
          boxShadow: focused ? `0 0 0 3px ${accent}25` : 'none',
        }}
      />
      <div style={hintStyle}>{used} of {spec.lines.length} printed lines used</div>
    </div>
  )
}
