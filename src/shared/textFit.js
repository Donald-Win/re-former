/**
 * textFit.js — pure text-fitting rules for printed forms.
 *
 * Used by the wizard (hard limits while typing) and by the PDF generators (placing text).
 * The measure function is injected: measure(text, size) returns a width in PDF points.
 * The wizard passes fontkit-based measurement; the generator passes pdf-lib's own.
 */

const squash = s => String(s ?? '').replace(/\s+/g, ' ').trim()

/** Greedy word wrap. A word longer than the line is split by character. */
export function wrapWords(text, maxWidth, size, measure) {
  const src = squash(text)
  if (!src) return []
  const out = []
  let cur = ''
  for (const word of src.split(' ')) {
    const cand = cur ? `${cur} ${word}` : word
    if (measure(cand, size) <= maxWidth) { cur = cand; continue }
    if (cur) out.push(cur)
    cur = ''
    if (measure(word, size) <= maxWidth) { cur = word; continue }
    let part = ''
    for (const ch of word) {
      if (part === '' || measure(part + ch, size) <= maxWidth) part += ch
      else { out.push(part); part = ch }
    }
    cur = part
  }
  if (cur) out.push(cur)
  return out
}

/**
 * Place text into printed lines, each { x0, x1, base }. Each line takes as much text as fits
 * its own width, then the rest flows on. overflow is true when text is left over.
 */
export function placeInLines(text, lines, size, measure) {
  let rest = squash(text)
  const placed = []
  for (const ln of lines) {
    if (!rest) break
    const first = wrapWords(rest, ln.x1 - ln.x0, size, measure)[0] || ''
    if (!first) break
    placed.push({ ...ln, text: first })
    rest = rest.slice(first.length).trim()
  }
  return { placed, overflow: rest.length > 0 }
}

/**
 * What a field should hold after an edit. Returns next if it fits the printed space,
 * otherwise prev, so the field refuses the keystroke.
 * spec: { kind: 'line', x0, x1 }  or  { kind: 'lines', lines: [{ x0, x1, base }] }
 */
export function acceptEdit(prev, next, spec, size, measure) {
  const text = String(next ?? '')
  if (spec.kind === 'lines') {
    return placeInLines(text, spec.lines, size, measure).overflow ? prev : text
  }
  return measure(squash(text), size) <= spec.x1 - spec.x0 ? text : prev
}
