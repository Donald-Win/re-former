/**
 * LvServiceBoxPdfGenerator.js — PDF generator for 220F028C
 * (LV Service Boxes, Cabinets and Subterranean Vaults Commissioning Certificate).
 *
 * Three A4 portrait pages. Page 3 is document control and is not written to.
 *
 * Positions come from the blank form's own AcroForm widget rectangles, so every
 * value sits inside its printed box:
 *   Text (left):    x = widget left + 2, baseline 3.5pt above widget bottom
 *   Text (centred): x = widget left, width = widget width, same baseline rule
 *   Tick:           centred on the widget (x = centre − 4.5, cssY = centre − 7)
 *
 * The template is fillable, so the Signature1 field is removed (it is redrawn
 * below) and the rest are flattened before any text is drawn. That keeps the
 * printed boxes visible as page content, with the generated text on top.
 *
 * Up to four boxes. Each box is one column of the form: its Powerco Box ID,
 * the neutral ticks (section c), the loop tick column (section d) and the LV
 * reading column (section e). The section e Confirmed column is worked out
 * from the readings across all boxes, as on the Distribution Transformer
 * certificate.
 *
 * Rectangles below are [left, right, top, bottom] in top-origin PDF points.
 *
 * @param {object} d      - Wizard form state (see LvServiceBoxWizard.jsx)
 * @param {Array}  photos - Array of { dataUrl: string, name?: string }
 * @returns {Promise<Uint8Array>}
 */

import { PDFDocument } from 'pdf-lib'
import { embedAppFont, fetchPdfTemplate, createPageDrawer, DEFAULT_INK, A4_HEIGHT } from '../../shared/pdfDrawUtils'
import { renderFields } from '../../shared/pdfFieldRenderer'
import { appendPhotosToPdf } from '../../shared/appendPhotosToPdf'
import { MAX_BOXES, LOOP_MEASUREMENTS, LV_VOLT_MEASUREMENTS, voltRowStatus } from './LvServiceBoxLimits'

const getTemplateUrl = () =>
  `${import.meta.env.BASE_URL}forms/220F028C.pdf`

const FS = 9

// ─────────────────────────────────────────────────────────────────────────────
// Widget rectangles — page 1 header and as-built / installation sections
// ─────────────────────────────────────────────────────────────────────────────

const R = {
  jobName:          [114.6, 289.9, 260.4, 282.0],   // Text1
  contractorName:   [384.1, 553.3, 261.6, 279.6],   // Text2
  streetRoad:       [115.2, 291.7, 285.6, 323.4],   // Text3
  townDistrict:     [385.3, 553.9, 284.4, 303.6],   // Text4
  contractorRef:    [384.7, 553.3, 305.4, 324.0],   // Text5
  ciwrNo:           [114.6, 292.3, 326.4, 345.0],   // Text6
  dateCompleted:    [383.5, 554.5, 326.4, 346.2],   // Text7
  sapWONo:          [115.8, 291.1, 347.4, 364.9],   // Text8

  asBuiltEE:        [498.1, 552.1, 396.1, 412.3],   // CheckBox1
  asBuiltED:        [497.5, 552.1, 415.9, 430.3],   // CheckBox2
  asBuiltEI:        [498.1, 550.3, 434.5, 448.3],   // CheckBox3
  asBuiltLabelling: [499.9, 550.9, 454.3, 467.5],   // CheckBox4

  installLocation:  [499.3, 550.9, 502.3, 519.7],   // CheckBox5
  installHeight:    [500.5, 550.9, 522.1, 536.5],   // CheckBox6
  installTouchSafe: [498.7, 551.5, 540.7, 556.3],   // CheckBox7
}

