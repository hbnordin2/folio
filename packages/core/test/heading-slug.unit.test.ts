import { markdown } from '@codemirror/lang-markdown'
import { EditorState } from '@codemirror/state'
import { describe, expect, it } from 'vitest'
import { headingSlugs, slugify } from '../src/helpers/heading-slugs.ts'

const slugsOf = (doc: string): readonly string[] =>
  headingSlugs(EditorState.create({ doc, extensions: [markdown()] })).map(h => h.slug)

describe('heading slugs', () => {
  it('punctuation is dropped and case lowered', () => {
    expect(slugify('Hello, World!')).toBe('hello-world')
  })

  it('other scripts', () => {
    expect(slugify('Über uns')).toBe('über-uns')
  })

  it('repeated headings', () => {
    expect(slugsOf('# Notes\n\n## Notes\n\n# Notes')).toEqual(['notes', 'notes-1', 'notes-2'])
  })

  it('formatting in a heading', () => {
    expect(slugsOf('## **Bold** title')).toEqual(['bold-title'])
  })
})
