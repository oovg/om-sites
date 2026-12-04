/**
 * Bespoke notebook pages: a notebook slug → a hand-built HTML page kept in om-sites, served instead
 * of the shared template (decided by vengi, 2026-11-26). The page is an exact copy of its source;
 * the build changes only two things (see DECISIONS.md):
 *   1. a Google Fonts <link> is replaced by the same fonts, self-hosted (no third-party fonts at runtime);
 *   2. the shared dropdown header is inserted at the top of <body>, with its CSS in <head>.
 */
import fontsCss from '../styles/fonts.css?raw'
import headerCss from '../styles/header.css?raw'
import ies from './institutions-extitutions-substrates/index.html?raw'

export const bespokePages: Record<string, string> = {
  'institutions-extitutions-substrates': ies,
}

/** Variables the header CSS uses that a bespoke page may not define. */
const HEADER_VARS = ":root{--font-mono:'IBM Plex Mono',monospace;--wide-col:1100px;}"

/**
 * The page split around the point where the header goes, with fonts and header CSS in place.
 * Built-in pages (IES) also swap Google Fonts for self-hosted copies. Pages from the outer mind
 * (HTML notebooks) are otherwise left exactly as written, plus a <base> so their relative links
 * resolve beside them at /<notebook>/.
 */
export function bespokeParts(html: string, opts: { selfHostFonts?: boolean; base?: string } = { selfHostFonts: true }): { before: string; after: string } {
  let page = html
  if (opts.selfHostFonts) {
    page = page
      .replace(/<link[^>]+fonts\.googleapis\.com[^>]*>\s*/g, '')
      .replace(/<link[^>]+fonts\.gstatic\.com[^>]*>\s*/g, '')
  }
  const style = `<style>${fontsCss}\n${HEADER_VARS}\n${headerCss}</style>\n`
  page = /<\/head>/i.test(page) ? page.replace(/<\/head>/i, `${style}</head>`) : style + page
  if (opts.base && !/<base\s/i.test(page)) {
    const tag = `<base href="${opts.base}">`
    page = /<head[^>]*>/i.test(page) ? page.replace(/<head[^>]*>/i, (m) => `${m}${tag}`) : tag + page
  }
  const m = page.match(/<body[^>]*>/)
  if (!m || m.index === undefined) return { before: page, after: '' }
  const at = m.index + m[0].length
  return { before: page.slice(0, at), after: page.slice(at) }
}