// Page 1 — per-box Powerco Box ID and neutral ticks (section c), one entry per box.
const BOX_ID_P1 = [
  [183.0, 260.5, 610.9, 634.9],   // Text9
  [277.9, 358.3, 611.5, 634.3],   // Text10
  [372.7, 449.5, 611.5, 634.3],   // Text11
  [463.9, 550.3, 611.5, 634.3],   // Text12
]
const NEUTRAL_P1 = [
  [186.0, 266.5, 644.5, 666.7],   // CheckBox8
  [274.9, 364.3, 644.5, 666.7],   // CheckBox9
  [370.3, 456.1, 645.7, 666.7],   // CheckBox10
  [463.9, 549.1, 642.7, 666.7],   // CheckBox11
]
const EARTH_P1 = [
  [180.0, 267.1, 673.3, 720.7],   // CheckBox12
  [276.7, 360.1, 673.9, 719.5],   // CheckBox13
  [370.9, 453.7, 675.7, 720.7],   // CheckBox14
  [466.3, 553.9, 676.9, 721.9],   // CheckBox15
]

// ─────────────────────────────────────────────────────────────────────────────
// Widget rectangles — page 2 loop impedance, LV checks and attestation
// ─────────────────────────────────────────────────────────────────────────────

// Box ID headers above the loop table and the LV table.
const LOOP_ID_P2 = [
  [129.6, 211.2, 174.0, 196.8],   // Text13
  [239.4, 316.9, 176.4, 197.4],   // Text14
  [346.9, 422.5, 173.4, 197.4],   // Text15
  [457.9, 535.3, 173.4, 197.4],   // Text16
]
const LV_ID_P2 = [
  [96.6, 163.2, 421.9, 445.3],    // Text17
  [177.6, 242.4, 423.7, 444.7],   // Text18
  [255.7, 323.5, 421.9, 445.9],   // Text19
  [334.3, 402.7, 423.7, 444.7],   // Text20
]

// Loop tick cells: one rect per box (column), keyed by loop measurement.
const LOOP_P2 = {
  rw: [[126.6, 222.0, 203.4, 217.8], [235.2, 333.1, 205.2, 217.8], [343.9, 442.3, 204.0, 216.6], [453.7, 552.7, 204.6, 217.2]],
  rb: [[124.8, 225.6, 223.8, 236.4], [237.0, 330.7, 224.4, 235.8], [345.1, 443.5, 222.0, 236.4], [454.9, 555.7, 224.4, 236.4]],
  wb: [[124.8, 227.4, 243.0, 256.2], [234.6, 337.9, 240.6, 255.6], [344.5, 444.1, 240.6, 255.0], [456.1, 555.1, 239.4, 256.2]],
  rn: [[125.4, 227.4, 257.4, 272.4], [238.2, 336.7, 258.6, 273.6], [345.1, 445.9, 259.2, 274.2], [455.5, 552.7, 257.4, 275.4]],
  wn: [[123.0, 226.8, 275.4, 293.4], [234.6, 338.5, 276.6, 292.8], [344.5, 446.5, 276.6, 292.2], [454.9, 552.1, 276.6, 292.8]],
  bn: [[124.8, 229.2, 295.8, 310.2], [234.6, 335.5, 294.0, 310.2], [344.5, 442.3, 296.4, 312.0], [455.5, 550.9, 295.8, 311.4]],
}

// LV reading cells: one rect per box (column), keyed by LV measurement.
const LV_VOLT_P2 = {
  rw: [[93.0, 162.0, 451.9, 465.7], [174.6, 244.8, 451.9, 466.3], [253.3, 327.1, 453.1, 466.3], [334.3, 405.1, 453.1, 466.3]],
  wb: [[93.6, 163.8, 471.7, 484.9], [172.8, 246.6, 469.9, 486.1], [253.3, 327.7, 470.5, 486.1], [334.9, 406.3, 468.7, 483.7]],
  br: [[93.6, 163.8, 487.9, 502.3], [172.8, 247.2, 489.7, 504.7], [252.7, 327.7, 488.5, 503.5], [333.1, 406.3, 487.9, 504.7]],
  rn: [[93.6, 168.6, 507.7, 521.5], [173.4, 246.0, 508.9, 523.3], [252.1, 328.3, 505.3, 520.9], [333.1, 406.3, 507.7, 523.3]],
  wn: [[93.0, 165.6, 525.1, 539.5], [173.4, 245.4, 525.7, 538.9], [252.1, 327.7, 523.9, 540.7], [333.7, 407.5, 525.1, 540.7]],
  bn: [[92.4, 165.0, 542.5, 558.1], [172.8, 246.6, 543.7, 557.5], [252.7, 326.5, 544.3, 558.7], [333.7, 406.3, 543.1, 559.3]],
}

