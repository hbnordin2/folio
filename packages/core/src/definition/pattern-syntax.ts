import { tags } from '@lezer/highlight'
import type { MarkdownConfig } from '@lezer/markdown'

/** Characters that start a regular expression construct rather than match themselves. */
const SPECIAL = new Set(['(', '[', '.', '\\', '^', '$', '|', '?', '*', '+', '{'])

/** The character every match of `pattern` starts with, when its source makes that certain. */
const firstCharacter = (pattern: RegExp): number | null => {
  const [head, next] = [pattern.source.charAt(0), pattern.source.charAt(1)]
  if (head === '\\' && /\W/.test(next)) return next.codePointAt(0) ?? null
  if (head === '' || SPECIAL.has(head) || pattern.flags.includes('i')) return null
  // A quantifier after the first character would make it optional.
  return ['?', '*', '{'].includes(next) ? null : (head.codePointAt(0) ?? null)
}

/**
 * An inline atom: whatever `pattern` matches, as one node named `name`. The pattern is tried at
 * each position, after a check of its first character when that is fixed.
 */
export const patternSyntax = (name: string, pattern: RegExp): MarkdownConfig => {
  const sticky = new RegExp(pattern.source, `${pattern.flags.replaceAll(/[gy]/g, '')}y`)
  const first = firstCharacter(pattern)
  return {
    defineNodes: [{ name, style: tags.special(tags.content) }],
    parseInline: [
      {
        name,
        parse(cx, next, pos) {
          if (first !== null && next !== first) return -1
          sticky.lastIndex = pos - cx.offset
          const length = sticky.exec(cx.text)?.[0].length ?? 0
          return length > 0 ? cx.addElement(cx.elt(name, pos, pos + length)) : -1
        },
        before: 'Link',
      },
    ],
  }
}
