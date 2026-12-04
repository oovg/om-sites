/**
 * HTML notebooks: a notebook entry with `html: <page>` is shown as that page, from
 * `public/notebooks/<notebook>/html/`, with only the notebooks site's shared header added.
 * The page's own files sit beside it and are served at /<notebook>/<path>, so relative links resolve.
 */
import { copyFileSync, createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, normalize, relative, sep } from 'node:path'
import { mediaType } from './assets.ts'

/** Web file types, so the dev server sends stylesheets and scripts as such (browsers refuse them otherwise). */
const WEB_TYPES: Record<string, string> = {
  html: 'text/html; charset=utf-8', htm: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', json: 'application/json',
  map: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
  gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', ico: 'image/x-icon', woff: 'font/woff',
  woff2: 'font/woff2', ttf: 'font/ttf', otf: 'font/otf', mp4: 'video/mp4', webm: 'video/webm',
  mp3: 'audio/mpeg', wav: 'audio/wav', pdf: 'application/pdf', txt: 'text/plain; charset=utf-8',
  xml: 'application/xml', csv: 'text/csv; charset=utf-8', wasm: 'application/wasm',
}
const webType = (file: string) => WEB_TYPES[file.split('.').pop()?.toLowerCase() ?? ''] ?? mediaType(file)
import type { Entry, OuterMind } from './load.ts'
import { entriesOf } from './load.ts'

/** Is this path (relative to public/) inside a notebook's html/ folder? Such files aren't entries. */
export const isNotebookHtmlFile = (rel: string) => /^notebooks\/[^/]+\/html\//.test(rel)

/** The folder holding an HTML notebook's page and files. */
export const notebookHtmlDir = (om: OuterMind, nb: Entry<'notebook'>) => join(om.publicDir, 'notebooks', nb.file.split('/')[1], 'html')

/** A page path is a plain relative path inside html/: no "..", no leading slash. */
export const safePagePath = (p: string) => !!p && !p.startsWith('/') && !p.split(/[\\/]/).includes('..')

/** The page's HTML, or undefined when the entry isn't an HTML notebook or the page is missing. */
export function notebookPageHtml(om: OuterMind, nb: Entry<'notebook'>): string | undefined {
  const page = (nb.data as { html?: string }).html
  if (!page || !safePagePath(page)) return undefined
  const file = join(notebookHtmlDir(om, nb), page)
  return existsSync(file) ? readFileSync(file, 'utf8') : undefined
}

function filesIn(dir: string, out: string[] = [], root = dir): string[] {
  if (!existsSync(dir)) return out
  for (const name of readdirSync(dir).sort()) {
    if (name.startsWith('.')) continue
    const full = join(dir, name)
    if (statSync(full).isDirectory()) filesIn(full, out, root)
    else out.push(relative(root, full).split(sep).join('/'))
  }
  return out
}

const htmlNotebooks = (om: OuterMind) => entriesOf(om, 'notebook').filter((n) => (n.data as { html?: string }).html)

/** After a build: copy each HTML notebook's files to <out>/<notebook>/ (its rendered page is already index.html there). */
export function copyNotebookFiles(om: OuterMind, outDir: string): number {
  let n = 0
  for (const nb of htmlNotebooks(om)) {
    const dir = notebookHtmlDir(om, nb)
    const page = (nb.data as { html: string }).html
    for (const f of filesIn(dir)) {
      if (f === page && f === 'index.html') continue // the page with its header, rendered by the site
      const to = join(outDir, nb.slug, f)
      mkdirSync(join(to, '..'), { recursive: true })
      copyFileSync(join(dir, f), to)
      n++
    }
  }
  return n
}

/** In dev: serve /<notebook>/<path> from the notebook's html/ folder (the page itself is the site's route). */
export function notebookFilesMiddleware(load: () => OuterMind) {
  return (req: { url?: string }, res: any, next: () => void) => {
    const m = decodeURIComponent((req.url ?? '').split('?')[0]).match(/^\/([^/]+)\/(.+)$/)
    if (!m) return next()
    const om = load()
    const nb = htmlNotebooks(om).find((n) => n.slug === m[1])
    if (!nb || m[2] === 'index.html') return next()
    const dir = notebookHtmlDir(om, nb)
    const file = normalize(join(dir, m[2]))
    if (!file.startsWith(dir + sep) || !existsSync(file) || statSync(file).isDirectory()) return next()
    res.setHeader('Content-Type', webType(file))
    createReadStream(file).pipe(res)
  }
}