// LV Confirmed tick column — one rect per LV measurement row.
const LV_CONF_P2 = {
  rw: [491.5, 550.9, 451.3, 468.7],   // CheckBox40
  wb: [492.1, 550.3, 470.5, 487.9],   // CheckBox41
  br: [493.9, 550.9, 489.7, 505.3],   // CheckBox42
  rn: [492.7, 550.9, 507.1, 523.3],   // CheckBox43
  wn: [494.5, 547.9, 526.3, 541.3],   // CheckBox44
  bn: [492.7, 549.7, 541.3, 559.3],   // CheckBox45
}

// Testing attestation (section f).
const ATTEST = {
  printName: [116.4, 283.3, 619.9, 648.7],   // Text45
  date:      [118.2, 283.3, 652.3, 679.9],   // Text46
  isnId:     [370.9, 547.9, 652.3, 680.5],   // Text47
  signed:    [372.7, 547.9, 621.7, 646.3],   // Signature1
}

// ─────────────────────────────────────────────────────────────────────────────
// Field helpers — turn a widget rectangle into a renderFields descriptor
// ─────────────────────────────────────────────────────────────────────────────

// Text sits 2pt inside the left edge, with its baseline 3.5pt above the bottom edge.
const textAt = (r, value, { center = false } = {}) => (center
  ? { type: 'text', align: 'center', x: r[0], width: r[1] - r[0], y: r[3] - 3.5 - FS, size: FS, value }
  : { type: 'text', align: 'left', x: r[0] + 2, y: r[3] - 3.5 - FS, size: FS, value })

// A tick is centred on its box.
const tickAt = (r, value) => ({
  type: 'check',
  x: (r[0] + r[1]) / 2 - 4.5,
  y: (r[2] + r[3]) / 2 - 7,
  value,
})

// ─────────────────────────────────────────────────────────────────────────────
// FIELDS — static, single-instance fields
// ─────────────────────────────────────────────────────────────────────────────

export const FIELDS = {
  p1: {
    jobName:        textAt(R.jobName, d => d.projectName),
    contractorName: textAt(R.contractorName, d => d.contractor),
    streetRoad: {
      type: 'wrap',
      x: R.streetRoad[0] + 2,
      y: R.streetRoad[2] + 3,
      maxWidth: R.streetRoad[1] - R.streetRoad[0] - 4,
      size: FS,
      lineHeight: 10,
      maxLines: 3,
      value: d => d.streetRoad,
    },
    townDistrict:   textAt(R.townDistrict, d => [d.cityTown, d.district].filter(Boolean).join(', ')),
    contractorRef:  textAt(R.contractorRef, d => d.npJobNumber),
    ciwrNo:         textAt(R.ciwrNo, d => d.ciwrNo),
    dateCompleted:  textAt(R.dateCompleted, d => d.dateWorkCompleted),
    sapWONo:        textAt(R.sapWONo, d => d.pcoWONo),

    asBuiltEE:        tickAt(R.asBuiltEE, d => !!d.asBuiltEE),
    asBuiltED:        tickAt(R.asBuiltED, d => !!d.asBuiltED),
    asBuiltEI:        tickAt(R.asBuiltEI, d => !!d.asBuiltEI),
    asBuiltLabelling: tickAt(R.asBuiltLabelling, d => !!d.asBuiltLabelling),

    installLocation:  tickAt(R.installLocation, d => !!d.installLocation),
    installHeight:    tickAt(R.installHeight, d => !!d.installHeight),
    installTouchSafe: tickAt(R.installTouchSafe, d => !!d.installTouchSafe),
  },

  p2: {
    printName:  textAt(ATTEST.printName, d => d.namePrint),
    attestDate: textAt(ATTEST.date, d => d.dateWorkCompleted),
    isnId:      textAt(ATTEST.isnId, d => d.isnId),
    signed: {
      type: 'signature',
      x: ATTEST.signed[0] + 2,
      y: ATTEST.signed[2] + 2,
      maxW: ATTEST.signed[1] - ATTEST.signed[0] - 6,
      maxH: 20,
      value: d => d.signed,
    },
  },
}

