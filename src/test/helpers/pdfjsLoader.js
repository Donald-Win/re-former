// Loads pdfjs-dist in Node. Shims the few browser globals and newer JavaScript APIs
// that pdfjs 6 expects but Node 22 lacks. Text extraction and operator parsing never
// render, so the shims only need to exist, not to be correct.
import path from 'node:path'
import { createRequire } from 'node:module'

if (typeof globalThis.DOMMatrix === 'undefined') {
  globalThis.DOMMatrix = class DOMMatrix {
    constructor() { this.a = 1; this.b = 0; this.c = 0; this.d = 1; this.e = 0; this.f = 0 }
  }
}
if (typeof globalThis.Path2D === 'undefined') globalThis.Path2D = class Path2D {}
if (typeof Promise.try !== 'function') {
  Promise.try = (fn, ...args) => new Promise(resolve => resolve(fn(...args)))
}
if (typeof Math.sumPrecise !== 'function') {
  Math.sumPrecise = values => {
    let sum = 0
    for (const v of values) sum += v
    return sum
  }
}
if (typeof Uint8Array.prototype.toHex !== 'function') {
  Uint8Array.prototype.toHex = function toHex() {
    return Array.from(this, b => b.toString(16).padStart(2, '0')).join('')
  }
}

for (const C of [Map, WeakMap]) {
  if (typeof C.prototype.getOrInsertComputed !== 'function') {
    C.prototype.getOrInsertComputed = function getOrInsertComputed(key, makeValue) {
      if (!this.has(key)) this.set(key, makeValue(key))
      return this.get(key)
    }
  }
}

let cached = null
export async function loadPdfjs() {
  if (!cached) cached = import('pdfjs-dist/build/pdf.mjs')
  const pdfjs = await cached
  return pdfjs
}

// Folder holding pdfjs's standard font metrics and CMaps (ships inside pdfjs-dist).
export function pdfjsAssetDirs() {
  const root = path.dirname(createRequire(import.meta.url).resolve('pdfjs-dist/package.json'))
  return {
    standardFontDataUrl: path.join(root, 'standard_fonts') + path.sep,
    cMapUrl: path.join(root, 'cmaps') + path.sep,
  }
}
