import { type Align, columnAlign, type Editor, type EditorEvents, type TableCell } from '@folio-editor/core'
import { useCurrentEditor } from '@folio-editor/react'
import { type ReactNode, useEffect, useState } from 'react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuTrigger,
} from '../primitives/menu.tsx'

interface CellProps {
  readonly editor: Editor
  readonly cell: TableCell
}

const ALIGNMENTS: readonly { readonly align: NonNullable<Align>; readonly label: string; readonly icon: string }[] = [
  { align: 'left', label: 'Align left', icon: 'align-left' },
  { align: 'center', label: 'Align centre', icon: 'align-center' },
  { align: 'right', label: 'Align right', icon: 'align-right' },
]

/** Left, centre and right for the cell's column, with the current one checked. */
const AlignItems = ({ editor, cell }: CellProps): ReactNode => {
  const current = columnAlign(editor.state, cell) ?? 'left'
  return ALIGNMENTS.map(({ align, label, icon }) => (
    <DropdownMenuItem
      key={align}
      label={label}
      icon={icon}
      active={current === align}
      onSelect={() => editor.commands.setColumnAlign(cell, align)}
    />
  ))
}

const InsertRowItems = ({ editor, cell }: CellProps): ReactNode => (
  <>
    <DropdownMenuItem label="Insert row above" icon="arrow-up" onSelect={() => editor.commands.addRowBefore(cell)} />
    <DropdownMenuItem label="Insert row below" icon="arrow-down" onSelect={() => editor.commands.addRowAfter(cell)} />
  </>
)

const InsertColumnItems = ({ editor, cell }: CellProps): ReactNode => (
  <>
    <DropdownMenuItem
      label="Insert column left"
      icon="arrow-left"
      onSelect={() => editor.commands.addColumnBefore(cell)}
    />
    <DropdownMenuItem
      label="Insert column right"
      icon="arrow-right"
      onSelect={() => editor.commands.addColumnAfter(cell)}
    />
  </>
)

const MoveRowItems = ({ editor, cell }: CellProps): ReactNode => (
  <>
    <DropdownMenuItem
      label="Move up"
      icon="arrow-up"
      disabled={!editor.can().moveRow(cell, -1)}
      onSelect={() => editor.commands.moveRow(cell, -1)}
    />
    <DropdownMenuItem
      label="Move down"
      icon="arrow-down"
      disabled={!editor.can().moveRow(cell, 1)}
      onSelect={() => editor.commands.moveRow(cell, 1)}
    />
    <DropdownMenuItem
      label="Duplicate"
      icon="copy"
      disabled={!editor.can().duplicateRow(cell)}
      onSelect={() => editor.commands.duplicateRow(cell)}
    />
    <DropdownMenuItem label="Clear contents" icon="eraser" onSelect={() => editor.commands.clearRow(cell)} />
  </>
)

const MoveColumnItems = ({ editor, cell }: CellProps): ReactNode => (
  <>
    <DropdownMenuItem
      label="Move left"
      icon="arrow-left"
      disabled={!editor.can().moveColumn(cell, -1)}
      onSelect={() => editor.commands.moveColumn(cell, -1)}
    />
    <DropdownMenuItem
      label="Move right"
      icon="arrow-right"
      disabled={!editor.can().moveColumn(cell, 1)}
      onSelect={() => editor.commands.moveColumn(cell, 1)}
    />
    <DropdownMenuItem label="Duplicate" icon="copy" onSelect={() => editor.commands.duplicateColumn(cell)} />
    <DropdownMenuItem label="Clear contents" icon="eraser" onSelect={() => editor.commands.clearColumn(cell)} />
  </>
)

const DeleteRowItem = ({ editor, cell }: CellProps): ReactNode => (
  <DropdownMenuItem
    label="Delete row"
    icon="trash"
    disabled={cell.row < 0}
    onSelect={() => editor.commands.deleteRow(cell)}
  />
)

const DeleteColumnItem = ({ editor, cell }: CellProps): ReactNode => (
  <DropdownMenuItem label="Delete column" icon="trash" onSelect={() => editor.commands.deleteColumn(cell)} />
)

const DeleteTableItem = ({ editor, cell }: CellProps): ReactNode => (
  <DropdownMenuItem label="Delete table" icon="trash" onSelect={() => editor.commands.deleteTable(cell)} />
)

/** The table section of the right-click menu, as in Docs, with alignment in a submenu to keep it short. */
export const TableItems = (props: CellProps): ReactNode => (
  <>
    <DropdownMenuSeparator />
    <InsertRowItems {...props} />
    <InsertColumnItems {...props} />
    <DropdownMenuSub label="Align column" icon="align-left">
      <AlignItems {...props} />
    </DropdownMenuSub>
    <DeleteRowItem {...props} />
    <DeleteColumnItem {...props} />
    <DeleteTableItem {...props} />
  </>
)

const ColumnMenu = (props: CellProps): ReactNode => (
  <>
    <InsertColumnItems {...props} />
    <DropdownMenuSeparator />
    <MoveColumnItems {...props} />
    <DropdownMenuSeparator />
    <AlignItems {...props} />
    <DropdownMenuSeparator />
    <DeleteColumnItem {...props} />
    <DeleteTableItem {...props} />
  </>
)

const RowMenu = (props: CellProps): ReactNode => (
  <>
    <InsertRowItems {...props} />
    <DropdownMenuSeparator />
    <MoveRowItems {...props} />
    <DropdownMenuSeparator />
    <DeleteRowItem {...props} />
    <DeleteTableItem {...props} />
  </>
)

/** The menu a table's row or column handle opens, drawn where the core's `tableMenu` event says. */
export const TableMenu = (): ReactNode => {
  const editor = useCurrentEditor()
  const [menu, setMenu] = useState<EditorEvents['tableMenu'] | null>(null)
  useEffect(() => editor?.on('tableMenu', setMenu), [editor])
  if (!editor || !menu) return null
  const label = menu.axis === 'row' ? 'Row options' : 'Column options'
  return (
    <DropdownMenu
      open
      onOpenChange={open => {
        if (!open) setMenu(null)
      }}
    >
      <DropdownMenuTrigger asChild>
        <span className="folio-ui-context-anchor" style={{ left: menu.x, top: menu.y }} aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent label={label}>
        {menu.axis === 'row' ? (
          <RowMenu editor={editor} cell={menu.cell} />
        ) : (
          <ColumnMenu editor={editor} cell={menu.cell} />
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