// ─────────────────────────────────────────────────────────────────────────────
// Aligned table geometry
// The widget rectangles on the blank form do not sit on a consistent grid, so
// each table is redrawn on one column grid (the mean of its widgets, so every
// cell in a column has the same centre and width) and one row grid taken from
// the printed row labels (measured with pdfplumber, 9pt labels). Values sit
// 2.5pt above the label baseline, which is the project standard for rows.
// ─────────────────────────────────────────────────────────────────────────────

const mean = a => a.reduce((sum, v) => sum + v, 0) / a.length

// rectRows: array of rows, each row an array of 4 rects (one per box column).
function columnGrid(rectRows) {
  return [0, 1, 2, 3].map(c => {
    const rs = rectRows.map(r => r[c])
    return {
      cx: mean(rs.map(r => (r[0] + r[1]) / 2)),
      w:  mean(rs.map(r => r[1] - r[0])),
    }
  })
}

const LABEL_BASELINE = 7.1   // a 9pt printed label's baseline, measured from its top
const LABEL_CENTRE   = 3.85  // a 9pt printed label's vertical centre, measured from its top
const VALUE_GAP      = 2.5   // value baseline sits this far above the label baseline

// Section c — page 1 box columns (Box ID, neutral ticks, earth ticks share columns).
const PAGE1_COLS    = columnGrid([BOX_ID_P1, NEUTRAL_P1, EARTH_P1])
const BOX_ID_P1_CSS = mean(BOX_ID_P1.map(r => r[3])) - 3.5 - FS
const NEUTRAL_CY    = mean(NEUTRAL_P1.map(r => (r[2] + r[3]) / 2))
const EARTH_CY      = mean(EARTH_P1.map(r => (r[2] + r[3]) / 2))

// Section d — loop table. Row tops come from the printed labels.
const LOOP_ROW_TOP = { rw: 206.9, rb: 225.3, wb: 243.8, rn: 262.3, wn: 280.7, bn: 299.2 }
const LOOP_COLS    = columnGrid([LOOP_ID_P2, ...Object.values(LOOP_P2)])
const LOOP_ID_CSS  = mean(LOOP_ID_P2.map(r => r[3])) - 3.5 - FS

// Section e — LV table. Row tops come from the printed labels.
const LV_ROW_TOP = { rw: 455.7, wb: 474.0, br: 492.5, rn: 511.0, wn: 529.5, bn: 548.0 }
const LV_COLS    = columnGrid([LV_ID_P2, ...Object.values(LV_VOLT_P2)])
const LV_ID_CSS  = mean(LV_ID_P2.map(r => r[3])) - 3.5 - FS
const LV_CONF_CX = mean(Object.values(LV_CONF_P2).map(r => (r[0] + r[1]) / 2))

// Centred cell on an aligned column: x and width from the column grid.
const cellAt = (col, cssY, value) => ({
  type: 'text', align: 'center', x: col.cx - col.w / 2, width: col.w, y: cssY, size: FS, value,
})

// ─────────────────────────────────────────────────────────────────────────────
// Per-box descriptors — one set per box, built at generation time
// ─────────────────────────────────────────────────────────────────────────────

