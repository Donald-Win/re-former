import { describe, it, expect } from 'vitest'
import * as C from '../../wizards/generators/HVInspectionChecks'

const ids = list => list.map(c => c.id)
const equipIds = C.EQUIP_TYPES.map(e => e.id)

describe('HV inspection check definitions', () => {
  it('check ids are unique across all tables', () => {
    const all = [...ids(C.VISUAL_CHECKS), ...ids(C.OPERATION_CHECKS), ...ids(C.PERFORMANCE_CHECKS),
      ...ids(C.QA_CHECKS), ...ids(C.DOC_CHECKS), ...ids(C.OTHER_CHECKS)]
    expect(new Set(all).size).toBe(all.length)
  })

  it('equipment ids are unique', () => {
    expect(new Set(equipIds).size).toBe(equipIds.length)
  })

  it('every N/A entry refers to a real check id', () => {
    const visual = new Set(ids(C.VISUAL_CHECKS))
    const operation = new Set(ids(C.OPERATION_CHECKS))
    const performance = new Set(ids(C.PERFORMANCE_CHECKS))
    for (const k of Object.keys(C.VISUAL_NA)) expect(visual.has(k), `visual ${k}`).toBe(true)
    for (const k of Object.keys(C.OPERATION_NA)) expect(operation.has(k), `operation ${k}`).toBe(true)
    for (const k of Object.keys(C.PERFORMANCE_NA)) expect(performance.has(k), `performance ${k}`).toBe(true)
  })

  it('every N/A entry refers to a real equipment id', () => {
    const maps = [C.VISUAL_NA, C.OPERATION_NA, C.PERFORMANCE_NA]
    for (const map of maps) {
      for (const list of Object.values(map)) {
        for (const eq of list) expect(equipIds.includes(eq), `unknown equipment ${eq}`).toBe(true)
      }
    }
  })
})
