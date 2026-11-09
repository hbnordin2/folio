import { type EmojiItem, loadEmoji } from '@folio-editor/emoji'
import { useCurrentEditor } from '@folio-editor/react'
import { type ReactNode, useEffect, useState } from 'react'
import { Input } from '../primitives/input.tsx'
import { Modal } from '../primitives/modal.tsx'

const matches = (item: EmojiItem, words: readonly string[]): boolean =>
  words.every(word => item.shortcode.includes(word) || item.keywords.some(keyword => keyword.includes(word)))

/** The emoji under each group's name, in GitHub's order. */
const byGroup = (items: readonly EmojiItem[]): ReadonlyMap<string, readonly EmojiItem[]> => {
  const groups = new Map<string, EmojiItem[]>()
  for (const item of items) groups.set(item.group, [...(groups.get(item.group) ?? []), item])
  return groups
}

const Grid = ({
  items,
  pick,
}: {
  readonly items: readonly EmojiItem[]
  readonly pick: (emoji: string) => void
}): ReactNode => (
  <div className="folio-ui-emoji-grid">
    {items.map(item => (
      <button
        key={item.emoji}
        type="button"
        className="folio-ui-emoji-button"
        aria-label={item.shortcode}
        title={item.shortcode}
        onClick={() => {
          pick(item.emoji)
        }}
      >
        {item.emoji}
      </button>
    ))}
  </div>
)

/** Insert › Emoji: every emoji by group, narrowed by what is typed in its search field. */
export const EmojiPicker = (): ReactNode => {
  const editor = useCurrentEditor()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [items, setItems] = useState<readonly EmojiItem[]>([])
  useEffect(
    () =>
      editor?.on('dialog', ({ name }) => {
        if (name !== 'emoji') return
        setOpen(true)
        void loadEmoji().then(setItems)
      }),
    [editor],
  )
  if (!editor || !open) return null
  const close = (): void => {
    setOpen(false)
    setQuery('')
  }
  const pick = (emoji: string): void => {
    close()
    editor.chain().focus().insertEmoji(emoji).run()
  }
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const found = items.filter(item => matches(item, words))
  return (
    <Modal label="Insert emoji" onClose={close}>
      <Input
        aria-label="Search emoji"
        placeholder="Search emoji"
        value={query}
        onChange={event => {
          setQuery(event.target.value)
        }}
      />
      <div className="folio-ui-emoji-groups">
        {[...byGroup(found)].map(([group, members]) => (
          <section key={group} aria-label={group}>
            <div className="folio-ui-menu-heading">{group}</div>
            <Grid items={members} pick={pick} />
          </section>
        ))}
      </div>
    </Modal>
  )
}
