import { languages } from '@codemirror/language-data'
import { Mathematics } from '@folio-editor/math'
import { SimpleEditor } from '@folio-editor/ui'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@folio-editor/core/style.css'
import '@folio-editor/math/style.css'
import '@folio-editor/ui/style.css'
import '@folio-editor/ui/simple-editor.css'
import 'katex/dist/katex.min.css'
import sample from './sample.md?raw'
import './page.css'

const PEOPLE = ['Ada Lovelace', 'Grace Hopper', 'Alan Turing', 'Katherine Johnson']

const findPeople = (query: string): readonly string[] =>
  PEOPLE.filter(person => person.toLowerCase().includes(query.toLowerCase()))

const STORAGE_KEY = 'folio:playground'

const load = (): string => {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? sample
  } catch {
    return sample
  }
}

/** The playground keeps images in the page: an object URL lasts until the tab closes, and nothing is sent anywhere. */
const uploadLocally = async (file: File): Promise<string> => URL.createObjectURL(file)

const save = (markdown: string): void => {
  try {
    localStorage.setItem(STORAGE_KEY, markdown)
  } catch {
    // Storage can be unavailable (private windows); editing still works.
  }
}

const root = document.querySelector('#root')
if (!root) throw new Error('The playground page has no #root.')

createRoot(root).render(
  <StrictMode>
    <SimpleEditor
      mentions={findPeople}
      title="Folio playground"
      content={load()}
      onChange={save}
      extensions={[Mathematics]}
      codeLanguages={languages}
      upload={uploadLocally}
    />
  </StrictMode>,
)
