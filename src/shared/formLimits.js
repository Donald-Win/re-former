/**
 * formLimits.js — printed space for every text field on the Zone Substation record
 * (360S014EF, v12), measured from the blank form. The wizard uses these as hard limits
 * and the PDF generator uses them for placement, so the two always agree.
 *
 * x0 / x1 are the usable edges, 3pt inside the printed rule or leader.
 * base is the value baseline, measured from the top of the page.
 * Left-aligned values start 3pt after the printed label. Values in boxes are centred.
 */

export const ZONE_SUB = {
  size: 8,

  header: {
    substation:            { kind: 'line', x0: 89,  x1: 335, base: 110.9, align: 'left' },
    streetRoad:            { kind: 'line', x0: 107, x1: 335, base: 132.8, align: 'left' },
    contractor:            { kind: 'line', x0: 395, x1: 550, base: 132.8, align: 'left' },
    cityTown:              { kind: 'line', x0: 90,  x1: 335, base: 150.1, align: 'left' },
    district:              { kind: 'line', x0: 230, x1: 335, base: 150.1, align: 'left' },
    dateWorkCompleted:     { kind: 'line', x0: 436, x1: 550, base: 150.1, align: 'left' },
    pcoWONo:               { kind: 'line', x0: 98,  x1: 335, base: 166.8, align: 'left' },
    ciwrNo:                { kind: 'line', x0: 237, x1: 335, base: 166.8, align: 'left' },
    signed:                { kind: 'image', x0: 384, x1: 550, top: 157, maxH: 14 },
    contractorJobCostCode: { kind: 'line', x0: 142, x1: 335, base: 184.1, align: 'left' },
    namePrint:             { kind: 'line', x0: 402, x1: 550, base: 184.1, align: 'left' },
  },

  maintenance: {
    equipmentId:          { kind: 'line', x0: 51,  x1: 203, base: 250.4, align: 'center' },
    parentEquipmentId:    { kind: 'line', x0: 223, x1: 380, base: 250.4, align: 'center' },
    equipmentDescription: { kind: 'line', x0: 400, x1: 550, base: 250.4, align: 'center' },
    description: {
      kind: 'lines',
      align: 'left',
      lines: [
        { x0: 288, x1: 550, base: 278.8 },
        { x0: 46,  x1: 550, base: 295.5 },
        { x0: 46,  x1: 550, base: 312.0 },
        { x0: 46,  x1: 550, base: 328.7 },
        { x0: 46,  x1: 550, base: 345.4 },
      ],
    },
  },

  replacement: {
    newEquipmentId:     { kind: 'line', x0: 51,  x1: 203, base: 416.4, align: 'center' },
    oldEquipmentId:     { kind: 'line', x0: 223, x1: 380, base: 416.4, align: 'center' },
    drawingReferenceNo: { kind: 'line', x0: 400, x1: 550, base: 416.4, align: 'center' },
    manufacturer:       { kind: 'line', x0: 51,  x1: 203, base: 458.9, align: 'center' },
    model:              { kind: 'line', x0: 223, x1: 380, base: 458.9, align: 'center' },
    serialNo:           { kind: 'line', x0: 400, x1: 550, base: 458.9, align: 'center' },
    description: {
      kind: 'lines',
      align: 'left',
      lines: [
        { x0: 239.5, x1: 550, base: 486.7 },
        { x0: 46,    x1: 550, base: 503.3 },
        { x0: 46,    x1: 550, base: 519.9 },
        { x0: 46,    x1: 550, base: 536.6 },
        { x0: 46,    x1: 550, base: 553.3 },
      ],
    },
  },

  // Page 2 equipment table (landscape, 842 x 595). Every cell is centred.
  table: {
    top: 165.26,
    pitch: 25.58,
    rows: 13,
    baseOffset: 15.8,
    cols: {
      installedOrRemoved: { kind: 'line', x0: 32.5,  x1: 111.9, align: 'center' },
      equipmentId:        { kind: 'line', x0: 117.9, x1: 189.9, align: 'center' },
      serialNo:           { kind: 'line', x0: 195.9, x1: 296.3, align: 'center' },
      manufacturerModel:  { kind: 'line', x0: 302.3, x1: 466.4, align: 'center' },
      description:        { kind: 'line', x0: 472.4, x1: 657.8, align: 'center' },
      drawingRef:         { kind: 'line', x0: 663.8, x1: 797.5, align: 'center' },
    },
  },
}
