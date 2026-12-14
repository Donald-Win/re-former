import { describe, it, expect } from 'vitest'
import { voltRange, voltRowStatus } from './LvServiceBoxLimits'

describe('voltRange — limits are inclusive', () => {
  it('line-to-line 388–424 V', () => {
    expect(voltRange('rw', '388')).toBe(true)
    expect(voltRange('wb', '424')).toBe(true)
    expect(voltRange('br', '387.9')).toBe(false)
    expect(voltRange('rw', '424.1')).toBe(false)
  })
  it('line-to-neutral 224–243 V', () => {
    expect(voltRange('rn', '224')).toBe(true)
    expect(voltRange('wn', '243')).toBe(true)
    expect(voltRange('bn', '244')).toBe(false)
  })
  it('blank is null', () => {
    expect(voltRange('rw', '')).toBe(null)
  })
})

describe('voltRowStatus — one row across every box', () => {
  it('empty when nothing entered', () => {
    expect(voltRowStatus([{ volts: { rw: '' } }], 'rw')).toBe('empty')
  })
  it('confirmed when all entered readings are in range', () => {
    expect(voltRowStatus([{ volts: { rw: '400' } }, { volts: { rw: '' } }, { volts: { rw: '410' } }], 'rw')).toBe('confirmed')
  })
  it('failed when any entered reading is out of range', () => {
    expect(voltRowStatus([{ volts: { rw: '400' } }, { volts: { rw: '430' } }], 'rw')).toBe('failed')
  })
})
