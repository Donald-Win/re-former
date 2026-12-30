// Serves the blank PDFs and the app font from disk, in place of the browser's fetch,
// so generators can run under Node. The files are not in the repository, so tests
// that need them are skipped unless they are present (see hasServiceFiles).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
export const PUBLIC_DIR = process.env.PUBLIC_DIR || path.resolve(here, '../../../public')

export function hasServiceFiles() {
  return fs.existsSync(path.join(PUBLIC_DIR, 'forms', '360S014EC.pdf'))
    && fs.existsSync(path.join(PUBLIC_DIR, 'fonts', 'LiberationSans-Regular.ttf'))
}

const realFetch = globalThis.fetch

export function installServiceFetch() {
  globalThis.fetch = async (url, opts) => {
    const u = new URL(String(url), 'http://test.local')
    const rel = u.pathname.replace(/^\/+/, '')
    if (/^(forms|fonts|geoid)\//.test(rel)) {
      const file = path.join(PUBLIC_DIR, rel)
      if (!fs.existsSync(file)) return new Response('not found', { status: 404 })
      return new Response(fs.readFileSync(file))
    }
    return realFetch(url, opts)
  }
}

export function restoreFetch() {
  globalThis.fetch = realFetch
}
