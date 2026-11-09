import type { Editor, EditorMode } from '@folio-editor/core'
import { copyToClipboard, pasteFromClipboard } from './clipboard.ts'
import { formatMenu, insertMenu } from './docs-format-menus.tsx'
import { downloadDocument, printDocument } from './document-files.ts'
import { featureItem, type MenuNode, separator, submenu, type TopMenu, tidy } from './menu-tree.ts'
import { MODE_LABELS, setTheme, type ThemeSetting } from './theme.ts'

/** What the menus show and change outside the editor: the template's own state. */
export interface ChromeState {
  /** Whether the outline shows, and how to change it; `null` when the template has no outline. */
  readonly outline: { readonly shown: boolean; readonly set: (shown: boolean) => void } | null
  readonly theme: ThemeSetting
  /** Starts renaming the document, when the host can rename it. */
  readonly rename: (() => void) | null
  /** The base name for downloads, such as the document's title. */
  readonly fileName: string
  /** Tells the reader something, such as that the browser blocked the clipboard. */
  readonly notify: (message: string) => void
}

const item = (
  label: string,
  run: () => void,
  extra: Partial<Omit<MenuNode & { kind: 'item' }, 'kind'>> = {},
): MenuNode => ({
  kind: 'item',
  label,
  run,
  ...extra,
})

const fileMenu = (editor: Editor, chrome: ChromeState): TopMenu => ({
  label: 'File',
  items: tidy([
    {
      kind: 'sub',
      label: 'Download',
      icon: 'download',
      items: [
        item('Markdown (.md)', () => {
          downloadDocument(editor, 'markdown', chrome.fileName)
        }),
        item('Web page (.html)', () => {
          downloadDocument(editor, 'html', chrome.fileName)
        }),
        item('Plain text (.txt)', () => {
          downloadDocument(editor, 'text', chrome.fileName)
        }),
      ],
    },
    ...(chrome.rename ? [item('Rename', chrome.rename, { icon: 'pencil' })] : []),
    separator,
    item(
      'Print',
      () => {
        printDocument(editor)
      },
      { icon: 'printer', shortcut: 'Mod-p' },
    ),
  ]),
})

/** Runs a clipboard action, pointing the reader to the shortcut when the browser blocks the menu's access. */
const guarded = (chrome: ChromeState, action: () => Promise<void>): (() => void) => {
  const run = async (): Promise<void> => {
    try {
      await action()
    } catch {
      chrome.notify('Your browser blocks the clipboard from this menu. Use the keyboard shortcut shown beside it.')
    }
  }
  return () => {
    void run()
  }
}

const editMenu = (editor: Editor, chrome: ChromeState): TopMenu => {
  const empty = editor.state.selection.main.empty
  return {
    label: 'Edit',
    items: tidy([
      ...featureItem(editor, 'undo', () => editor.commands.undo()),
      ...featureItem(editor, 'redo', () => editor.commands.redo()),
      separator,
      item(
        'Cut',
        guarded(chrome, async () => {
          await copyToClipboard(editor)
          editor.commands.deleteSelection()
        }),
        { icon: 'scissors', shortcut: 'Mod-x', disabled: empty },
      ),
      item(
        'Copy',
        guarded(chrome, async () => copyToClipboard(editor)),
        {
          icon: 'copy',
          shortcut: 'Mod-c',
          disabled: empty,
        },
      ),
      item(
        'Paste',
        guarded(chrome, async () => pasteFromClipboard(editor, false)),
        {
          icon: 'clipboard',
          shortcut: 'Mod-v',
        },
      ),
      item(
        'Paste without formatting',
        guarded(chrome, async () => pasteFromClipboard(editor, true)),
        {
          icon: 'clipboard-type',
          shortcut: 'Mod-Shift-v',
        },
      ),
      separator,
      item('Select all', () => editor.chain().focus().selectAll().run(), { shortcut: 'Mod-a' }),
      item('Delete', () => editor.commands.deleteSelection(), { icon: 'trash', disabled: empty }),
      separator,
      ...featureItem(editor, 'replace', () => editor.commands.openDialog('replace')),
    ]),
  }
}

const MODES: readonly EditorMode[] = ['document', 'live', 'source']

const THEMES: readonly [ThemeSetting, string][] = [
  ['light', 'Light'],
  ['dark', 'Dark'],
  ['system', 'System'],
]

const viewMenu = (editor: Editor, chrome: ChromeState): TopMenu => ({
  label: 'View',
  items: tidy([
    ...submenu(
      'Mode',
      MODES.map(mode =>
        item(
          MODE_LABELS[mode],
          () => {
            editor.setMode(mode)
          },
          { checked: editor.mode === mode },
        ),
      ),
      'pencil',
    ),
    separator,
    ...(chrome.outline
      ? [item('Show outline', () => chrome.outline?.set(!chrome.outline.shown), { checked: chrome.outline.shown })]
      : []),
    ...(editor.getMeta('invisibleCharacters')
      ? [
          item('Show invisible characters', () => editor.commands.toggleInvisibleCharacters(), {
            checked: editor.isActive('invisibleCharacters'),
          }),
        ]
      : []),
    item('Show Markdown for this block', () => editor.commands.revealBlock(), {
      shortcut: 'Mod-Alt-/',
      disabled: editor.mode !== 'document',
    }),
    separator,
    ...submenu(
      'Theme',
      THEMES.map(([theme, label]) =>
        item(
          label,
          () => {
            setTheme(theme)
          },
          { checked: chrome.theme === theme },
        ),
      ),
      'sun',
    ),
  ]),
})

const toolsMenu = (editor: Editor): TopMenu => ({
  label: 'Tools',
  items: tidy([
    ...featureItem(editor, 'wordCount', () => editor.commands.openDialog('wordCount')),
    item('Preferences', () => editor.commands.openDialog('preferences'), { icon: 'settings' }),
  ]),
})

const helpMenu = (editor: Editor): TopMenu => ({
  label: 'Help',
  items: featureItem(editor, 'shortcuts', () => editor.commands.openDialog('shortcuts')),
})

/**
 * Docs' menu bar for `editor`: File, Edit, View, Insert, Format, Tools and Help, with only the items
 * whose features are installed. Empty menus are left out.
 */
export const docsMenus = (editor: Editor, chrome: ChromeState): TopMenu[] =>
  [
    fileMenu(editor, chrome),
    editMenu(editor, chrome),
    viewMenu(editor, chrome),
    insertMenu(editor),
    formatMenu(editor),
    toolsMenu(editor),
    helpMenu(editor),
  ].filter(menu => menu.items.length > 0)
