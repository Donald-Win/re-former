/**
 * textMeasure.js — browser-side text measurement for the wizard's hard limits.
 *
 * Loads the same Liberation Sans file the PDF embeds, and sums glyph advances the same way
 * pdf-lib does, so a value that fits here also fits on the printed form.
 */
import fontkit from '@pdf-lib/fontkit'

const FONT_URL = `${import.meta.env.BASE_URL}fonts/LiberationSans-Regular.ttf`
let font = null
let loading = null
const listeners = new Set()

export function isMeasureReady() {
  return font !== null
}

export function loadMeasureFont() {
  if (!loading) {
    loading = fetch(FONT_URL)
      .then(res => {
        if (!res.ok) throw new Error(`font HTTP ${res.status}`)
        return res.arrayBuffer()
      })
      .then(buf => {
        font = fontkit.create(new Uint8Array(buf))
        listeners.forEach(fn => fn())
      })
      .catch(err => {
        loading = null
        console.warn('[textMeasure] font unavailable', err)
      })
  }
  return loading
}

export function onMeasureReady(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/** Width in PDF points. Rough until the font has loaded; inputs wait for it. */
export function measureText(text, size) {
  const str = String(text ?? '')
  if (!font) return str.length * size * 0.55
  const run = font.layout(str)
  return run.glyphs.reduce((sum, g) => sum + g.advanceWidth, 0) * size / font.unitsPerEm
}
