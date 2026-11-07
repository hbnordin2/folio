import { parseTable, serializeTable, type TableModel } from '@folio-editor/core'
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

describe('parseTable', () => {
  it('reads cells, alignment and escaped pipes', () => {
    const model = parseTable('| a | b \\| c | d |\n| :-- | :-: | --: |\n| 1 | 2 | 3 |')
    expect(model).toEqual({
      header: ['a', 'b | c', 'd'],
      align: ['left', 'center', 'right'],
      rows: [['1', '2', '3']],
    })
  })

  it('pads short rows and drops cells past the header width', () => {
    const model = parseTable('| a | b |\n| - | - |\n| 1 |\n| 1 | 2 | 3 |')
    expect(model.rows).toEqual([
      ['1', ''],
      ['1', '2'],
    ])
  })

  it('reads a table without outer pipes', () => {
    expect(parseTable('a | b\n--- | ---\n1 | 2').rows).toEqual([['1', '2']])
  })
})

describe('serializeTable', () => {
  const model: TableModel = { header: ['Name', 'n'], align: [null, 'right'], rows: [['a|b', '10']] }

  it('aligned: pads every column to one width and keeps alignment markers', () => {
    expect(serializeTable(model, 'aligned')).toBe(
      ['| Name |   n |', '| ---- | --: |', String.raw`| a\|b |  10 |`].join('\n'),
    )
  })

  it('compact: one space either side, so an edit changes only its own row', () => {
    expect(serializeTable(model, 'compact')).toBe(
      ['| Name | n |', '| --- | --: |', String.raw`| a\|b | 10 |`].join('\n'),
    )
  })
})

const cell = fc.string({ maxLength: 8 }).map(s => s.replaceAll(/[\n\r]/g, ' ').trim())

const tables = fc.integer({ min: 1, max: 4 }).chain(columns =>
  fc.record({
    header: fc.array(cell, { minLength: columns, maxLength: columns }),
    align: fc.array(fc.constantFrom(null, 'left', 'center', 'right') as fc.Arbitrary<TableModel['align'][number]>, {
      minLength: columns,
      maxLength: columns,
    }),
    rows: fc.array(fc.array(cell, { minLength: columns, maxLength: columns }), { maxLength: 4 }),
  }),
)

describe('table round trip', () => {
  it('parse(serialize(model)) gives the model back, in both formats', () => {
    fc.assert(
      fc.property(tables, fc.constantFrom('aligned', 'compact'), (m, formatting) => {
        // A cell of only spaces trims to empty when read back, as in any GFM reader.
        const expected = { ...m, header: m.header.map(c => c.trim()), rows: m.rows.map(r => r.map(c => c.trim())) }
        expect(parseTable(serializeTable(m, formatting))).toEqual(expected)
      }),
    )
  })

  it('serialising is idempotent: a second pass changes nothing', () => {
    fc.assert(
      fc.property(tables, m => {
        const once = serializeTable(m)
        expect(serializeTable(parseTable(once))).toBe(once)
      }),
    )
  })
})
