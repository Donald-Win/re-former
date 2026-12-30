import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { loadGeoidGrid, undulationAt, heightAboveSeaLevel } from '../../shared/geoid'

// A 3x3 grid with an undulation that rises by 1 m per degree of latitude and by 2 m per
// degree of longitude, so interpolated values are easy to check by hand.
const GRID = {
  lat0: -40, lon0: 170, dLat: 1, dLon: 1, nLat: 3, nLon: 3,
  values: [0, 2, 4,  1, 3, 5,  2, 4, 6],
}

const realFetch = globalThis.fetch
beforeAll(() => {
  globalThis.fetch = async () => new Response(JSON.stringify(GRID))
})
afterAll(() => { globalThis.fetch = realFetch })

describe('geoid grid', () => {
  beforeEach(async () => { await loadGeoidGrid() })

  it('returns exact node values', () => {
    expect(undulationAt(-40, 170)).toBe(0)
    expect(undulationAt(-39, 171)).toBe(3)
  })

  it('interpolates between nodes', () => {
    expect(undulationAt(-39.5, 170.5)).toBeCloseTo(1.5, 6)
  })

  it('returns null outside the grid', () => {
    expect(undulationAt(-45, 170)).toBeNull()
    expect(undulationAt(-40, 175)).toBeNull()
  })

  it('converts GPS height to height above sea level', async () => {
    expect(await heightAboveSeaLevel(50, -39, 171)).toBe(47)
  })

  it('returns null from heightAboveSeaLevel outside the grid', async () => {
    expect(await heightAboveSeaLevel(50, -60, 171)).toBeNull()
  })
})
