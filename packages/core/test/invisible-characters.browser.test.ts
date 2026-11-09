import '@folio-editor/core/style.css'
import { InvisibleCharacters, StarterKit } from '@folio-editor/core'
import { describe, expect, it } from 'vitest'
import { makeEditor } from './helpers.ts'

const open = (content: string) => makeEditor(content, { extensions: [StarterKit, InvisibleCharacters] })
const breaks = (): Element[] => [...document.querySelectorAll('.folio-invisible-break')]
const spaces = (): Element[] => [...document.querySelectorAll('.cm-highlightSpace')]

/** Where the last character of the first line sits across the page. */
const lastCharacterLeft = (): number => {
  const text = document.querySelector('.cm-line')?.firstChild
  const length = text?.textContent?.length ?? 0
  if (!text || length === 0) throw new Error('no text')
  const range = document.createRange()
  range.setStart(text, length - 1)
  range.setEnd(text, length)
  return range.getBoundingClientRect().left
}

describe('invisible characters', () => {
  it('invisible characters start hidden', () => {
    open('a b')
    expect(spaces()).toEqual([])
    expect(breaks()).toEqual([])
  })

  it('spaces and paragraph ends are marked when shown', () => {
    const editor = open('a b')
    editor.commands.showInvisibleCharacters()
    expect(spaces().length).toBeGreaterThan(0)
    expect(breaks()).toHaveLength(1)
    expect(editor.getMarkdown()).toBe('a b')
  })

  it('blank lines get no paragraph mark', () => {
    open('a\n\nb').commands.showInvisibleCharacters()
    expect(breaks()).toHaveLength(2)
  })

  it('showing them moves no text', () => {
    const editor = open('helloworld')
    const before = lastCharacterLeft()
    editor.commands.showInvisibleCharacters()
    expect(breaks()).toHaveLength(1)
    expect(Math.abs(lastCharacterLeft() - before)).toBeLessThan(0.5)
  })

  it('hiding them removes the marks', () => {
    const editor = open('a b')
    editor.commands.toggleInvisibleCharacters()
    expect(breaks()).toHaveLength(1)
    editor.commands.toggleInvisibleCharacters()
    expect(breaks()).toEqual([])
  })
})
