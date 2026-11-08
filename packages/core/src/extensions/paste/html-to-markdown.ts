/**
 * Clipboard HTML → Folio-dialect Markdown. Structure the dialect can express is kept: headings,
 * lists, tasks, quotes, code, tables, links, images, bold, italic, strike, highlight. Everything
 * else (colour, fonts, underline, alignment, sizes, merged cells) is dropped and its text kept.
 */

interface Context {
  readonly inPre: boolean
  readonly inTable: boolean
}

const BLOCK_TAGS = new Set([
  'P',
  'DIV',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'UL',
  'OL',
  'LI',
  'BLOCKQUOTE',
  'PRE',
  'TABLE',
  'HR',
  'SECTION',
  'ARTICLE',
  'HEADER',
  'FOOTER',
  'FIGURE',
  'MAIN',
  'ASIDE',
  'NAV',
  'DL',
  'DT',
  'DD',
])
const BLOCK_SELECTOR = [...BLOCK_TAGS].map(t => t.toLowerCase()).join(',')

/** CSS font weights: bold starts at 600, and 900 is the heaviest. */
const BOLD_WEIGHT = 600
const MAX_WEIGHT = 900

/** A block tag, or an inline wrapper that holds blocks, such as Google Docs' outer `<b>`. */
const isBlockish = (el: Element): boolean => BLOCK_TAGS.has(el.tagName) || el.querySelector(BLOCK_SELECTOR) !== null

const escapeText = (text: string): string => text.replaceAll(/[\\`*_[\]]|==|~~/g, match => `\\${match}`)

/** Markers must touch the text, so leading and trailing spaces move outside them. */
const wrap = (inner: string, open: string, close: string = open): string => {
  if (inner.trim() === '') return inner
  const lead = /^\s*/.exec(inner)?.[0] ?? ''
  const trail = /\s*$/.exec(inner)?.[0] ?? ''
  return `${lead}${open}${inner.trim()}${close}${trail}`
}

/** Google Docs and many editors express marks as inline styles on a `<span>`. */
const styleMarks = (el: HTMLElement): { bold: boolean; italic: boolean; strike: boolean; mono: boolean } => {
  const st = el.style
  const weight = st.fontWeight
  const decoration = st.textDecoration === '' ? st.textDecorationLine : st.textDecoration
  return {
    bold: weight === 'bold' || (Number(weight) >= BOLD_WEIGHT && Number(weight) <= MAX_WEIGHT),
    italic: st.fontStyle === 'italic',
    strike: decoration.includes('line-through'),
    mono: /mono|courier|consolas/i.test(st.fontFamily),
  }
}

/** A code span with enough backticks that a backtick inside cannot close it. */
const codeSpan = (text: string): string => {
  const longest = Math.max(0, ...Array.from(text.matchAll(/`+/g), m => m[0].length))
  const fence = '`'.repeat(longest + 1)
  const pad = text.startsWith('`') || text.endsWith('`') ? ' ' : ''
  return `${fence}${pad}${text}${pad}${fence}`
}

/** `<b>` is also Google Docs' wrapper for unbolded text, which says so with its own weight. */
const boldTag = (el: HTMLElement, children: string): string => {
  const w = el.style.fontWeight
  if (w === 'normal' || (w !== '' && w !== 'bold' && Number(w) < BOLD_WEIGHT)) return children
  return wrap(children, '**')
}

const link = (el: HTMLElement, children: string): string => {
  const href = el.getAttribute('href') ?? ''
  const text = children.trim()
  if (href === '' || /^\s*javascript:/i.test(href)) return text
  return text === '' ? '' : `[${text}](${href.replaceAll(' ', '%20').replaceAll(')', '%29')})`
}

const embed = (src: string, alt: string): string => (src !== '' && !src.startsWith('data:') ? `![${alt}](${src})` : '')

const image = (el: HTMLElement): string => embed(el.getAttribute('src') ?? '', el.getAttribute('alt') ?? '')

/** `<audio>` and `<video>`, whose address is on the element or its first `<source>`. */
const media = (el: HTMLElement): string => {
  const src = el.getAttribute('src') ?? el.querySelector('source')?.getAttribute('src') ?? ''
  return embed(src, el.getAttribute('aria-label') ?? el.getAttribute('title') ?? '')
}

/** Binned formatting (span, font, u, sub, sup…): keep the text and any marks the dialect has. */
const styled = (el: HTMLElement, ctx: Context, children: () => string): string => {
  const marks = styleMarks(el)
  if (marks.mono && !ctx.inPre) return codeSpan(el.textContent)
  let out = children()
  if (marks.strike) out = wrap(out, '~~')
  if (marks.italic) out = wrap(out, '*')
  if (marks.bold) out = wrap(out, '**')
  return out
}

const wrapIn =
  (mark: string) =>
  (_el: HTMLElement, content: string): string =>
    wrap(content, mark)

/** Tags whose Markdown is built from their converted content, by tag. */
const CONTENT_TAGS: Readonly<Record<string, (el: HTMLElement, content: string) => string>> = {
  STRONG: wrapIn('**'),
  B: boldTag,
  EM: wrapIn('*'),
  I: wrapIn('*'),
  S: wrapIn('~~'),
  DEL: wrapIn('~~'),
  STRIKE: wrapIn('~~'),
  MARK: wrapIn('=='),
  A: link,
}
const CODE_TAGS: ReadonlySet<string> = new Set(['CODE', 'KBD', 'SAMP'])
/** Tags with no text a reader sees. */
const DROPPED_TAGS: ReadonlySet<string> = new Set(['SCRIPT', 'STYLE', 'TEMPLATE'])

