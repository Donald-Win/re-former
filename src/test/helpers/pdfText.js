// Extracts positioned text from a PDF so tests can compare what is printed where.
// Coordinates are reported top-origin (like the app's drawing helpers) and rounded
// to 0.1pt, so the golden files stay stable across runs.
import path from 'node:path'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

// pdfjs needs a few browser globals when it loads in Node. Text extraction never
// renders, so stubs are enough.
if (typeof globalThis.DOMMatrix === 'undefined') {
  globalThis.DOMMatrix = class DOMMatrix {
    constructor() { this.a = 1; this.b = 0; this.c = 0; this.d = 1; this.e = 0; this.f = 0 }
  }
}
if (typeof Uint8Array.prototype.toHex !== 'function') {
  Uint8Array.prototype.toHex = function toHex() {
    return Array.from(this, b => b.toString(16).padStart(2, '0')).join('')
  }
}
// Math.sumPrecise is a newer API that pdfjs calls when it reads font metrics.
if (typeof Math.sumPrecise !== 'function') {
  Math.sumPrecise = values => {
    let sum = 0
    for (const v of values) sum += v
    return sum
  }
}
if (typeof Promise.try !== 'function') {
  Promise.try = (fn, ...args) => new Promise(resolve => resolve(fn(...args)))
}
if (typeof globalThis.Path2D === 'undefined') globalThis.Path2D = class Path2D {}
const pdfjs = await import('pdfjs-dist/build/pdf.mjs')
const pdfjsRoot = path.dirname(createRequire(import.meta.url).resolve('pdfjs-dist/package.json'))

const r1 = n => Math.round(n * 10) / 10

export async function extractPages(bytes) {
  const task = pdfjs.getDocument({
    data: new Uint8Array(bytes),
    isEvalSupported: false,
    disableFontFace: true,
    useSystemFonts: false,
    verbosity: 0,
    cMapUrl: path.join(pdfjsRoot, 'cmaps') + path.sep,
    cMapPacked: true,
    // Standard font metrics (Helvetica and friends) ship inside pdfjs-dist.
    standardFontDataUrl: path.join(pdfjsRoot, 'standard_fonts') + path.sep,
  })
  const doc = await task.promise

  const pages = []
  try {
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n)
      const [, y0, , y1] = page.view
      const height = y1 - y0
      const content = await page.getTextContent()
      const items = content.items
        .filter(it => it.str && it.str.trim() !== '')
        .map(it => ({ str: it.str, x: r1(it.transform[4]), y: r1(height - it.transform[5]) }))
      pages.push(items)
      page.cleanup()
    }
  } finally {
    await task.destroy()
  }
  return pages
}

// One line per text item, reading order (top to bottom, left to right), grouped by page.
export function formatGolden(pages) {
  const body = pages.map((items, i) => {
    const lines = items
      .slice()
      .sort((a, b) => a.y - b.y || a.x - b.x)
      .map(t => `${t.y.toFixed(1)} ${t.x.toFixed(1)} ${t.str}`)
    return [`--- page ${i + 1}`, ...lines].join('\n')
  })
  return body.join('\n') + '\n'
}
