import { Editor, Mark, StarterKit } from '@folio-editor/core'
import { type FeatureSpec, useFeature } from '@folio-editor/react'
import { FeatureButton } from '@folio-editor/ui'
import type { ReactNode } from 'react'
import { describe, expect, it, onTestFinished } from 'vitest'
import { renderWith } from './render.tsx'

declare module '@folio-editor/core' {
  interface Commands<ReturnType> {
    superscript: { toggleSuperscript: () => ReturnType }
  }
}

const Superscript = Mark.create({
  name: 'superscript',
  syntax: { delimiter: '^' },
  shortcut: 'Mod-.',
  meta: { label: 'Superscript', icon: 'superscript' },
})

const superscript: FeatureSpec = {
  name: 'superscript',
  isActive: editor => editor.isActive('superscript'),
  canRun: editor => editor.can().toggleSuperscript(),
  run: editor => {
    editor.chain().focus().toggleSuperscript().run()
  },
}

const SuperscriptButton = (): ReactNode => <FeatureButton feature={useFeature(superscript)} />

describe('a feature defined outside Folio', () => {
  it('a mark defined outside Folio gets a working toolbar button', async () => {
    const editor = new Editor({ content: 'x2', extensions: [StarterKit, Superscript] })
    onTestFinished(() => {
      editor.destroy()
    })
    const screen = await renderWith(editor, <SuperscriptButton />)
    const button = screen.getByRole('button', { name: 'Superscript' })
    await expect.element(button).toHaveAttribute('aria-pressed', 'false')
    editor.view.dispatch({ selection: { anchor: 1, head: 2 } })
    await button.click()
    expect(editor.getMarkdown()).toBe('x^2^')
    await expect.element(button).toHaveAttribute('aria-pressed', 'true')
  })
})
