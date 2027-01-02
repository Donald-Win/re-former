import { describe, it, expect } from 'vitest'
import { parseBackup, summarise, backupFilename } from '../../shared/backupData'

const valid = (extra = {}) => JSON.stringify({ app: 're-former-backup', version: 1, prefs: {}, drafts: [], projects: [], ...extra })

describe('parseBackup', () => {
  it('rejects text that is not JSON', () => {
    expect(() => parseBackup('{nope')).toThrow(/valid backup/)
  })

  it('rejects a file from another app', () => {
    expect(() => parseBackup(JSON.stringify({ app: 'other', version: 1 }))).toThrow(/FormWorks backup/)
  })

  it('rejects a backup from a newer version', () => {
    expect(() => parseBackup(valid({ version: 99 }))).toThrow(/newer version/)
  })

  it('fills in missing lists, including the plan templates added later', () => {
    const b = parseBackup(JSON.stringify({ app: 're-former-backup', version: 1 }))
    expect(b.prefs).toEqual({})
    expect(b.drafts).toEqual([])
    expect(b.projects).toEqual([])
    expect(b.planTemplates).toEqual([])
  })

  it('summarises counts', () => {
    const b = parseBackup(valid({ drafts: [{}, {}], projects: [{}] }))
    expect(summarise(b)).toEqual({ prefs: 0, drafts: 2, projects: 1, planTemplates: 0 })
  })
})

describe('backupFilename', () => {
  it('uses the local date', () => {
    expect(backupFilename(new Date(2026, 11, 3))).toBe('re-former-backup-2026-12-03.json')
  })
})

