import { describe, it, expect } from 'vitest'
import { PDFDocument, StandardFonts } from 'pdf-lib'
import { extractPages, formatGolden } from './pdfText'

async function samplePdf() {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const p1 = doc.addPage([595, 842])
  p1.drawText('Pole Record', { x: 50, y: 800, size: 10, font })
  p1.drawText('Dulhunty 12m', { x: 200, y: 700, size: 8, font })
  const p2 = doc.addPage([842, 595])
  p2.drawText('Page two', { x: 30, y: 560, size: 9, font })
  return doc.save()
}

describe('pdfText helper', () => {
  it('reports text positions top-origin, per page', async () => {
    const pages = await extractPages(await samplePdf())
    expect(pages.length).toBe(2)
    expect(pages[0][0]).toEqual({ str: 'Pole Record', x: 50, y: 42 })
    expect(pages[0][1]).toEqual({ str: 'Dulhunty 12m', x: 200, y: 142 })
    expect(pages[1][0]).toEqual({ str: 'Page two', x: 30, y: 35 })
  })

  it('formats a stable golden string in reading order', async () => {
    const text = formatGolden(await extractPages(await samplePdf()))
    expect(text).toBe('--- page 1\n42.0 50.0 Pole Record\n142.0 200.0 Dulhunty 12m\n--- page 2\n35.0 30.0 Page two\n')
  })
})
