import { Extension } from '../extension/extension.ts'

export interface CharacterCountStorage {
  /** Characters in the Markdown, or in the text a reader sees with `{ mode: 'text' }`. */
  characters: (options?: { mode?: 'markdown' | 'text' }) => number
  /** Words a reader sees. */
  words: () => number
}

const WORD = /[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu

/** Character and word counts at `editor.storage.characterCount`. */
export const CharacterCount: Extension<unknown, CharacterCountStorage> = Extension.create<
  unknown,
  CharacterCountStorage
>({
  name: 'characterCount',
  addStorage: () => ({ characters: () => 0, words: () => 0 }),
  onCreate({ editor }) {
    this.storage.characters = ({ mode = 'markdown' } = {}) =>
      mode === 'text' ? editor.getText().length : editor.state.doc.length
    this.storage.words = () => editor.getText().match(WORD)?.length ?? 0
  },
})
