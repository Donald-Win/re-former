// Golden-file tests for every PDF generator.
//
// Each generator is run on a fixed fixture, its text and positions are extracted,
// and the result is compared with src/test/golden/snapshots/<name>.txt.
//
// A missing snapshot fails the test. Snapshots are only written when UPDATE_GOLDEN=1
// (npm run test:golden:update), so a run can never create its own baseline.
//
// Needs the blank forms and app font in public/ (or PUBLIC_DIR). They are not in the
// repository, so the suite is skipped when they are absent.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { extractPages, formatGolden } from '../helpers/pdfText'
import { extractGraphics, formatGraphics } from '../helpers/pdfGraphics'
import { installServiceFetch, restoreFetch, hasServiceFiles } from '../helpers/serviceFiles'
import { FIXTURES } from './fixtures'

const here = path.dirname(fileURLToPath(import.meta.url))
const SNAP_DIR = path.join(here, 'snapshots')
const UPDATE = process.env.UPDATE_GOLDEN === '1'

// Static imports keep Vite and Vitest able to resolve each module.
const GENERATORS = {
  DistributionTransformer: () => import('../../wizards/generators/DistributionTransformerPdfGenerator.js').then(m => m.generateB28Pdf),
  EarthTest:               () => import('../../wizards/generators/EarthTestPdfGenerator.js').then(m => m.generateEjPdf),
  ElecEquip:               () => import('../../wizards/generators/ElecEquipPdfGenerator.js').then(m => m.generateEEPdf),
  ElecDistribution:        () => import('../../wizards/generators/ElecDistributionPdfGenerator.js').then(m => m.generateEbPdf),
  HVInspection:            () => import('../../wizards/generators/HVInspectionPdfGenerator.js').then(m => m.generateHvPdf),
  LvBox:                   () => import('../../wizards/generators/LvBoxPdfGenerator.js').then(m => m.generateEdPdf),
  LvConnection:            () => import('../../wizards/generators/LvConnectionPdfGenerator.js').then(m => m.generateEaPdf),
  Pole:                    () => import('../../wizards/generators/PolePdfGenerator.js').then(m => m.generatePolePdf),
  Transformer:             () => import('../../wizards/generators/TransformerPdfGenerator.js').then(m => m.generateTransformerPdf),
  ZoneSub:                 () => import('../../wizards/generators/ZoneSubPdfGenerator.js').then(m => m.generateEfPdf),
  DistPanel:               () => import('../../wizards/generators/DistPanelPdfGenerator.js').then(m => m.generateEiPdf),
  Streetlight:             () => import('../../wizards/generators/StreetlightPdfGenerator.js').then(m => m.generateEkPdf),
  CableTest:               () => import('../../wizards/generators/CableTestPdfGenerator.js').then(m => m.generateElPdf),
  LineFaultIndicator:      () => import('../../wizards/generators/LineFaultIndicatorPdfGenerator.js').then(m => m.generateLfiPdf),
  ConductorTension:        () => import('../../wizards/generators/ConductorTensionPdfGenerator.js').then(m => m.generateCtPdf),
  LvServiceBox:            () => import('../../wizards/generators/LvServiceBoxPdfGenerator.js').then(m => m.generateSvcBoxPdf),
}

describe.skipIf(!hasServiceFiles())('generator golden files', () => {
  beforeAll(() => installServiceFetch())
  afterAll(() => restoreFetch())

  for (const name of Object.keys(GENERATORS)) {
    it(name, async () => {
      const generate = await GENERATORS[name]()
      const bytes = await generate(FIXTURES[name], [])
      // Printed text (position and string), then vector drawing (ticks, plan lines,
      // circles) with its colour, width and bounding box.
      const got = formatGolden(await extractPages(bytes)) + formatGraphics(await extractGraphics(bytes))
      const file = path.join(SNAP_DIR, `${name}.txt`)

      if (UPDATE) {
        fs.mkdirSync(SNAP_DIR, { recursive: true })
        fs.writeFileSync(file, got)
        return
      }
      expect(fs.existsSync(file), `no snapshot for ${name}; run npm run test:golden:update on the baseline code`).toBe(true)
      expect(got).toBe(fs.readFileSync(file, 'utf8'))
    }, 30000)
  }
})
