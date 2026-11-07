import { Extension } from '../../extension/extension.ts'
import { isInside } from '../../helpers/syntax.ts'
import { insertBlock } from '../../helpers/text-commands.ts'
import { emptyTable, serializeTable, type TableFormatting } from './table-model.ts'
import { TableWidget } from './table-widget.ts'

export interface TableOptions {
  /** How an edit writes the table back. See `TableFormatting`. */
  readonly formatting: TableFormatting
}

declare module '@folio-editor/core' {
  interface Commands<ReturnType> {
    table: { insertTable: (attributes?: { rows?: number; columns?: number }) => ReturnType }
  }
}

/** GFM tables, edited as a grid. Source mode shows the pipes. */
export const Table: Extension<TableOptions> = Extension.create<TableOptions>({
  name: 'table',
  addMeta: () => ({ table: { label: 'Table', icon: 'table', group: 'Insert' } }),
  addOptions: () => ({ formatting: 'aligned' }),
  addPreview() {
    const { formatting } = this.options
    return {
      Table: {
        block: true,
        handle: ctx => {
          ctx.skipChildren()
          ctx.replace(ctx.from, ctx.to, new TableWidget(ctx.text, formatting), { block: true })
        },
      },
    }
  },
  addIsActive: () => ({ table: ({ editor }) => isInside(editor.state, 'Table') }),
  addCommands() {
    const { formatting } = this.options
    return {
      insertTable:
        ({ rows = 2, columns = 2 } = {}) =>
        props =>
          insertBlock(props, serializeTable(emptyTable(rows, columns), formatting), 2),
    }
  },
})