const inlineElement = (el: HTMLElement, ctx: Context): string => {
  if (el.tagName === 'BR') return ctx.inTable ? ' ' : '\\\n'
  if (el.tagName === 'IMG') return image(el)
  if (el.tagName === 'AUDIO' || el.tagName === 'VIDEO') return media(el)
  if (CODE_TAGS.has(el.tagName)) return ctx.inPre ? el.textContent : codeSpan(el.textContent)
  if (DROPPED_TAGS.has(el.tagName)) return ''
  const children = (): string => Array.from(el.childNodes, n => inline(n, ctx)).join('')
  const convert = CONTENT_TAGS[el.tagName]
  return convert === undefined ? styled(el, ctx, children) : convert(el, children())
}

const inline = (node: Node, ctx: Context): string => {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent ?? ''
    return ctx.inPre ? text : escapeText(text.replaceAll(/\s+/g, ' '))
  }
  return node instanceof HTMLElement ? inlineElement(node, ctx) : ''
}

const blocks = (parent: Node, ctx: Context): string[] => {
  const out: string[] = []
  let paragraph = ''
  const flush = (): void => {
    if (paragraph.trim() !== '') out.push(paragraph.trim())
    paragraph = ''
  }
  for (const node of parent.childNodes) {
    if (node instanceof Element && isBlockish(node)) {
      flush()
      out.push(...block(node, ctx))
    } else {
      paragraph += inline(node, ctx)
    }
  }
  flush()
  return out
}

const block = (el: Element, ctx: Context): string[] => {
  const heading = /^H([1-6])$/.exec(el.tagName)?.[1]
  if (heading !== undefined) {
    const text = Array.from(el.childNodes, n => inline(n, ctx))
      .join('')
      .trim()
    // A heading that is bold all through is a common paste artefact: the heading is enough.
    return text === '' ? [] : [`${'#'.repeat(Number(heading))} ${text.replace(/^\*\*(.*)\*\*$/, '$1')}`]
  }
  switch (el.tagName) {
    case 'HR': {
      return ['---']
    }
    case 'PRE': {
      const code = el.querySelector('code')
      const language = /language-([\w+-]+)/.exec(code?.className ?? '')?.[1] ?? ''
      const text = el.textContent.replace(/\n$/, '')
      const longest = Math.max(2, ...Array.from(text.matchAll(/`+/g), m => m[0].length))
      const fence = '`'.repeat(longest + 1)
      return [`${fence}${language}\n${text}\n${fence}`]
    }
    case 'BLOCKQUOTE': {
      return [
        blocks(el, ctx)
          .join('\n\n')
          .split('\n')
          .map(l => (l === '' ? '>' : `> ${l}`))
          .join('\n'),
      ]
    }
    case 'UL':
    case 'OL': {
      return [list(el, ctx)]
    }
    case 'TABLE': {
      return [table(el, ctx)]
    }
    default: {
      return blocks(el, ctx)
    }
  }
}

const list = (el: Element, ctx: Context): string => {
  const ordered = el.tagName === 'OL'
  let n = Number(el.getAttribute('start') ?? 1)
  const lines: string[] = []
  for (const li of el.children) {
    if (li.tagName !== 'LI') continue
    const box = li.querySelector<HTMLInputElement>(':scope > input[type=checkbox], :scope > p > input[type=checkbox]')
    let marker = '- '
    if (ordered) {
      marker = `${String(n)}. `
      n += 1
    } else if (box !== null) {
      marker = `- [${box.checked ? 'x' : ' '}] `
    }
    const indent = ' '.repeat(marker.length)
    const body = blocks(li, ctx).join('\n').split('\n')
    lines.push(marker + (body[0] ?? ''), ...body.slice(1).map(l => (l === '' ? l : indent + l)))
  }
  return lines.join('\n')
}

const table = (el: Element, ctx: Context): string => {
  const rows = Array.from(el.querySelectorAll('tr'), tr =>
    Array.from(tr.children, cell =>
      Array.from(cell.childNodes, n => inline(n, { ...ctx, inTable: true }))
        .join('')
        .split('|')
        .join(String.raw`\|`)
        .trim(),
    ),
  )
  if (rows.length === 0) return ''
  const columns = Math.max(...rows.map(r => r.length))
  const fit = (r: readonly string[]): string[] => Array.from({ length: columns }, (_, i) => r[i] ?? '')
  const [head = [], ...body] = rows.map(r => fit(r))
  return [
    `| ${head.join(' | ')} |`,
    `| ${head.map(() => '---').join(' | ')} |`,
    ...body.map(r => `| ${r.join(' | ')} |`),
  ].join('\n')
}

export const htmlToMarkdown = (html: string): string => {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  for (const n of doc.querySelectorAll('script, style, meta, link, title, head')) n.remove()
  return blocks(doc.body, { inPre: false, inTable: false })
    .join('\n\n')
    .replaceAll(/\n{3,}/g, '\n\n')
    .trim()
}
