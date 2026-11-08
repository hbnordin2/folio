import type { Editor } from '@folio-editor/core'
import { useCurrentEditor } from '@folio-editor/react'
import { type ReactNode, useState } from 'react'
import { Icon } from '../icons.tsx'
import { Button } from '../primitives/button.tsx'
import { Input } from '../primitives/input.tsx'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../primitives/menu.tsx'
import { Modal } from '../primitives/modal.tsx'
import { Tooltip } from '../primitives/tooltip.tsx'

const GRID = 10

/** Docs' table picker: hover a size, click to insert a table that many columns wide and rows tall. */
const TableGrid = ({ onPick }: { readonly onPick: (columns: number, rows: number) => void }): ReactNode => {
  const [size, setSize] = useState({ columns: 1, rows: 1 })
  return (
    <div className="folio-ui-table-grid" role="group" aria-label="Table size">
      <div className="folio-ui-table-grid-cells">
        {Array.from({ length: GRID * GRID }, (_, i) => {
          const columns = (i % GRID) + 1
          const rows = Math.floor(i / GRID) + 1
          const lit = columns <= size.columns && rows <= size.rows
          return (
            <button
              key={i}
              type="button"
              className="folio-ui-table-grid-cell"
              data-lit={lit ? '' : undefined}
              aria-label={`${String(columns)} × ${String(rows)} table`}
              onMouseEnter={() => {
                setSize({ columns, rows })
              }}
              onFocus={() => {
                setSize({ columns, rows })
              }}
              onClick={() => {
                onPick(columns, rows)
              }}
            />
          )
        })}
      </div>
      <div className="folio-ui-table-grid-size">{`${String(size.columns)} × ${String(size.rows)}`}</div>
    </div>
  )
}

/** Docs' image dialog: upload a file, when an upload function is given, or insert by URL. */
const ImageDialog = ({
  upload,
  onClose,
}: {
  readonly upload: ((file: File) => Promise<string>) | undefined
  readonly onClose: () => void
}): ReactNode => {
  const editor = useCurrentEditor()
  const [url, setUrl] = useState('')
  const insert = (src: string): void => {
    editor?.chain().focus().setImage({ src }).run()
    onClose()
  }
  return (
    <Modal label="Insert image" onClose={onClose}>
      {upload ? (
        <label className="folio-ui-upload">
          <Icon name="image" />
          <span>Upload from computer</span>
          <input
            type="file"
            accept="image/*"
            onChange={event => {
              const file = event.target.files?.[0]
              if (file) void upload(file).then(insert)
            }}
          />
        </label>
      ) : null}
      <form
        className="folio-ui-modal-row"
        onSubmit={event => {
          event.preventDefault()
          if (url.trim() !== '') insert(url.trim())
        }}
      >
        <Input
          aria-label="Image URL"
          placeholder="Paste an image URL…"
          value={url}
          onChange={event => {
            setUrl(event.target.value)
          }}
        />
        <Button type="submit" disabled={url.trim() === ''}>
          Insert
        </Button>
      </form>
    </Modal>
  )
}

/** The menu's items: image, the table grid, divider and math, for whichever extensions are installed. */
const InsertItems = ({
  editor,
  onImage,
  onTable,
}: {
  readonly editor: Editor
  readonly onImage: () => void
  readonly onTable: (columns: number, rows: number) => void
}): ReactNode => {
  const image = editor.getMeta('image')
  const divider = editor.getMeta('horizontalRule')
  const math = editor.getMeta('mathematics')
  return (
    <>
      {image ? <DropdownMenuItem label="Image…" icon={image.icon} onSelect={onImage} /> : null}
      {editor.getMeta('table') ? <TableGrid onPick={onTable} /> : null}
      {divider ? (
        <DropdownMenuItem
          label={divider.label}
          icon={divider.icon}
          onSelect={() => editor.chain().focus().setHorizontalRule().run()}
        />
      ) : null}
      {math ? (
        <DropdownMenuItem
          label={math.label}
          icon={math.icon}
          onSelect={() => editor.chain().focus().insertMarkdown('$$\n\n$$').run()}
        />
      ) : null}
    </>
  )
}

/** The insert menu: an image, a table by size, a divider and math. */
export const InsertMenu = ({ upload }: { readonly upload?: (file: File) => Promise<string> }): ReactNode => {
  const editor = useCurrentEditor()
  const [open, setOpen] = useState(false)
  const [imageOpen, setImageOpen] = useState(false)
  if (!editor) return null
  return (
    <>
      <DropdownMenu modal={false} open={open} onOpenChange={setOpen}>
        <Tooltip label="Insert">
          <DropdownMenuTrigger asChild>
            <Button aria-label="Insert" className="folio-ui-button-menu">
              <Icon name="plus" />
              <span className="folio-ui-button-text">Insert</span>
            </Button>
          </DropdownMenuTrigger>
        </Tooltip>
        <DropdownMenuContent label="Insert">
          <InsertItems
            editor={editor}
            onImage={() => {
              setImageOpen(true)
            }}
            onTable={(columns, rows) => {
              setOpen(false)
              editor
                .chain()
                .focus()
                .insertTable({ columns, rows: Math.max(1, rows - 1) })
                .run()
            }}
          />
        </DropdownMenuContent>
      </DropdownMenu>
      {imageOpen ? (
        <ImageDialog
          upload={upload}
          onClose={() => {
            setImageOpen(false)
          }}
        />
      ) : null}
    </>
  )
}
