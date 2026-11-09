/** One `name: value` line of a frontmatter block. */
export interface Property {
  readonly name: string
  readonly value: string
  /** Written as `[a, b]`, so a change keeps that form. */
  readonly list: boolean
  readonly from: number
  readonly to: number
}

export interface FrontmatterBlock {
  /** The block's text, from its opening line to its closing line. */
  readonly source: string
  readonly to: number
  /** Where the closing line starts. */
  readonly closeFrom: number
  readonly properties: readonly Property[]
  /** Whether every line is one the panel can read and rewrite. */
  readonly simple: boolean
}

const OPENING = /^---[ \t]*$/
const CLOSING = /^(?:---|\.\.\.)[ \t]*$/
const NAME = /^[\p{L}\p{N}_][\p{L}\p{N}_ .-]*$/u
/** Plain text cannot start with these: YAML reads them as something else. */
const INDICATOR = /^[-?:,[\]{}#&*!|>'"%@`]/
const UNSAFE_INSIDE = /: | #|:$/

/** The text of a double-quoted value, or `null` if it is not a whole one. */
const unquoted = (raw: string): string | null => {
  if (raw.length < 2 || !raw.endsWith('"')) return null
  const inner = raw.slice(1, -1)
  if (/(?<!\\)(?:\\\\)*"/.test(inner)) return null
  return inner.replaceAll(/\\(["\\])/g, '$1')
}

/** What a line's value means, or `null` for a form the panel cannot rewrite. */
const readValue = (raw: string): { readonly value: string; readonly list: boolean } | null => {
  const inner = raw.slice(1, -1)
  if (raw.startsWith('"')) {
    const value = unquoted(raw)
    return value === null ? null : { value, list: false }
  }
  if (raw.startsWith("'")) {
    if (raw.length < 2 || !raw.endsWith("'") || /(?<!')'(?!')/.test(inner)) return null
    return { value: inner.replaceAll("''", "'"), list: false }
  }
  if (raw.startsWith('[')) {
    if (!raw.endsWith(']') || /[[\]{}"']/.test(inner)) return null
    const items = raw
      .slice(1, -1)
      .split(',')
      .map(item => item.trim())
    return { value: items.join(', '), list: true }
  }
  return INDICATOR.test(raw) || UNSAFE_INSIDE.test(raw) ? null : { value: raw, list: false }
}

/** The property a line holds, or `null` for a line the panel cannot read. */
const readLine = (text: string, from: number): Property | null => {
  const colon = text.indexOf(':')
  const name = text.slice(0, Math.max(colon, 0))
  const rest = text.slice(colon + 1)
  if (!NAME.test(name) || (rest !== '' && !/^[ \t]/.test(rest))) return null
  const read = readValue(rest.trim())
  return read && { name, ...read, from, to: from + text.length }
}

/** The frontmatter that opens `text`, or `null` when its first line opens none or nothing closes it. */
export const parseFrontmatter = (text: string): FrontmatterBlock | null => {
  const lines = text.split('\n')
  if (!OPENING.test(lines[0] ?? '')) return null
  const properties: Property[] = []
  let simple = true
  let from = (lines[0] ?? '').length + 1
  for (const line of lines.slice(1)) {
    if (CLOSING.test(line)) {
      const to = from + line.length
      return { source: text.slice(0, to), to, closeFrom: from, properties, simple }
    }
    const property = line.trim() === '' ? null : readLine(line, from)
    if (property) properties.push(property)
    else if (line.trim() !== '') simple = false
    from += line.length + 1
  }
  return null
}

const needsQuotes = (value: string): boolean =>
  INDICATOR.test(value) || UNSAFE_INSIDE.test(value) || value !== value.trim()

/** `value` as a line would hold it. */
const formatted = (value: string, list: boolean): string => {
  const flat = value.replaceAll(/\s*\n\s*/g, ' ')
  if (list)
    return `[${flat
      .split(',')
      .map(item => item.trim())
      .join(', ')}]`
  return needsQuotes(flat) ? `"${flat.replaceAll(/["\\]/g, char => `\\${char}`)}"` : flat
}

/** The change that sets `name` to `value`: its own line, or a new line before the closing one. `null` for a name a line cannot hold. */
export const settingProperty = (
  block: FrontmatterBlock,
  name: string,
  value: string,
): { readonly from: number; readonly to?: number; readonly insert: string } | null => {
  if (!NAME.test(name)) return null
  const existing = block.properties.find(p => p.name === name)
  if (existing) return { from: existing.from, to: existing.to, insert: `${name}: ${formatted(value, existing.list)}` }
  return { from: block.closeFrom, insert: `${name}: ${formatted(value, false)}\n` }
}