function boxFieldsP1(i, b) {
  const c = PAGE1_COLS[i]
  return {
    [`box${i}Id`]:      cellAt(c, BOX_ID_P1_CSS, () => b.id),
    [`box${i}Neutral`]: { type: 'check', x: c.cx - 4.5, y: NEUTRAL_CY - 7, value: () => !!b.neutralConnected },
    [`box${i}Earth`]:   { type: 'check', x: c.cx - 4.5, y: EARTH_CY - 7,   value: () => !!b.neutralEarthed },
  }
}

function boxFieldsP2(i, b) {
  const lc = LOOP_COLS[i]
  const vc = LV_COLS[i]
  const out = {
    [`box${i}LoopId`]: cellAt(lc, LOOP_ID_CSS, () => b.id),
    [`box${i}LvId`]:   cellAt(vc, LV_ID_CSS, () => b.id),
  }
  for (const m of LOOP_MEASUREMENTS) {
    out[`box${i}Loop_${m.key}`] = {
      type: 'check',
      x: lc.cx - 4.5,
      y: LOOP_ROW_TOP[m.key] + LABEL_CENTRE - 7,
      value: () => !!b.loop?.[m.key],
    }
  }
  for (const m of LV_VOLT_MEASUREMENTS) {
    out[`box${i}Volt_${m.key}`] = cellAt(
      vc,
      LV_ROW_TOP[m.key] + LABEL_BASELINE - VALUE_GAP - FS,
      () => b.volts?.[m.key] || '',
    )
  }
  return out
}

// ─────────────────────────────────────────────────────────────────────────────
// GENERATOR
// ─────────────────────────────────────────────────────────────────────────────

export async function generateSvcBoxPdf(d, photos = []) {
  const templateBytes = await fetchPdfTemplate(getTemplateUrl())
  const pdfDoc        = await PDFDocument.load(templateBytes)
  const font          = await embedAppFont(pdfDoc)

  // Remove the signature field (redrawn below), then flatten the rest so the
  // printed boxes become page content and the generated text sits on top.
  try {
    const form = pdfDoc.getForm()
    const sig = form.getFieldMaybe('Signature1')
    if (sig) form.removeField(sig)
    form.flatten()
  } catch (err) {
    console.warn('[LvServiceBoxPdfGenerator] could not flatten template fields:', err)
  }

  const [p1, p2] = pdfDoc.getPages()
  const draw1 = createPageDrawer(p1, font, DEFAULT_INK, A4_HEIGHT)
  const draw2 = createPageDrawer(p2, font, DEFAULT_INK, A4_HEIGHT)

  await renderFields({ pdfDoc, page: p1, draw: draw1 }, FIELDS.p1, d)
  await renderFields({ pdfDoc, page: p2, draw: draw2 }, FIELDS.p2, d)

  const boxes = (d.boxes || []).slice(0, MAX_BOXES)
  for (let i = 0; i < boxes.length; i++) {
    await renderFields({ pdfDoc, page: p1, draw: draw1 }, boxFieldsP1(i, boxes[i]), d)
    await renderFields({ pdfDoc, page: p2, draw: draw2 }, boxFieldsP2(i, boxes[i]), d)
  }

  // Section e — Confirmed column, worked out from the readings across all boxes.
  for (const m of LV_VOLT_MEASUREMENTS) {
    const cy = LV_ROW_TOP[m.key] + LABEL_CENTRE
    const status = voltRowStatus(boxes, m.key)
    if (status === 'confirmed') {
      draw2.ck(LV_CONF_CX - 4.5, cy - 7, true)
    } else if (status === 'failed') {
      draw2.tc(LV_CONF_CX - 10, 20, cy - 0.65 * FS, 'X', FS)
    }
  }

  if (photos && photos.length > 0) await appendPhotosToPdf(pdfDoc, photos)

  return new Uint8Array(await pdfDoc.save())
}
