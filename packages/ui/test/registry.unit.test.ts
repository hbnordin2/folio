import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { checkRegistry, importsOf, readRegistry } from '../../../scripts/registry.ts'

const root = fileURLToPath(new URL('..', import.meta.url))

describe('registry', () => {
  it('every registry item lists its files and their imports', () => {
    expect(checkRegistry(root)).toEqual([])
  })

  it('a missing dependency is reported, so the check can fail', () => {
    const registry = readRegistry(root)
    const broken = {
      ...registry,
      items: registry.items.map(item =>
        item.name === 'folio-primitives' ? { ...item, dependencies: ['@folio-editor/react'] } : item,
      ),
    }
    expect(checkRegistry(root, broken)).toContain(
      'folio-primitives: src/primitives/menu.tsx imports @radix-ui/react-dropdown-menu, which is not a listed dependency',
    )
  })

  it('reads static imports and re-exports', () => {
    expect(importsOf("import a from 'x'\nexport { b } from './y.ts'\nimport './z.css'")).toEqual([
      'x',
      './y.ts',
      './z.css',
    ])
  })
})
