import { describe, expect, it } from 'vitest'
import { parseFrontmatter } from '../src/extensions/frontmatter/frontmatter-lines.ts'

const block = (...lines: readonly string[]) => parseFrontmatter(['---', ...lines, '---'].join('\n'))

describe('reading properties', () => {
  it('a plain, a quoted and a list value are read', () => {
    const read = block('a: 1', 'b: "x: y"', 'c: [p, q]')
    expect(read?.simple).toBe(true)
    expect(read?.properties.map(({ name, value }) => [name, value])).toEqual([
      ['a', '1'],
      ['b', 'x: y'],
      ['c', 'p, q'],
    ])
  })

  it('a nested map makes the block non-simple', () => {
    expect(block('a:', '  b: 1')?.simple).toBe(false)
  })

  it('a comment makes the block non-simple', () => {
    expect(block('# note', 'a: 1')?.simple).toBe(false)
  })
})
