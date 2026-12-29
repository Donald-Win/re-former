import { describe, it, expect } from 'vitest'
import * as M from './LineFaultIndicatorForms'

describe('form selection', () => {
  it('layout alone decides 6 and 9 conductor work', () => {
    expect(M.selectForm({ layout: 'trunkSpur6' })).toBe('PM6SAT')
    expect(M.selectForm({ layout: 'junction9', masterType: 'line' })).toBe('PM9SAT')
  })
  it('a single trunk needs the master answer', () => {
    expect(M.selectForm({ layout: 'trunk3', masterType: 'line' })).toBe('LM2SAT')
    expect(M.selectForm({ layout: 'trunk3', masterType: 'pole' })).toBe('PM3SAT')
    expect(M.selectForm({ layout: 'trunk3' })).toBe(null)
    expect(M.selectForm({})).toBe(null)
  })
  it('only the single trunk asks the master question', () => {
    expect(M.needsMasterQuestion('trunk3')).toBe(true)
    expect(M.needsMasterQuestion('trunkSpur6')).toBe(false)
  })
})

describe('form data matches the blank PDFs', () => {
  it('each form has the satellite count its layout implies', () => {
    for (const id of M.FORM_IDS) {
      const s = M.getFormSpec(id)
      expect(s.letters).toHaveLength(s.satelliteCount)
      expect(s.poleKeys.length).toBeGreaterThanOrEqual(3)
    }
    expect(M.getFormSpec('PM6SAT').poleKeys).toHaveLength(4)
    expect(M.getFormSpec('PM9SAT').poleKeys).toHaveLength(5)
  })
  it('only PM forms carry the pole-master section', () => {
    expect(!!M.getFormSpec('LM2SAT').fields.pmPoleId).toBe(false)
    for (const id of ['PM3SAT', 'PM6SAT', 'PM9SAT']) {
      expect(!!M.getFormSpec(id).fields.pmPoleId).toBe(true)
    }
  })
  it('prefilled values and dropdown options are read from the PDFs', () => {
    for (const id of M.FORM_IDS) {
      const s = M.getFormSpec(id)
      expect(s.defaults.manufacturer).toBe('Horstmann')
      expect(s.defaults.owner).toBe('Powerco')
      expect(s.options.satType).toEqual(['Master', 'Satellite'])
      expect(s.options.volt).toContain('11')
    }
    expect(M.getFormSpec('LM2SAT').defaults.modelName).toBe('Smart Navigator 2.0')
    expect(M.getFormSpec('PM3SAT').defaults.modelName).toMatch(/Pole Master/)
    expect(M.getFormSpec('PM3SAT').options.power).toEqual(['AC', 'Solar'])
  })
  it('every rectangle is valid and on a real page', () => {
    for (const id of M.FORM_IDS) {
      const s = M.getFormSpec(id)
      const all = [
        ...Object.values(s.fields),
        ...Object.values(s.poles),
        ...Object.values(s.satellites).flatMap(r => Object.values(r)),
      ]
      for (const f of all) {
        const [l, b, r, t] = f.rect
        expect(r).toBeGreaterThan(l)
        expect(t).toBeGreaterThan(b)
        expect(f.page).toBeGreaterThanOrEqual(1)
        expect(f.page).toBeLessThanOrEqual(s.pageCount)
      }
    }
  })
})

describe('arrangement diagram region', () => {
  it('every pole has a printed label box on page 1 for the diagram', () => {
    for (const id of M.FORM_IDS) {
      for (const pole of Object.values(M.getFormSpec(id).poles)) {
        expect(pole.page).toBe(1)
        expect(pole.label.x1).toBeGreaterThan(pole.label.x0)
        expect(pole.label.bottom).toBeGreaterThan(pole.label.top)
      }
    }
  })
  it('the old badge check still holds', () => {
    for (const id of M.FORM_IDS) {
      for (const pole of Object.values(M.getFormSpec(id).poles)) {
        expect(pole.page).toBe(1)
      }
    }
  })
  it('sits inside page 1 for every form', () => {
    for (const id of M.FORM_IDS) {
      const { x0, x1, top, bottom } = M.getFormSpec(id).diagramBox
      expect(x1).toBeGreaterThan(x0)
      expect(bottom).toBeGreaterThan(top)
      expect(top).toBeGreaterThan(0)
      expect(bottom).toBeLessThan(842)
    }
  })
})

describe('wizard flow', () => {
  it('shows the master step only for a single trunk', () => {
    expect(M.buildSteps({ layout: 'trunk3' }).map(s => s.id)).toContain('master')
    expect(M.buildSteps({ layout: 'trunkSpur6' }).map(s => s.id)).not.toContain('master')
  })
  it('shows pole-master only for PM forms', () => {
    const lm = M.buildSteps({ layout: 'trunk3', masterType: 'line' }).map(s => s.id)
    const pm = M.buildSteps({ layout: 'trunk3', masterType: 'pole' }).map(s => s.id)
    expect(lm).not.toContain('pole')
    expect(pm).toContain('pole')
  })
  it('form steps appear only once the form is known', () => {
    expect(M.buildSteps({ layout: 'trunk3' }).map(s => s.id)).not.toContain('satellites')
    expect(M.buildSteps({ layout: 'junction9' }).map(s => s.id)).toContain('satellites')
  })
  it('blocks moving on until layout and master are answered', () => {
    expect(M.canAdvance('layout', {})).toBe(false)
    expect(M.canAdvance('layout', { layout: 'trunk3' })).toBe(true)
    expect(M.canAdvance('master', { layout: 'trunk3' })).toBe(false)
    expect(M.canAdvance('master', { masterType: 'line' })).toBe(true)
    expect(M.canAdvance('comments', {})).toBe(true)
  })
})
