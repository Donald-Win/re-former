// Extracts positioned text from a PDF so tests can compare what is printed where.
// Coordinates are reported top-origin (like the app's drawing helpers) and rounded
// to 0.1pt, so the golden files stay stable across runs.
import { loadPdfjs, pdfjsAssetDirs } from './pdfjsLoader.js'

const r1 = n => Math.round(n * 10) / 10

export async function extractPages(bytes) {
  const pdfjs = await loadPdfjs()
  const task = pdfjs.getDocument({
    data: new Uint8Array(bytes),
    isEvalSupported: false,
    disableFontFace: true,
    useSystemFonts: false,
    verbosity: 0,
    ...pdfjsAssetDirs(),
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
