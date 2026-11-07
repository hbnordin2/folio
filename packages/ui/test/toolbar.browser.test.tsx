import { HeadingMenu, MarkButton, Toolbar, ToolbarGroup, UndoRedoButtons } from '@folio-editor/ui'
import { describe, expect, it } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { makeEditor, renderWith } from './render.tsx'

const toolbar = (
  <Toolbar aria-label="Formatting">
    <ToolbarGroup>
      <MarkButton name="bold" />
      <MarkButton name="italic" />
      <MarkButton name="strike" />
    </ToolbarGroup>
    <HeadingMenu />
  </Toolbar>
)

// The visible tooltip; Radix also keeps a visually hidden copy for screen readers.
const shownTooltip = (): string => document.querySelector('.folio-ui-tooltip')?.textContent ?? ''

describe('toolbar', () => {
  it('arrow keys move focus along the toolbar', async () => {
    const editor = makeEditor('text')
    const screen = await renderWith(editor, toolbar)
    const bold = screen.getByRole('button', { name: 'Bold' })
    const italic = screen.getByRole('button', { name: 'Italic' })
    // One tab stop before focus arrives.
    expect([bold.element().tabIndex, italic.element().tabIndex]).toEqual([0, -1])
    bold.element().focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(document.activeElement).toBe(italic.element())
    expect([bold.element().tabIndex, italic.element().tabIndex]).toEqual([-1, 0])
    await userEvent.keyboard('{End}')
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Text style' }).element())
  })

  it('the bold button bolds the selection and shows it is pressed', async () => {
    const editor = makeEditor('word')
    const screen = await renderWith(editor, toolbar)
    editor.view.dispatch({ selection: { anchor: 0, head: 4 } })
    await screen.getByRole('button', { name: 'Bold' }).click()
    expect(editor.getMarkdown()).toBe('**word**')
    await expect.element(screen.getByRole('button', { name: 'Bold' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('the heading menu turns the line into a heading', async () => {
    const editor = makeEditor('Title')
    const screen = await renderWith(editor, toolbar)
    editor.view.dispatch({ selection: { anchor: 2 } })
    await screen.getByRole('button', { name: 'Text style' }).click()
    await page.getByRole('menuitem', { name: /Heading 2/ }).click()
    expect(editor.getMarkdown()).toBe('## Title')
  })

  it("a button's tooltip names it and shows its shortcut", async () => {
    const editor = makeEditor('text')
    const screen = await renderWith(editor, toolbar)
    await userEvent.hover(screen.getByRole('button', { name: 'Bold' }))
    await expect.poll(shownTooltip).toMatch(/^Bold(⌘B|CtrlB)$/)
  })

  it('undo is disabled until there is something to undo', async () => {
    const editor = makeEditor('a')
    const screen = await renderWith(editor, <UndoRedoButtons />)
    await expect.element(screen.getByRole('button', { name: 'Undo' })).toBeDisabled()
    editor.commands.insertMarkdown('b')
    await expect.element(screen.getByRole('button', { name: 'Undo' })).toBeEnabled()
  })
})
