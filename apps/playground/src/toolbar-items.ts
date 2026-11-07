import type { Editor, HeadingLevel } from '@folio-editor/core'

export interface Button {
  readonly kind: 'button'
  readonly label: string
  readonly title: string
  readonly className?: string
  readonly run: (editor: Editor) => boolean
  readonly active?: (editor: Editor) => boolean
  readonly enabled?: (editor: Editor) => boolean
}
export interface Menu {
  readonly kind: 'menu'
  readonly title: string
  readonly current: (editor: Editor) => string
  readonly options: readonly {
    label: string
    hint: string
    run: (editor: Editor) => boolean
    active: (editor: Editor) => boolean
  }[]
}
interface Separator {
  readonly kind: 'separator'
}
export type Item = Button | Menu | Separator

const headings: readonly { label: string; hint: string; level: HeadingLevel | null }[] = [
  { label: 'Text', hint: '', level: null },
  { label: 'Heading 1', hint: '#', level: 1 },
  { label: 'Heading 2', hint: '##', level: 2 },
  { label: 'Heading 3', hint: '###', level: 3 },
  { label: 'Heading 4', hint: '####', level: 4 },
]

const lists = [
  {
    label: 'Bullet list',
    hint: '-',
    icon: '•',
    name: 'bulletList',
    run: (e: Editor) => e.chain().focus().toggleBulletList().run(),
  },
  {
    label: 'Numbered list',
    hint: '1.',
    icon: '1.',
    name: 'orderedList',
    run: (e: Editor) => e.chain().focus().toggleOrderedList().run(),
  },
  {
    label: 'Task list',
    hint: '- [ ]',
    icon: '☐',
    name: 'taskList',
    run: (e: Editor) => e.chain().focus().toggleTaskList().run(),
  },
] as const

export const ITEMS: readonly Item[] = [
  {
    kind: 'button',
    label: '↶',
    title: 'Undo (⌘Z)',
    run: e => e.chain().focus().undo().run(),
    enabled: e => e.can().undo(),
  },
  {
    kind: 'button',
    label: '↷',
    title: 'Redo (⌘⇧Z)',
    run: e => e.chain().focus().redo().run(),
    enabled: e => e.can().redo(),
  },
  { kind: 'separator' },
  {
    kind: 'menu',
    title: 'Text style',
    current: e => {
      const h = headings.find(x => x.level !== null && e.isActive('heading', { level: x.level }))
      return h?.level === undefined || h.level === null ? 'Text' : `H${String(h.level)}`
    },
    options: headings.map(h => ({
      label: h.label,
      hint: h.hint,
      run: (e: Editor) =>
        h.level === null
          ? e.chain().focus().setParagraph().run()
          : e.chain().focus().toggleHeading({ level: h.level }).run(),
      active: (e: Editor) => (h.level === null ? e.isActive('paragraph') : e.isActive('heading', { level: h.level })),
    })),
  },
  {
    kind: 'menu',
    title: 'List',
    current: e => lists.find(l => e.isActive(l.name))?.icon ?? '•',
    options: lists.map(l => ({ label: l.label, hint: l.hint, run: l.run, active: (e: Editor) => e.isActive(l.name) })),
  },
  {
    kind: 'button',
    label: '❝',
    title: 'Quote (⌘⇧B)',
    run: e => e.chain().focus().toggleBlockquote().run(),
    active: e => e.isActive('blockquote'),
  },
  {
    kind: 'button',
    label: 'ⓘ',
    title: 'Callout',
    run: e => e.chain().focus().setCallout({ type: 'note', title: 'Note' }).run(),
    active: e => e.isActive('callout'),
  },
  {
    kind: 'button',
    label: '{ }',
    title: 'Code block (⌘⌥C)',
    run: e => e.chain().focus().setCodeBlock().run(),
    active: e => e.isActive('codeBlock'),
  },
  { kind: 'separator' },
  {
    kind: 'button',
    label: 'B',
    title: 'Bold (⌘B)',
    className: 'is-bold',
    run: e => e.chain().focus().toggleBold().run(),
    active: e => e.isActive('bold'),
  },
  {
    kind: 'button',
    label: 'I',
    title: 'Italic (⌘I)',
    className: 'is-italic',
    run: e => e.chain().focus().toggleItalic().run(),
    active: e => e.isActive('italic'),
  },
  {
    kind: 'button',
    label: 'S',
    title: 'Strikethrough (⌘⇧X)',
    className: 'is-strike',
    run: e => e.chain().focus().toggleStrike().run(),
    active: e => e.isActive('strike'),
  },
  {
    kind: 'button',
    label: '</>',
    title: 'Code (⌘E)',
    className: 'is-mono',
    run: e => e.chain().focus().toggleCode().run(),
    active: e => e.isActive('code'),
  },
  {
    kind: 'button',
    label: 'H',
    title: 'Highlight (⌘⇧H)',
    className: 'is-highlight',
    run: e => e.chain().focus().toggleHighlight().run(),
    active: e => e.isActive('highlight'),
  },
  {
    kind: 'button',
    label: '🔗',
    title: 'Link (⌘K)',
    run: e => e.chain().focus().setLink({ href: 'https://' }).run(),
    active: e => e.isActive('link'),
  },
  { kind: 'separator' },
  { kind: 'button', label: '▦', title: 'Table', run: e => e.chain().focus().insertTable().run() },
  { kind: 'button', label: '∑', title: 'Math', run: e => e.chain().focus().insertBlockMath().run() },
  { kind: 'button', label: '—', title: 'Divider', run: e => e.chain().focus().setHorizontalRule().run() },
]
