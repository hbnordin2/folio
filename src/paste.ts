import { EditorView } from '@codemirror/view'

/**
 * HTML clipboard → Folio-dialect Markdown. Structure is kept; anything the
 * dialect can't express (colour, fonts, underline, alignment, sizes…) is
 * binned and only its text survives.
 */

type Ctx = { listDepth: number; inPre: boolean; inTable: boolean }

const BLOCK = new Set(['P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'PRE', 'TABLE', 'HR', 'SECTION', 'ARTICLE', 'HEADER', 'FOOTER', 'FIGURE'])

const BLOCK_SELECTOR = [...BLOCK].map(t => t.toLowerCase()).join(',')

/** Block tags, plus inline wrappers that contain blocks (e.g. Google Docs' outer <b>). */
function isBlockish(el: Element) {
  return BLOCK.has(el.tagName) || el.querySelector(BLOCK_SELECTOR) !== null
}

function escapeText(s: string) {
  return s.replace(/([\\`*_[\]]|==|~~)/g, '\\$1')
}

/** Google Docs and others express marks via inline styles on <span>. */
function styleMarks(el: HTMLElement) {
  const st = el.style
  const weight = st.fontWeight
  const bold = weight === 'bold' || (+weight >= 600 && +weight <= 900)
  const italic = st.fontStyle === 'italic'
  const strike = /line-through/.test(st.textDecoration || st.textDecorationLine)
  const mono = /mono|courier|consolas/i.test(st.fontFamily)
  return { bold, italic, strike, mono }
}

function wrap(inner: string, open: string, close = open) {
  if (!inner.trim()) return inner
  // Markers must hug the text: move surrounding whitespace outside.
  const lead = inner.match(/^\s*/)![0]
  const trail = inner.match(/\s*$/)![0]
  return `${lead}${open}${inner.trim()}${close}${trail}`
}

function inline(node: Node, ctx: Ctx): string {
  if (node.nodeType === Node.TEXT_NODE) {
    const t = node.textContent ?? ''
    return ctx.inPre ? t : escapeText(t.replace(/\s+/g, ' '))
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return ''
  const el = node as HTMLElement
  const kids = () => Array.from(el.childNodes).map(n => inline(n, ctx)).join('')
  switch (el.tagName) {
    case 'BR':
      return ctx.inTable ? ' ' : '\\\n'
    case 'STRONG':
      return wrap(kids(), '**')
    case 'B': {
      // Google Docs wraps the whole clipboard in <b style="font-weight:normal">.
      const w = el.style.fontWeight
      if (w === 'normal' || (w !== '' && w !== 'bold' && +w < 600)) return kids()
      return wrap(kids(), '**')
    }
    case 'EM':
    case 'I':
      return wrap(kids(), '*')
    case 'S':
    case 'DEL':
    case 'STRIKE':
      return wrap(kids(), '~~')
    case 'MARK':
      return wrap(kids(), '==')
    case 'CODE':
    case 'KBD':
    case 'SAMP':
      return ctx.inPre ? el.textContent ?? '' : '`' + (el.textContent ?? '').replace(/`/g, 'ˋ') + '`'
    case 'A': {
      const href = el.getAttribute('href') ?? ''
      const text = kids()
      if (!href || href.startsWith('javascript:')) return text
      return text.trim() ? `[${text.trim()}](${href.replace(/ /g, '%20')})` : ''
    }
    case 'IMG': {
      const src = el.getAttribute('src') ?? ''
      return src && !src.startsWith('data:') ? `![${el.getAttribute('alt') ?? ''}](${src})` : ''
    }
    case 'SPAN':
    case 'FONT':
    case 'U':
    case 'SUB':
    case 'SUP':
    case 'SMALL':
    case 'BIG':
    default: {
      // Binned formatting: keep the text, plus any marks the dialect can express.
      let out = kids()
      const m = styleMarks(el)
      if (m.mono && !ctx.inPre) return '`' + (el.textContent ?? '') + '`'
      if (m.strike) out = wrap(out, '~~')
      if (m.italic) out = wrap(out, '*')
      if (m.bold) out = wrap(out, '**')
      return out
    }
  }
}

function blocks(parent: Node, ctx: Ctx): string[] {
  const out: string[] = []
  let para = ''
  const flush = () => {
    if (para.trim()) out.push(para.trim())
    para = ''
  }
  for (const node of Array.from(parent.childNodes)) {
    if (node.nodeType === Node.ELEMENT_NODE && isBlockish(node as Element)) {
      flush()
      out.push(...block(node as HTMLElement, ctx))
    } else {
      para += inline(node, ctx)
    }
  }
  flush()
  return out
}

function block(el: HTMLElement, ctx: Ctx): string[] {
  const tag = el.tagName
  const h = /^H([1-6])$/.exec(tag)
  if (h) {
    const text = Array.from(el.childNodes).map(n => inline(n, ctx)).join('').trim()
    // Strip bold inside headings, a common paste artefact.
    return text ? [`${'#'.repeat(+h[1])} ${text.replace(/^\*\*(.*)\*\*$/, '$1')}`] : []
  }
  switch (tag) {
    case 'HR':
      return ['---']
    case 'PRE': {
      const code = el.querySelector('code')
      const lang = /language-(\w+)/.exec(code?.className ?? '')?.[1] ?? ''
      const text = (el.textContent ?? '').replace(/\n$/, '')
      return ['```' + lang + '\n' + text + '\n```']
    }
    case 'BLOCKQUOTE':
      return [blocks(el, ctx).join('\n\n').split('\n').map(l => (l ? `> ${l}` : '>')).join('\n')]
    case 'UL':
    case 'OL':
      return [list(el, ctx)]
    case 'TABLE':
      return [table(el, ctx)]
    default:
      return blocks(el, ctx)
  }
}

function list(el: HTMLElement, ctx: Ctx): string {
  const ordered = el.tagName === 'OL'
  let n = +(el.getAttribute('start') ?? 1)
  const lines: string[] = []
  for (const li of Array.from(el.children)) {
    if (li.tagName !== 'LI') continue
    const box = li.querySelector(':scope > input[type=checkbox], :scope > p > input[type=checkbox]') as HTMLInputElement | null
    const marker = ordered ? `${n++}. ` : box ? `- [${box.checked ? 'x' : ' '}] ` : '- '
    const indent = ' '.repeat(marker.length)
    const parts = blocks(li, { ...ctx, listDepth: ctx.listDepth + 1 })
    const body = parts.join('\n').split('\n')
    lines.push(marker + (body[0] ?? ''), ...body.slice(1).map(l => (l ? indent + l : l)))
  }
  return lines.join('\n')
}

function table(el: HTMLElement, ctx: Ctx): string {
  const rows = Array.from(el.querySelectorAll('tr')).map(tr =>
    Array.from(tr.children).map(cell =>
      Array.from(cell.childNodes)
        .map(n => inline(n, { ...ctx, inTable: true }))
        .join('')
        .replace(/\|/g, '\\|')
        .trim(),
    ),
  )
  if (!rows.length) return ''
  const cols = Math.max(...rows.map(r => r.length))
  const fit = (r: string[]) => Array.from({ length: cols }, (_, i) => r[i] ?? '')
  const [head, ...body] = rows.map(fit)
  // Merged cells / colspan are binned: GFM tables are a flat grid.
  return [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...body.map(r => `| ${r.join(' | ')} |`)].join(
    '\n',
  )
}

export function htmlToMarkdown(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  doc.querySelectorAll('script, style, meta, link, title, head').forEach(n => n.remove())
  return blocks(doc.body, { listDepth: 0, inPre: false, inTable: false })
    .join('\n\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export const pasteAsMarkdown = EditorView.domEventHandlers({
  paste(e, view) {
    const html = e.clipboardData?.getData('text/html')
    if (!html) return false
    const md = htmlToMarkdown(html)
    if (!md) return false
    e.preventDefault()
    view.dispatch(view.state.replaceSelection(md), { userEvent: 'input.paste', scrollIntoView: true })
    return true
  },
})
