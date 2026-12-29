/**
 * LineFaultIndicatorPdfGenerator.js — PDF generator for the four As-built
 * Line Fault Indicator Records (360S014ER LM2SAT, ES PM3SAT, ET PM6SAT,
 * EU PM9SAT). The form is chosen by d.formId (see selectForm).
 *
 * The blank PDFs are fillable. Their widgets are removed and every value is
 * drawn as page content, using the shared Liberation font so macrons print.
 * Positions come from the widget rectangles in LineFaultIndicatorForms.js.
 *
 * Values come from the wizard. Prefilled values on the blank form are only
 * fallbacks, used when the tech has not entered anything.
 *
 * @param {object} d      - Wizard state with d.formId set
 * @param {Array}  photos - [{ dataUrl, name? }]
 * @returns {Promise<Uint8Array>}
 */
import { PDFDocument, rgb } from 'pdf-lib'
import { embedAppFont, fetchPdfTemplate, createPageDrawer, DEFAULT_INK } from '../../shared/pdfDrawUtils'
import { appendPhotosToPdf } from '../../shared/appendPhotosToPdf'
import { getFormSpec } from './LineFaultIndicatorForms'

const FS = 8.5
const CELL_FS = 8
const POLE_LABEL_SIZE = 10  // same size as the printed "Pole No.:" label
const LABEL_DESCENT = 2.2   // label box bottom to baseline, as in the diagram

// A value is only missing when it is undefined or null. An empty string
// means the tech cleared the field, so it must not fall back to the default.
const orDefault = (value, fallback) => (value === undefined || value === null ? fallback : value)

// Text inside a widget: 2pt in from the left, baseline 3.5pt above the bottom.
function cell(ctx, field, value, size = FS) {
  if (!field || value === undefined || value === null || value === '') return
  const [l, b] = field.rect
  const H = ctx.heights[field.page - 1]
  ctx.draws[field.page - 1].t(l + 2, H - b - 3.5 - size, String(value), size)
}

// Replace the printed "Pole No.:" with "Pole No." (black, as printed) and the
// entered number in the normal entry blue, all on one baseline. The printed label
// is whited out first, so only the redrawn text shows.
function poleLabel(pages, font, pole, value) {
  if (!pole || !pole.label) return
  const page = pages[pole.page - 1]
  const H = page.getHeight()
  const { x0, x1, top, bottom } = pole.label
  page.drawRectangle({
    x: x0 - 1, y: H - bottom - 1, width: (x1 - x0) + 2, height: (bottom - top) + 2,
    color: rgb(1, 1, 1), borderWidth: 0,
  })
  const baseline = H - bottom + LABEL_DESCENT
  const labelText = 'Pole No.'
  const v = String(value ?? '').trim()
  const avail = 560 - x0
  const fitSize = t => {
    let size = POLE_LABEL_SIZE
    while (size > 6 && font.widthOfTextAtSize(t, size) > avail) size -= 0.5
    return size
  }
  const size = fitSize(v ? `${labelText} ${v}` : labelText)
  page.drawText(labelText, { x: x0, y: baseline, size, font, color: rgb(0, 0, 0) })
  if (v) {
    const gap = font.widthOfTextAtSize(`${labelText} `, size)
    page.drawText(v, { x: x0 + gap, y: baseline, size, font, color: DEFAULT_INK })
  }
}

// Multi-line text that fills the widget from its top edge down.
function wrapBox(ctx, field, text, size = CELL_FS, lineHeight = 10) {
  if (!field || !text) return
  const [l, b, r, t] = field.rect
  const H = ctx.heights[field.page - 1]
  const maxWidth = r - l - 4
  const maxLines = Math.max(1, Math.floor((t - b - 4) / lineHeight))
  ctx.draws[field.page - 1].tWrap(l + 2, H - t + 3.5, text, maxWidth, size, lineHeight, maxLines)
}

export async function generateLfiPdf(d, photos = []) {
  const spec = getFormSpec(d.formId)
  if (!spec) throw new Error(`Line Fault Indicator generator: unknown form "${d.formId}"`)

  const templateBytes = await fetchPdfTemplate(`${import.meta.env.BASE_URL}forms/${spec.fileName}`)
  const pdfDoc = await PDFDocument.load(templateBytes)
  const font = await embedAppFont(pdfDoc)

  // Remove the widgets so their prefilled text does not show under ours.
  const form = pdfDoc.getForm()
  for (const f of form.getFields()) form.removeField(f)

  const pages = pdfDoc.getPages()
  const ctx = {
    heights: pages.map(p => p.getHeight()),
    draws: pages.map(p => createPageDrawer(p, font, DEFAULT_INK, p.getHeight())),
  }
  const F = spec.fields
  const D = spec.defaults

  // ── General details ───────────────────────────────────────────────────────
  cell(ctx, F.installer, d.namePrint)
  cell(ctx, F.contractor, d.contractor)
  cell(ctx, F.street, d.streetRoad)
  cell(ctx, F.townDistrict, [d.cityTown, d.district].filter(Boolean).join(', '))
  cell(ctx, F.dateInstalled, d.dateWorkCompleted)
  cell(ctx, F.ciwrNo, d.ciwrNo)
  cell(ctx, F.pcoWONo, d.pcoWONo)
  cell(ctx, F.jobCostCode, d.npJobNumber)

  // ── Pole numbers on the arrangement diagram ───────────────────────────────
  spec.poleKeys.forEach((key, i) => poleLabel(pages, font, spec.poles[key], (d.poles || [])[i]))

  // ── Equipment details (prefilled values can be changed by the tech) ───────
  cell(ctx, F.manufacturer, orDefault(d.manufacturer, D.manufacturer))
  cell(ctx, F.modelName, orDefault(d.modelName, D.modelName))
  cell(ctx, F.owner, orDefault(d.owner, D.owner))
  cell(ctx, F.ampRegion, d.ampRegion)
  cell(ctx, F.sapObject, d.sapObject)
  cell(ctx, F.feederId, d.feederId)
  cell(ctx, F.simId, d.simId)

  // ── Satellite placement: every conductor letter on the form ───────────────
  spec.letters.forEach(letter => {
    const cells = spec.satellites[letter]
    const sat = (d.satellites || {})[letter] || {}
    cell(ctx, cells.type, orDefault(sat.type, D.satType))
    cell(ctx, cells.volt, orDefault(sat.volt, D.volt))
    cell(ctx, cells.parts, sat.parts)
    cell(ctx, cells.serial, sat.serial)
    cell(ctx, cells.battery, sat.battery, CELL_FS)
  })

  // ── Pole master placement (PM forms only) ─────────────────────────────────
  if (spec.isPoleMaster) {
    const pm = d.pm || {}
    cell(ctx, F.pmPoleId, pm.poleId)
    cell(ctx, F.pmPartNo, pm.partNo)
    cell(ctx, F.pmSerialNo, pm.serial)
    cell(ctx, F.powerSupply, pm.power)
    if (pm.power === 'AC') cell(ctx, F.powerSupplyAc, pm.acTransformerId)
  }

  // ── Comments ──────────────────────────────────────────────────────────────
  wrapBox(ctx, F.comments, d.comments)

  if (photos && photos.length > 0) await appendPhotosToPdf(pdfDoc, photos)

  return new Uint8Array(await pdfDoc.save())
}
