/**
 * LineFaultIndicatorDiagram.js — builds a one-page PDF showing only the
 * arrangement diagram from page 1 of a blank Line Fault Indicator form.
 *
 * The page is cropped with the form's own MediaBox/CropBox, so the printed
 * diagram is shown exactly as on the form. Each printed "Pole No.:" label is
 * whited out and replaced with "Pole 1", "Pole 2", … in the same position, so
 * the number on the diagram matches the wizard's pole entries. Entered pole
 * numbers replace the placeholder, so the diagram shows what the tech typed.
 */
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import { fetchPdfTemplate } from '../../shared/pdfDrawUtils'

const LABEL_SIZE = 10      // bold label size, PDF points
const LABEL_DESCENT = 2.2  // distance from the label box bottom to the baseline

export async function buildDiagramPdf(spec, poleValues = []) {
  const templateBytes = await fetchPdfTemplate(`${import.meta.env.BASE_URL}forms/${spec.fileName}`)
  const src = await PDFDocument.load(templateBytes)
  const out = await PDFDocument.create()
  const bold = await out.embedFont(StandardFonts.HelveticaBold)

  const [page] = await out.copyPages(src, [0])
  const H = page.getHeight()

  // Pole N in form order (poleKeys are Pole1 first).
  spec.poleKeys.forEach((key, i) => {
    const pole = spec.poles[key]
    if (!pole || pole.page !== 1 || !pole.label) return
    const { x0, x1, top, bottom } = pole.label
    // White out the printed "Pole No.:" label.
    page.drawRectangle({
      x: x0 - 1, y: H - bottom - 1, width: x1 - x0 + 2, height: bottom - top + 2,
      color: rgb(1, 1, 1), borderWidth: 0,
    })
    // Write the entered pole number in the same place, or "Pole N" until one is entered.
    const entered = String(poleValues[i] ?? '').trim()
    const text = entered || `Pole ${i + 1}`
    const avail = spec.diagramBox.x1 - x0 - 2
    let size = LABEL_SIZE
    while (size > 6 && bold.widthOfTextAtSize(text, size) > avail) size -= 0.5
    page.drawText(text, {
      x: x0, y: H - bottom + LABEL_DESCENT,
      size, font: bold, color: rgb(0, 0, 0),
    })
  })

  const { x0, x1, top, bottom } = spec.diagramBox
  const width = x1 - x0
  const height = bottom - top
  const y = H - bottom

  page.setMediaBox(x0, y, width, height)
  page.setCropBox(x0, y, width, height)
  out.addPage(page)

  return new Uint8Array(await out.save())
}
