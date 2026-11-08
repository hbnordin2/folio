import type { Editor } from '@folio-editor/core'
import type { ReactNode } from 'react'
import { Button } from '../primitives/button.tsx'
import { Modal } from '../primitives/modal.tsx'
import { applyPreferences, type Preferences } from './preferences-state.ts'

const Check = ({
  label,
  checked,
  onChange,
}: {
  readonly label: string
  readonly checked: boolean
  readonly onChange: (checked: boolean) => void
}): ReactNode => (
  <label className="folio-ui-check">
    <input
      type="checkbox"
      checked={checked}
      onChange={event => {
        onChange(event.target.checked)
      }}
    />
    <span>{label}</span>
  </label>
)

/** Docs' Tools › Preferences, with the two settings Markdown has a use for. */
export const PreferencesDialog = ({
  editor,
  preferences,
  onChange,
  onClose,
}: {
  readonly editor: Editor
  readonly preferences: Preferences
  readonly onChange: (preferences: Preferences) => void
  readonly onClose: () => void
}): ReactNode => {
  const set = (next: Preferences): void => {
    applyPreferences(editor, next)
    onChange(next)
  }
  const hasAutocorrect = editor.extensionManager.extensions.some(ext => ext.name === 'autocorrect')
  return (
    <Modal label="Preferences" onClose={onClose}>
      {hasAutocorrect ? (
        <Check
          label="Use smart quotes and dashes"
          checked={preferences.smartQuotes}
          onChange={smartQuotes => {
            set({ ...preferences, smartQuotes })
          }}
        />
      ) : null}
      <Check
        label="Automatically detect lists"
        checked={preferences.detectLists}
        onChange={detectLists => {
          set({ ...preferences, detectLists })
        }}
      />
      <div className="folio-ui-modal-row">
        <Button onClick={onClose}>OK</Button>
      </div>
    </Modal>
  )
}
