// Loads each page's operator list (the drawing instructions pdfjs parses from the file).
// Shares the browser-global shims with pdfText.js.
import { loadPdfjs } from './pdfjsLoader.js'

export async function extractPageOperators(bytes) {
  const pdfjs = await loadPdfjs()
  const task = pdfjs.getDocument({
    data: new Uint8Array(bytes),
    isEvalSupported: false,
    disableFontFace: true,
    useSystemFonts: false,
  })
  const doc = await task.promise
  const pages = []
  try {
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n)
      const [, y0, , y1] = page.view
      const ops = await page.getOperatorList()
      pages.push({ height: y1 - y0, ops: { OPS: pdfjs.OPS, fnArray: ops.fnArray, argsArray: ops.argsArray } })
      page.cleanup()
    }
  } finally {
    await task.destroy()
  }
  return pages
}
