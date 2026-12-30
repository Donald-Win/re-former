// Records the vector drawing on each page: lines, rectangles, circles and their
// stroke or fill colour, in page space. Text is handled by pdfText.js.
//
// The app draws ticks, plan lines, north arrows and circles as vector paths, so these
// are the things a refactor could move without changing the printed text.
import { extractPageOperators } from './pdfOps.js'

const r1 = n => Math.round(n * 10) / 10

// Matrix helpers. A matrix is [a, b, c, d, e, f] as used by the PDF `cm` operator.
const mul = (m, n) => [
  m[0] * n[0] + m[1] * n[2], m[0] * n[1] + m[1] * n[3],
  m[2] * n[0] + m[3] * n[2], m[2] * n[1] + m[3] * n[3],
  m[4] * n[0] + m[5] * n[2] + n[4], m[4] * n[1] + m[5] * n[3] + n[5],
]
const apply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]

export function graphicsFromOperators(ops, height) {
  const { OPS, fnArray, argsArray } = ops
  const out = []
  let ctm = [1, 0, 0, 1, 0, 0]
  const stack = []
  let path = []          // points in page space (PDF y, bottom-origin)
  let fillColor = 'default'
  let strokeColor = 'default'
  let lineWidth = 1
  const pushPt = (x, y) => path.push(apply(ctm, x, y))

  const addSegment = (op, a) => {
    if (op === OPS.moveTo || op === OPS.lineTo) pushPt(a[0], a[1])
    else if (op === OPS.curveTo) pushPt(a[4], a[5])
    else if (op === OPS.curveTo2 || op === OPS.curveTo3) pushPt(a[2], a[3])
    else if (op === OPS.rectangle) {
      const [x, y, w, h] = a
      pushPt(x, y); pushPt(x + w, y); pushPt(x + w, y + h); pushPt(x, y + h)
    }
  }
  // Path codes inside constructPath: 0 moveTo, 1 lineTo, 2 curveTo, 3 quadratic, 4 close.
  const PATH_CODE_ARGS = { 0: 2, 1: 2, 2: 6, 3: 4, 4: 0 }
  const PAINT_KIND = { [OPS.stroke]: 'stroke', [OPS.fill]: 'fill', [OPS.fillStroke]: 'fillStroke' }

  const paint = kind => {
    if (!kind || path.length === 0) { path = []; return }
    const xs = path.map(p => p[0]), ys = path.map(p => p[1])
    const [x0, y0, x1, y1] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
    // Convert to top-origin so the golden file reads like the text output.
    const top0 = height - y1, top1 = height - y0
    out.push(`${kind} fill=${fillColor} stroke=${strokeColor} lw=${lineWidth} ` +
      `bbox=${r1(x0)},${r1(top0)},${r1(x1)},${r1(top1)} pts=${path.length}`)
    path = []
  }

  for (let i = 0; i < fnArray.length; i++) {
    const op = fnArray[i]
    const a = argsArray[i] || []
    switch (op) {
      case OPS.save: stack.push(ctm.slice()); break
      case OPS.restore: ctm = stack.pop() || [1, 0, 0, 1, 0, 0]; break
      case OPS.transform: ctm = mul(a, ctm); break
      case OPS.setLineWidth: lineWidth = r1(a[0]); break
      case OPS.setFillRGBColor: case OPS.setFillColor: case OPS.setFillColorN:
      case OPS.setFillCMYKColor: case OPS.setFillGray: fillColor = JSON.stringify(a); break
      case OPS.setStrokeRGBColor: case OPS.setStrokeColor: case OPS.setStrokeColorN:
      case OPS.setStrokeCMYKColor: case OPS.setStrokeGray: strokeColor = JSON.stringify(a); break
      case OPS.constructPath: {
        // args: [paintOp, pathData, bbox]. pathData is an object with numeric keys that
        // holds segment codes followed by their coordinates, in order.
        const paintOp = a[0]
        const pathObj = Array.isArray(a[1]) ? a[1][0] : a[1]
        const data = Object.keys(pathObj || {}).sort((x, y) => x - y).map(k => pathObj[k])
        let i = 0
        while (i < data.length) {
          const code = data[i++]
          const n = PATH_CODE_ARGS[code] ?? 0
          const c = data.slice(i, i + n)
          i += n
          if (code === 0 || code === 1) pushPt(c[0], c[1])
          else if (code === 2) pushPt(c[4], c[5])
          else if (code === 3) pushPt(c[2], c[3])
        }
        paint(PAINT_KIND[paintOp])
        break
      }
      case OPS.moveTo: case OPS.lineTo: case OPS.curveTo: case OPS.curveTo2:
      case OPS.curveTo3: case OPS.rectangle: addSegment(op, a); break
      case OPS.closePath: break
      case OPS.stroke: paint('stroke'); break
      case OPS.fill: case OPS.eoFill: paint('fill'); break
      case OPS.fillStroke: case OPS.eoFillStroke: paint('fillStroke'); break
      case OPS.endPath: path = []; break
      default: break
    }
  }
  return out
}

export async function extractGraphics(bytes) {
  const pages = await extractPageOperators(bytes)
  return pages.map(p => graphicsFromOperators(p.ops, p.height))
}

export function formatGraphics(pages) {
  return pages.map((lines, i) => [`--- graphics page ${i + 1}`, ...lines].join('\n')).join('\n') + '\n'
}
