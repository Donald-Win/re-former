import { describe, it, expect } from 'vitest'
import { PDFDocument, rgb } from 'pdf-lib'
import { extractGraphics, formatGraphics } from './pdfGraphics'

describe('pdfGraphics helper', () => {
  it('records stroked lines, rectangles and filled shapes in top-origin page space', async () => {
    const doc = await PDFDocument.create()
    const p = doc.addPage([595, 842])
    p.drawLine({ start: { x: 50, y: 800 }, end: { x: 200, y: 700 }, thickness: 1.5, color: rgb(0, 0, 0.6) })
    p.drawRectangle({ x: 300, y: 600, width: 40, height: 20, borderColor: rgb(1, 0, 0), borderWidth: 1 })
    p.drawCircle({ x: 100, y: 400, size: 20, color: rgb(0, 1, 0), opacity: 1 })
    const [page] = await extractGraphics(await doc.save())
    expect(page.length).toBe(3)
    expect(page[0]).toBe('stroke fill=default stroke=["#000099"] lw=1.5 bbox=50,42,200,142 pts=3')
    expect(page[1]).toBe('stroke fill=default stroke=["#ff0000"] lw=1 bbox=300,222,340,242 pts=4')
    expect(page[2]).toBe('fill fill=["#00ff00"] stroke=["#ff0000"] lw=0 bbox=80,422,120,462 pts=5')
  })

  it('formats one block per page', async () => {
    const doc = await PDFDocument.create()
    doc.addPage([100, 100]).drawLine({ start: { x: 0, y: 0 }, end: { x: 10, y: 10 }, thickness: 1, color: rgb(0, 0, 0) })
    const text = formatGraphics(await extractGraphics(await doc.save()))
    expect(text.startsWith('--- graphics page 1\n')).toBe(true)
  })
})
