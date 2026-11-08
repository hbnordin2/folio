import type { Editor } from '@folio-editor/core'

/** The settings in Docs' Tools › Preferences that Folio has. */
export interface Preferences {
  /** Docs' "Use smart quotes": the `Autocorrect` extension's substitutions. */
  readonly smartQuotes: boolean
  /** Docs' "Automatically detect lists": document mode's block shortcuts, such as `- `. */
  readonly detectLists: boolean
}

export const DEFAULT_PREFERENCES: Preferences = { smartQuotes: true, detectLists: true }

/** Apply `preferences` to the running editor. */
export const applyPreferences = (editor: Editor, preferences: Preferences): void => {
  if (editor.extensionManager.extensions.some(ext => ext.name === 'autocorrect')) {
    editor.configureExtension('autocorrect', { modes: preferences.smartQuotes ? ['document'] : [] })
  }
  editor.setOptions({ documentMode: { markdownShortcuts: preferences.detectLists ? 'blocks' : 'none' } })
}
