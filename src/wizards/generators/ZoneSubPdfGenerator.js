/**
 * ZoneSubPdfGenerator.js — PDF generator for 360S014EF
 * (AS-Built Zone Substation Equipment Record).
 *
 * Page 1: header values, maintenance and replacement blocks.
 * Page 2: equipment table, 13 rows, landscape (uses the page's own height).
 *
 * Positions and limits come from shared/formLimits.js, the same file the wizard uses.
 * Values that arrive from the project or My Details (not typed on this form) are fitted:
 * shrunk to 6.5pt if needed, then cut as a last resort, with a console warning.
 *
 * @param {object} d      - Wizard form state (see ZoneSubWizard.jsx)
 * @param {Array}  photos - Array of { dataUrl: string, name?: string }
 * @returns {Promise<Uint8Array>}
 */

import { openFormTemplate, createPageDrawer, DEFAULT_INK, drawSignature } from '../../shared/pdfDrawUtils'
import { appendPhotosToPdf } from '../../shared/appendPhotosToPdf'
import { ZONE_SUB } from '../../shared/formLimits'
import { placeInLines } from '../../shared/textFit'

const getTemplateUrl = () =>
  `${import.meta.env.BASE_URL}forms/360S014EF.pdf`

const FS = ZONE_SUB.size
const MIN_FS = 6.5

/**
 * Fit a value into a width: shrink to MIN_FS, then cut characters if still too long.
 * Exported for tests.
 */
export function fitText(font, text, width, size = FS) {
  let out = String(text ?? '').replace(/\s+/g, ' ').trim()
  let s = size
  while (s > MIN_FS && font.widthOfTextAtSize(out, s) > width) s -= 0.5
  if (font.widthOfTextAtSize(out, s) > width) {
    while (out && font.widthOfTextAtSize(out, s) > width) out = out.slice(0, -1)
    console.warn(`[ZoneSub] a value was cut to fit ${Math.round(width)}pt`)
  }
  return { text: out, size: s }
}

export async function generateEfPdf(d, photos = []) {
  const { pdfDoc, font } = await openFormTemplate(getTemplateUrl())
  // The blank form is fillable. Its equipment dropdowns have white backgrounds and
  // would be drawn over the printed values, so remove every form field first.
  const form = pdfDoc.getForm()
  for (const field of form.getFields()) form.removeField(field)
  const [p1, p2] = pdfDoc.getPages()
  const draw1 = createPageDrawer(p1, font, DEFAULT_INK, p1.getHeight())
  const draw2 = createPageDrawer(p2, font, DEFAULT_INK, p2.getHeight())
  const cal = !!d.__calibrate
  const txt = (key, raw) => (cal ? key : (raw ?? ''))
  const measure = (t, s) => font.widthOfTextAtSize(t, s)

  const H = ZONE_SUB.header
  const M = ZONE_SUB.maintenance
  const R = ZONE_SUB.replacement
  const T = ZONE_SUB.table

  // Left-aligned value, starting at x0 on the baseline.
  const line = (spec, key, raw) => {
    const f = fitText(font, txt(key, raw), spec.x1 - spec.x0)
    draw1.t(spec.x0, spec.base - f.size, f.text, f.size)
  }

  // Centred value inside a box.
  const boxed = (spec, key, raw) => {
    const f = fitText(font, txt(key, raw), spec.x1 - spec.x0)
    draw1.tc(spec.x0, spec.x1 - spec.x0, spec.base - f.size, f.text, f.size)
  }

  // Lines of text across printed lines.
  const para = (spec, key, raw) => {
    const { placed, overflow } = placeInLines(txt(key, raw), spec.lines, FS, measure)
    if (overflow && !cal) console.warn(`[ZoneSub] ${key} is longer than ${spec.lines.length} printed lines; cut`)
    placed.forEach(p => draw1.t(p.x0, p.base - FS, p.text, FS))
  }

  // ── Page 1: header ──────────────────────────────────────────────────────────
  line(H.substation, 'substation', d.substation)
  line(H.streetRoad, 'streetRoad', d.streetRoad)
  line(H.contractor, 'contractor', d.contractor)
  line(H.cityTown, 'cityTown', d.cityTown)
  line(H.district, 'district', d.district)
  line(H.dateWorkCompleted, 'dateWorkCompleted', d.dateWorkCompleted)
  line(H.pcoWONo, 'pcoWONo', d.pcoWONo)
  line(H.ciwrNo, 'ciwrNo', d.ciwrNo)
  line(H.contractorJobCostCode, 'contractorJobCostCode', d.npJobNumber)
  line(H.namePrint, 'namePrint', d.namePrint)
  if (!cal && d.signed) {
    await drawSignature(pdfDoc, p1, d.signed, H.signed.x0 + 2, H.signed.top,
      H.signed.x1 - H.signed.x0 - 4, H.signed.maxH, p1.getHeight())
  }

  // ── Page 1: maintenance (only when it applies) ───────────────────────────────
  const mOn = !!d.maintenanceApplies
  boxed(M.equipmentId, 'maintenanceEquipmentId', mOn ? d.maintenanceEquipmentId : '')
  boxed(M.parentEquipmentId, 'maintenanceParentEquipmentId', mOn ? d.maintenanceParentEquipmentId : '')
  boxed(M.equipmentDescription, 'maintenanceEquipmentDescription', mOn ? d.maintenanceEquipmentDescription : '')
  para(M.description, 'maintenanceDescription', mOn ? d.maintenanceDescription : '')

  // ── Page 1: new / replacement (only when it applies) ─────────────────────────
  const rOn = !!d.replacementApplies
  boxed(R.newEquipmentId, 'newEquipmentId', rOn ? d.newEquipmentId : '')
  boxed(R.oldEquipmentId, 'oldEquipmentId', rOn ? d.oldEquipmentId : '')
  boxed(R.drawingReferenceNo, 'drawingReferenceNo', rOn ? d.drawingReferenceNo : '')
  boxed(R.manufacturer, 'manufacturer', rOn ? d.manufacturer : '')
  boxed(R.model, 'model', rOn ? d.model : '')
  boxed(R.serialNo, 'serialNo', rOn ? d.serialNo : '')
  para(R.description, 'replacementDescription', rOn ? d.replacementDescription : '')

  // ── Page 2: equipment table ──────────────────────────────────────────────────
  // Blank rows are dropped, then the rest are placed from the top of the table.
  const rows = (d.additionalItems || [])
    .filter(r => r && (r.installedOrRemoved || r.equipmentId || r.serialNo ||
      r.manufacturerModel || r.description || r.drawingRef))
    .slice(0, T.rows)
  rows.forEach((row, i) => {
    const base = T.top + i * T.pitch + T.baseOffset
    for (const [key, spec] of Object.entries(T.cols)) {
      const f = fitText(font, txt(key, row[key]), spec.x1 - spec.x0)
      draw2.tc(spec.x0, spec.x1 - spec.x0, base - f.size, f.text, f.size)
    }
  })

  if (photos && photos.length > 0) await appendPhotosToPdf(pdfDoc, photos)

  return new Uint8Array(await pdfDoc.save())
}
