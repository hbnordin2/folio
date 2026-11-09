import '@folio-editor/core/style.css'
import '@folio-editor/ui/style.css'
import '../src/templates/simple-editor/simple-editor.css'
import { Editor, type EditorOptions, StarterKit } from '@folio-editor/core'
import { EditorProvider } from '@folio-editor/react'
import { BlankPage, defaultStarters, SimpleEditor, type SimpleEditorProps } from '@folio-editor/ui'
import { beforeEach, describe, expect, it, onTestFinished } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'

const HINT = 'Type / to add a block'

const hint = () => page.getByText(HINT)
const starters = () => page.getByRole('group', { name: 'Start from a template' })
const starter = (title: string) => starters().getByRole('button', { name: title })

/** The template with `props`, and every Markdown string it has reported. */
const renderTemplate = async (props: SimpleEditorProps = {}) => {
  const changes: string[] = []
  await render(
    <SimpleEditor
      onChange={markdown => {
        changes.push(markdown)
      }}
      {...props}
    />,
  )
  return changes
}

const newEditor = (options: EditorOptions): Editor => {
  const editor = new Editor({ extensions: [StarterKit], ...options })
  onTestFinished(() => {
    editor.destroy()
  })
  return editor
}

const clickDocument = async (): Promise<void> => {
  await page.getByRole('textbox', { name: 'Document' }).click()
}

describe('the blank page', () => {
  beforeEach(async () => {
    await page.viewport(1280, 800)
  })

  it('a new document shows the title, hint and starters and writes nothing', async () => {
    const changes = await renderTemplate()
    await expect.element(page.getByText('Untitled')).toBeVisible()
    await expect.element(hint()).toBeVisible()
    for (const title of ['Meeting notes', 'Project brief', 'To-do list']) {
      await expect.element(starter(title)).toBeInViewport()
    }
    expect(changes).toStrictEqual([])
  })

  it('a document with anything in it is not blank', async () => {
    for (const content of ['a', ' ']) {
      const { unmount } = await render(<SimpleEditor content={content} />)
      await expect.element(page.getByRole('textbox', { name: 'Document' })).toBeVisible()
      await expect.element(hint()).not.toBeInTheDocument()
      await expect.element(starter('To-do list')).not.toBeInTheDocument()
      await unmount()
    }
  })

  it('typing ends the blank page and emptying brings it back', async () => {
    const changes = await renderTemplate()
    await clickDocument()
    await userEvent.keyboard('/')
    await expect.element(starter('To-do list')).not.toBeInTheDocument()
    expect(changes).toStrictEqual(['/'])
    await userEvent.keyboard('{Backspace}')
    await expect.element(starter('To-do list')).toBeVisible()
    expect(changes.at(-1)).toBe('')
  })

  it('no blank page in other modes or read-only', async () => {
    const { unmount } = await render(<SimpleEditor mode="live" />)
    await expect.element(page.getByRole('button', { name: 'Editor mode' })).toHaveTextContent('Live')
    await expect.element(hint()).not.toBeInTheDocument()
    await unmount()
    const editor = newEditor({ mode: 'document' })
    await render(
      <EditorProvider editor={editor}>
        <BlankPage />
      </EditorProvider>,
    )
    await expect.element(hint()).toBeVisible()
    editor.setEditable(false)
    await expect.element(hint()).not.toBeInTheDocument()
    await expect.element(starter('To-do list')).not.toBeInTheDocument()
  })

  it('choosing a starter writes its Markdown and puts the cursor on its title', async () => {
    const changes = await renderTemplate()
    await starter('To-do list').click()
    const markdown = defaultStarters.find(s => s.title === 'To-do list')?.markdown ?? ''
    await expect.element(starter('To-do list')).not.toBeInTheDocument()
    expect(changes).toStrictEqual([markdown])
    await userEvent.keyboard('x')
    await expect.poll(() => changes.at(-1)?.split('\n', 1)[0]).toBe('# To-do listx')
  })

  it('undo after a starter returns to the blank page', async () => {
    const changes = await renderTemplate()
    await starter('Meeting notes').click()
    await expect.element(starter('Meeting notes')).not.toBeInTheDocument()
    await userEvent.keyboard('{ControlOrMeta>}z{/ControlOrMeta}')
    await expect.element(starter('Meeting notes')).toBeVisible()
    expect(changes.at(-1)).toBe('')
  })

  it('every default starter is plain Markdown', () => {
    expect(defaultStarters.map(s => s.title)).toStrictEqual(['Meeting notes', 'Project brief', 'To-do list'])
    for (const { markdown } of defaultStarters) {
      const editor = newEditor({ mode: 'document', content: markdown })
      expect(editor.getMarkdown()).toBe(markdown)
      expect(editor.$nodes('heading', { level: 1 })).toHaveLength(1)
      expect(markdown.startsWith('# ')).toBe(true)
      expect(markdown).not.toMatch(/<| $/m)
    }
  })

  it('a host chooses the starters', async () => {
    const changes = await renderTemplate({ starters: [{ title: 'Essay', markdown: '# Essay' }] })
    await expect.element(starter('To-do list')).not.toBeInTheDocument()
    await starter('Essay').click()
    expect(changes).toStrictEqual(['# Essay'])
    await render(<SimpleEditor starters={[]} />)
    await expect.element(hint()).toBeVisible()
    await expect.element(starters()).not.toBeInTheDocument()
  })

  it('no title prompt where typing stays literal', async () => {
    await renderTemplate({ title: 'Notes' })
    await expect.element(page.getByText('Untitled')).toBeVisible()
    await page.getByRole('menuitem', { name: /^Tools/ }).click()
    await page.getByRole('menuitem', { name: /^Preferences/ }).click()
    await page.getByRole('checkbox', { name: 'Automatically detect lists' }).click()
    await page.getByRole('button', { name: 'OK' }).click()
    await expect.element(page.getByText('Untitled')).not.toBeInTheDocument()
    await expect.element(hint()).toBeVisible()
    await expect.element(starter('To-do list')).toBeVisible()
  })
})
