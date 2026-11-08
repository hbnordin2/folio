import { type Editor, type HeadingLevel, linkAt } from '@folio-editor/core'
import { useCallback } from 'react'
import { useResolvedEditor } from './editor-context.ts'
import { useEditorState } from './use-editor.ts'

/** What every feature hook returns: state, an action, and how the feature presents itself. */
export interface FeatureState {
  /** Whether an installed extension provides this feature. Hide the control when it is false. */
  readonly isAvailable: boolean
  readonly isActive: boolean
  /** Whether running it now would change anything. Disable the control when it is false. */
  readonly canRun: boolean
  readonly label: string
  readonly icon: string | undefined
  readonly shortcut: string | undefined
}

export interface Feature extends FeatureState {
  readonly run: () => void
}

/** What `useFeature` needs to know about a feature: its name, and how to read and run it. */
export interface FeatureSpec {
  readonly name: string
  readonly isActive: (editor: Editor) => boolean
  readonly canRun: (editor: Editor) => boolean
  readonly run: (editor: Editor) => void
}

const shallowEqual = <T extends object>(a: T, b: T): boolean => {
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every(key => Object.is(Reflect.get(a, key), Reflect.get(b, key)))
}

const unavailable = (name: string): FeatureState => ({
  isAvailable: false,
  isActive: false,
  canRun: false,
  label: name,
  icon: undefined,
  shortcut: undefined,
})

const readFeature = (editor: Editor, spec: FeatureSpec): FeatureState => {
  const meta = editor.getMeta(spec.name)
  if (!meta) return unavailable(spec.name)
  return {
    isAvailable: true,
    isActive: spec.isActive(editor),
    canRun: editor.isEditable && spec.canRun(editor),
    label: meta.label,
    icon: meta.icon,
    shortcut: meta.shortcut,
  }
}

/**
 * One feature, as a toolbar control needs it. The component re-renders only when one of the
 * returned values changes, not on every transaction.
 */
export const useFeature = (spec: FeatureSpec, editor?: Editor | null): Feature => {
  const resolved = useResolvedEditor(editor)
  const state =
    useEditorState({
      editor: resolved,
      selector: ({ editor: e }) => readFeature(e, spec),
      equalityFn: shallowEqual,
    }) ?? unavailable(spec.name)
  const { run } = spec
  const action = useCallback(() => {
    if (resolved) run(resolved)
  }, [resolved, run])
  return { ...state, run: action }
}

export type MarkName = 'bold' | 'italic' | 'strike' | 'code' | 'highlight'

const MARKS: Readonly<Record<MarkName, FeatureSpec>> = {
  bold: {
    name: 'bold',
    isActive: e => e.isActive('bold'),
    canRun: e => e.can().toggleBold(),
    run: e => e.chain().focus().toggleBold().run(),
  },
  italic: {
    name: 'italic',
    isActive: e => e.isActive('italic'),
    canRun: e => e.can().toggleItalic(),
    run: e => e.chain().focus().toggleItalic().run(),
  },
  strike: {
    name: 'strike',
    isActive: e => e.isActive('strike'),
    canRun: e => e.can().toggleStrike(),
    run: e => e.chain().focus().toggleStrike().run(),
  },
  code: {
    name: 'code',
    isActive: e => e.isActive('code'),
    canRun: e => e.can().toggleCode(),
    run: e => e.chain().focus().toggleCode().run(),
  },
  highlight: {
    name: 'highlight',
    isActive: e => e.isActive('highlight'),
    canRun: e => e.can().toggleHighlight(),
    run: e => e.chain().focus().toggleHighlight().run(),
  },
}

/** A mark: bold, italic, strike, code or highlight. */
export const useMark = (name: MarkName, editor?: Editor | null): Feature => {
  return useFeature(MARKS[name], editor)
}

export type BlockName = 'blockquote' | 'codeBlock' | 'callout'

const BLOCKS: Readonly<Record<BlockName, FeatureSpec>> = {
  blockquote: {
    name: 'blockquote',
    isActive: e => e.isActive('blockquote'),
    canRun: e => e.can().toggleBlockquote(),
    run: e => e.chain().focus().toggleBlockquote().run(),
  },
  codeBlock: {
    name: 'codeBlock',
    isActive: e => e.isActive('codeBlock'),
    canRun: e => e.can().setCodeBlock(),
    run: e => e.chain().focus().setCodeBlock().run(),
  },
  callout: {
    name: 'callout',
    isActive: e => e.isActive('callout'),
    canRun: e => e.can().setCallout(),
    run: e => e.chain().focus().setCallout({ type: 'note', title: 'Note' }).run(),
  },
}

/** A block toggle: quote, code block or callout. */
export const useBlock = (name: BlockName, editor?: Editor | null): Feature => {
  return useFeature(BLOCKS[name], editor)
}

// Keyed by tag name so the six levels are named values rather than bare numbers.
const HEADING_LEVELS = { h1: 1, h2: 2, h3: 3, h4: 4, h5: 5, h6: 6 } as const satisfies Record<string, HeadingLevel>
const LEVELS: readonly HeadingLevel[] = Object.values(HEADING_LEVELS)

