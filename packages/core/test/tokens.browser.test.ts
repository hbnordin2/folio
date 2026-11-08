import { FOLIO_TOKENS } from '@folio-editor/core'
import { describe, expect, it } from 'vitest'
import tokens from '../src/style/tokens.css?raw'

const sorted = (names: Iterable<string>): string[] => [...names].toSorted((a, b) => a.localeCompare(b))

describe('FOLIO_TOKENS', () => {
  it('lists exactly the custom properties tokens.css defines', () => {
    const defined = new Set(Array.from(tokens.matchAll(/(--folio-[\w-]+)\s*:/g), m => m[1] ?? ''))
    expect(defined.size).toBeGreaterThan(0)
    expect(sorted(FOLIO_TOKENS)).toEqual(sorted(defined))
  })
})
