import { type NodeViewProps, parseFrontmatter } from '@folio-editor/core'
import { type KeyboardEvent, type ReactNode, useState } from 'react'
import { Icon } from '../icons.tsx'
import { Input } from '../primitives/input.tsx'

const blurOnEnter = (event: KeyboardEvent<HTMLInputElement>): void => {
  if (event.key !== 'Enter') return
  event.preventDefault()
  event.currentTarget.blur()
}

const stop = (event: { stopPropagation: () => void }): void => {
  event.stopPropagation()
}

/** A new property's name and value, added on Enter. */
const AddProperty = ({ add }: { readonly add: (name: string, value: string) => void }): ReactNode => {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [value, setValue] = useState('')
  if (!open) {
    return (
      <button
        type="button"
        className="folio-ui-property-add"
        onClick={() => {
          setOpen(true)
        }}
      >
        <Icon name="plus" />
        Add property
      </button>
    )
  }
  const onKey = (event: KeyboardEvent<HTMLInputElement>): void => {
    stop(event)
    if (event.key !== 'Enter' || name.trim() === '') return
    event.preventDefault()
    add(name.trim(), value)
    setOpen(false)
    setName('')
    setValue('')
  }
  return (
    <div className="folio-ui-property">
      <Input
        aria-label="New property name"
        placeholder="Name"
        value={name}
        onKeyDown={onKey}
        onChange={event => {
          setName(event.target.value)
        }}
      />
      <Input
        aria-label="New property value"
        placeholder="Value"
        value={value}
        onKeyDown={onKey}
        onChange={event => {
          setValue(event.target.value)
        }}
      />
    </div>
  )
}

/** Frontmatter as a panel of names and values. Each edit rewrites only its own line. */
export const PropertiesView = ({ editor, fields, select }: NodeViewProps): ReactNode => {
  const source = typeof fields['source'] === 'string' ? fields['source'] : ''
  const block = parseFrontmatter(source)
  if (block?.simple !== true) {
    return (
      <>
        <pre className="folio-ui-properties-source">{source}</pre>
        <button type="button" className="folio-ui-property-add" onClick={select}>
          Edit Markdown
        </button>
      </>
    )
  }
  return (
    <>
      {block.properties.map(({ name, value }) => (
        <div key={name} className="folio-ui-property">
          <span className="folio-ui-property-name">{name}</span>
          <Input
            key={value}
            aria-label={`Value of ${name}`}
            defaultValue={value}
            onKeyDown={event => {
              stop(event)
              blurOnEnter(event)
            }}
            onBlur={event => {
              if (event.target.value !== value) editor.commands.setProperty(name, event.target.value)
            }}
          />
          <button
            type="button"
            className="folio-ui-view-button"
            aria-label={`Remove ${name}`}
            onClick={() => editor.commands.removeProperty(name)}
          >
            ×
          </button>
        </div>
      ))}
      <AddProperty add={(name, value) => editor.commands.setProperty(name, value)} />
    </>
  )
}