const headingSpec = (level: HeadingLevel | null): FeatureSpec =>
  level === null
    ? {
        name: 'paragraph',
        isActive: e => e.isActive('paragraph'),
        canRun: e => e.can().setParagraph(),
        run: e => e.chain().focus().setParagraph().run(),
      }
    : {
        name: `heading${String(level)}`,
        isActive: e => e.isActive('heading', { level }),
        canRun: e => e.can().toggleHeading({ level }),
        run: e => e.chain().focus().toggleHeading({ level }).run(),
      }

const HEADING_SPECS: readonly FeatureSpec[] = [headingSpec(null), ...LEVELS.map(level => headingSpec(level))]

/** One heading level, or `null` for plain text. */
export const useHeadingLevel = (level: HeadingLevel | null, editor?: Editor | null): Feature => {
  return useFeature(HEADING_SPECS[level ?? 0] ?? headingSpec(level), editor)
}

/** The heading level at the cursor: 1 to 6, or `null` for plain text. */
export const useCurrentHeading = (editor?: Editor | null): HeadingLevel | null => {
  const resolved = useResolvedEditor(editor)
  return (
    useEditorState({
      editor: resolved,
      selector: ({ editor: e }) => LEVELS.find(level => e.isActive('heading', { level })) ?? null,
    }) ?? null
  )
}

export type ListName = 'bulletList' | 'orderedList' | 'taskList'

const LISTS: Readonly<Record<ListName, FeatureSpec>> = {
  bulletList: {
    name: 'bulletList',
    isActive: e => e.isActive('bulletList'),
    canRun: e => e.can().toggleBulletList(),
    run: e => e.chain().focus().toggleBulletList().run(),
  },
  orderedList: {
    name: 'orderedList',
    isActive: e => e.isActive('orderedList'),
    canRun: e => e.can().toggleOrderedList(),
    run: e => e.chain().focus().toggleOrderedList().run(),
  },
  taskList: {
    name: 'taskList',
    isActive: e => e.isActive('taskList'),
    canRun: e => e.can().toggleTaskList(),
    run: e => e.chain().focus().toggleTaskList().run(),
  },
}

/** A list toggle: bullet, numbered or task list. */
export const useList = (name: ListName, editor?: Editor | null): Feature => {
  return useFeature(LISTS[name], editor)
}

/** Undo and redo, each available only when there is a step to take. */
export const useUndoRedo = (editor?: Editor | null): { readonly undo: Feature; readonly redo: Feature } => {
  const undo = useFeature(UNDO, editor)
  const redo = useFeature(REDO, editor)
  return { undo, redo }
}

const UNDO: FeatureSpec = {
  name: 'undo',
  isActive: () => false,
  canRun: e => e.can().undo(),
  run: e => e.chain().focus().undo().run(),
}
const REDO: FeatureSpec = {
  name: 'redo',
  isActive: () => false,
  canRun: e => e.can().redo(),
  run: e => e.chain().focus().redo().run(),
}

export interface LinkState {
  readonly isAvailable: boolean
  readonly isActive: boolean
  /** The URL of the link at the cursor, or `''`. */
  readonly href: string
  readonly label: string
  readonly shortcut: string | undefined
}

export interface LinkControls extends LinkState {
  /** Link the selection to `href`, or change the URL of the link at the cursor. */
  readonly setLink: (href: string) => void
  /** Replace the link at the cursor with its text. */
  readonly unsetLink: () => void
}

/** The link at the cursor, and the actions a link popover needs. */
export const useLink = (editor?: Editor | null): LinkControls => {
  const resolved = useResolvedEditor(editor)
  const state = useEditorState({
    editor: resolved,
    selector: ({ editor: e }): LinkState => {
      const meta = e.getMeta('link')
      const current = e.inlineEditor?.state ?? e.state
      const link = linkAt(current, current.selection.main.head)
      return {
        isAvailable: meta !== undefined,
        isActive: link !== null,
        href: link?.href ?? '',
        label: meta?.label ?? 'Link',
        shortcut: meta?.shortcut,
      }
    },
    equalityFn: shallowEqual,
  }) ?? { isAvailable: false, isActive: false, href: '', label: 'Link', shortcut: undefined }
  const setLink = useCallback(
    (href: string) => {
      resolved?.chain().focus().setLink({ href }).run()
    },
    [resolved],
  )
  const unsetLink = useCallback(() => {
    resolved?.chain().focus().unsetLink().run()
  }, [resolved])
  return { ...state, setLink, unsetLink }
}

export interface Counts {
  readonly words: number
  readonly characters: number
}

const WORD = /[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu

/** Words a reader sees and characters in the Markdown. Needs no extension. */
export const useCounts = (editor?: Editor | null): Counts => {
  const resolved = useResolvedEditor(editor)
  return (
    useEditorState({
      editor: resolved,
      selector: ({ editor: e }) => ({ words: e.getText().match(WORD)?.length ?? 0, characters: e.state.doc.length }),
      equalityFn: shallowEqual,
    }) ?? { words: 0, characters: 0 }
  )
}
