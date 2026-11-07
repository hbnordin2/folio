import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import { languages } from '@codemirror/language-data'
import { Compartment, EditorState } from '@codemirror/state'
import { EditorView, drawSelection, keymap } from '@codemirror/view'
import { formattingKeymap } from './commands'
import { dialectExtensions } from './dialect'
import { livePreview } from './livePreview'
import { blockWidgets } from './blocks'
import { dragHandle } from './dragHandle'
import { bubbleMenu, linkPopover, slashMenu } from './menus'
import { htmlToMarkdown, pasteAsMarkdown } from './paste'
import { toolbar } from './toolbar'
import sample from './sample.md?raw'
import { codeHighlighting, folioBlocksTheme, folioTheme, sourceTheme } from './theme'
import './style.css'

const STORAGE_KEY = 'folio:doc'

function load(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? sample
  } catch {
    return sample
  }
}

const mode = new Compartment()
const liveMode = [livePreview, blockWidgets, bubbleMenu, linkPopover, dragHandle]
const sourceMode = [sourceTheme]

const view = new EditorView({
  parent: document.getElementById('editor')!,
  state: EditorState.create({
    doc: load(),
    extensions: [
      history(),
      drawSelection(),
      EditorView.lineWrapping,
      keymap.of([...formattingKeymap, ...defaultKeymap, ...historyKeymap, indentWithTab]),
      markdown({ base: markdownLanguage, codeLanguages: languages, extensions: dialectExtensions }),
      codeHighlighting,
      folioTheme,
      folioBlocksTheme,
      slashMenu,
      pasteAsMarkdown,
      toolbar(document.getElementById('editor-toolbar')!),
      mode.of(liveMode),
      EditorView.updateListener.of(u => {
        if (!u.docChanged) return
        const text = u.state.doc.toString()
        try {
          localStorage.setItem(STORAGE_KEY, text)
        } catch {
          /* storage unavailable: editing still works */
        }
        renderRaw(text)
      }),
    ],
  }),
})

// ---------- Toolbar ----------

const rawPanel = document.getElementById('raw') as HTMLPreElement
const rawToggle = document.getElementById('toggle-raw') as HTMLButtonElement

function renderRaw(text = view.state.doc.toString()) {
  if (!rawPanel.hidden) rawPanel.textContent = text
}

document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(btn => {
  btn.addEventListener('click', () => {
    const isLive = btn.dataset.mode === 'live'
    view.dispatch({ effects: mode.reconfigure(isLive ? liveMode : sourceMode) })
    document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('is-active', b === btn))
    view.focus()
  })
})

rawToggle.addEventListener('click', () => {
  rawPanel.hidden = !rawPanel.hidden
  rawToggle.classList.toggle('is-active', !rawPanel.hidden)
  document.body.classList.toggle('show-raw', !rawPanel.hidden)
  renderRaw()
})

document.getElementById('reset')!.addEventListener('click', () => {
  view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: sample } })
  view.focus()
})

;(window as any).folio = view
;(window as any).htmlToMarkdown = htmlToMarkdown
view.focus()
