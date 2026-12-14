/**
 * LvServiceBoxLimits.js — measurement definitions and range checks for
 * 220F028C (LV Service Boxes, Cabinets and Subterranean Vaults Commissioning
 * Certificate).
 *
 * Shared by LvServiceBoxWizard.jsx (live in-form feedback) and
 * LvServiceBoxPdfGenerator.js (the Confirmed tick column), so both always use
 * the same thresholds. Pure data and functions, no dependencies.
 */

export const MAX_BOXES = 4

// Loop impedance rows, in printed order. A tick means the connection is acceptable.
export const LOOP_MEASUREMENTS = [
  { key: 'rw', label: 'R to W' },
  { key: 'rb', label: 'R to B' },
  { key: 'wb', label: 'W to B' },
  { key: 'rn', label: 'R to N' },
  { key: 'wn', label: 'W to N' },
  { key: 'bn', label: 'B to N' },
]

// LV voltage rows, in printed order. Readings must fall within min..max inclusive.
// The form's asterisk allows for volt drop on the service cable.
export const LV_VOLT_MEASUREMENTS = [
  { key: 'rw', label: 'R to W', acceptable: '388–424 V', min: 388, max: 424 },
  { key: 'wb', label: 'W to B', acceptable: '388–424 V', min: 388, max: 424 },
  { key: 'br', label: 'B to R', acceptable: '388–424 V', min: 388, max: 424 },
  { key: 'rn', label: 'R to N', acceptable: '224–243 V', min: 224, max: 243 },
  { key: 'wn', label: 'W to N', acceptable: '224–243 V', min: 224, max: 243 },
  { key: 'bn', label: 'B to N', acceptable: '224–243 V', min: 224, max: 243 },
]

/**
 * One reading against its row's limits.
 * Returns null (nothing entered) | true (in range) | false (out of range).
 */
export function voltRange(key, val) {
  if (val === '' || val == null) return null
  const m = LV_VOLT_MEASUREMENTS.find(x => x.key === key)
  const n = parseFloat(val)
  if (!m || Number.isNaN(n)) return false
  return n >= m.min && n <= m.max
}

/**
 * Status of one LV row across every box.
 * 'empty' (no reading entered) | 'confirmed' (all entered readings in range) | 'failed'.
 */
export function voltRowStatus(boxes, key) {
  const filled = (boxes || [])
    .map(b => b?.volts?.[key])
    .filter(v => v !== '' && v != null)
  if (filled.length === 0) return 'empty'
  return filled.every(v => voltRange(key, v) === true) ? 'confirmed' : 'failed'
}
