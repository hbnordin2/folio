import { languages } from '@codemirror/language-data'
import {
  BubbleMenu,
  CharacterCount,
  type CharacterCountStorage,
  DragHandle,
  Editor,
  Placeholder,
  SlashCommand,
  StarterKit,
} from '@folio-editor/core'
import { Mathematics } from '@folio-editor/math'
import '@folio-editor/core/style.css'
import '@folio-editor/math/style.css'
import 'katex/dist/katex.min.css'
import { mountBubbleMenu, mountLinkMenu, slashRenderer } from './menus.ts'
import sample from './sample.md?raw'
import './style.css'
import { mountToolbar } from './toolbar.ts'

const STORAGE_KEY = 'folio:playground'

const load = (): string => {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? sample
  } catch {
    return sample
  }
}

const byId = <T extends HTMLElement>(id: string, type: abstract new () => T): T => {
  const el = document.querySelector(`#${CSS.escape(id)}`)
  if (el === null) throw new Error(`The playground page has no #${id}.`)
  if (!(el instanceof type)) throw new TypeError(`#${id} is not a ${type.name}.`)
  return el
}

const isCharacterCountStorage = (value: unknown): value is CharacterCountStorage =>
  typeof value === 'object' && value !== null && 'words' in value && 'characters' in value

const bubble = byId('bubble-menu', HTMLElement)
const linkMenu = byId('link-menu', HTMLElement)
const raw = byId('raw', HTMLPreElement)

// A second bubble menu, made with `extend`, that shows while the cursor is in a link.
const LinkMenu = BubbleMenu.extend({ name: 'linkMenu' })

const editor = new Editor({
  element: byId('editor', HTMLElement),
  content: load(),
  autofocus: 'start',
  attributes: { 'aria-label': 'Document', spellcheck: 'true' },
  extensions: [
    StarterKit.configure({ codeBlock: { languages } }),
    Mathematics,
    Placeholder.configure({
      placeholder: ({ empty }) => (empty ? 'Start writing, or type / for commands…' : 'Type / for commands…'),
    }),
    CharacterCount,
    DragHandle,
    SlashCommand.configure({ render: slashRenderer(byId('slash-menu', HTMLElement)) }),
    BubbleMenu.configure({ element: bubble }),
    LinkMenu.configure({
      element: linkMenu,
      placement: 'bottom-start',
      shouldShow: ({ editor: e, from, to }) => from === to && e.isActive('link') && e.isFocused,
    }),
  ],
  onUpdate: ({ editor: e }) => {
    const markdown = e.getMarkdown()
    try {
      localStorage.setItem(STORAGE_KEY, markdown)
    } catch {
      // Storage can be unavailable (private windows); editing still works.
    }
    if (raw.hidden === false) raw.textContent = markdown
  },
})

const counts = (): CharacterCountStorage => {
  const storage = editor.storage['characterCount']
  if (!isCharacterCountStorage(storage)) throw new Error('The playground editor has no CharacterCount extension.')
  return storage
}
mountToolbar(byId('toolbar', HTMLElement), editor, counts)
mountBubbleMenu(bubble, editor)
mountLinkMenu(linkMenu, editor)

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-mode]')) {
  button.addEventListener('click', () => {
    editor.setMode(button.dataset['mode'] === 'source' ? 'source' : 'live')
    for (const b of document.querySelectorAll('[data-mode]')) b.classList.toggle('is-active', b === button)
    editor.focusNow()
  })
}

const rawToggle = byId('toggle-raw', HTMLElement)
rawToggle.addEventListener('click', () => {
  raw.hidden = raw.hidden === false
  rawToggle.classList.toggle('is-active', !raw.hidden)
  document.body.classList.toggle('show-raw', !raw.hidden)
  raw.textContent = editor.getMarkdown()
})

byId('reset', HTMLElement).addEventListener('click', () => {
  editor.commands.setMarkdown(sample)
  editor.focusNow('start')
})

// For poking at the editor from the console.
Object.assign(globalThis, { editor })
