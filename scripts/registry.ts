/**
 * Builds Folio's shadcn registry from packages/ui/registry.json, and checks it. Each item becomes
 * `packages/ui/dist/r/<name>.json` with its files' contents, which `npx shadcn add <url>/<name>.json`
 * installs. Run with `pnpm --filter @folio-editor/ui registry`.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export interface RegistryFile {
  readonly path: string
  readonly type: string
  readonly target: string
}

export interface RegistryItem {
  readonly name: string
  readonly type: string
  readonly title: string
  readonly description: string
  readonly dependencies?: readonly string[]
  readonly registryDependencies?: readonly string[]
  readonly files: readonly RegistryFile[]
}

export interface Registry {
  readonly name: string
  readonly homepage: string
  readonly items: readonly RegistryItem[]
}

const IMPORT = /(?:^|\n)\s*(?:import|export)\s[^'"]*?from\s+['"]([^'"]+)['"]|(?:^|\n)\s*import\s+['"]([^'"]+)['"]/g

/** The module specifiers a source file imports. */
export const importsOf = (source: string): string[] =>
  Array.from(source.matchAll(IMPORT), m => m[1] ?? m[2] ?? '').filter(spec => spec !== '')

/** `@scope/name/sub` → `@scope/name`; `name/sub` → `name`. */
const packageOf = (spec: string): string => {
  const parts = spec.split('/')
  return spec.startsWith('@') ? parts.slice(0, 2).join('/') : (parts[0] ?? spec)
}

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null

const isString = (value: unknown): value is string => typeof value === 'string'

const isStringList = (value: unknown): value is readonly string[] =>
  Array.isArray(value) && value.every(entry => isString(entry))

const isOptionalStringList = (value: unknown): boolean => value === undefined || isStringList(value)

const isFile = (value: unknown): value is RegistryFile =>
  isRecord(value) && isString(value['path']) && isString(value['type']) && isString(value['target'])

const isItem = (value: unknown): value is RegistryItem => {
  if (!isRecord(value)) return false
  const files = value['files']
  return (
    isString(value['name']) &&
    isString(value['type']) &&
    isString(value['title']) &&
    isString(value['description']) &&
    isOptionalStringList(value['dependencies']) &&
    isOptionalStringList(value['registryDependencies']) &&
    Array.isArray(files) &&
    files.every(file => isFile(file))
  )
}

const isRegistry = (value: unknown): value is Registry => {
  if (!isRecord(value)) return false
  const items = value['items']
  return (
    isString(value['name']) && isString(value['homepage']) && Array.isArray(items) && items.every(item => isItem(item))
  )
}

export const readRegistry = (root: string): Registry => {
  const file = path.join(root, 'registry.json')
  const parsed: unknown = JSON.parse(readFileSync(file, 'utf8'))
  if (!isRegistry(parsed)) {
    throw new Error(`${file} is not a registry: it needs a name, a homepage, and items with files.`)
  }
  return parsed
}

/** Imports every React project has, so no item lists them. */
const PROVIDED = new Set(['react', 'react/jsx-runtime'])

/** What an item installs together with its registry dependencies. */
interface Installed {
  readonly files: ReadonlySet<string>
  readonly packages: ReadonlySet<string>
}

/** The file at `relativePath` inside `root`, or `undefined` when it is missing or lies outside `root`. */
const readSource = (root: string, relativePath: string): string | undefined => {
  const resolved = path.resolve(root, relativePath)
  const inside = path.relative(root, resolved)
  if (inside.startsWith('..') || path.isAbsolute(inside)) return undefined
  try {
    return readFileSync(resolved, 'utf8')
  } catch {
    return undefined
  }
}

/** The problems with one of `item`'s files: it must exist, and what it imports must be installed. */
const checkFile = (root: string, item: RegistryItem, file: RegistryFile, installed: Installed): string[] => {
  const source = readSource(root, file.path)
  if (source === undefined) return [`${item.name}: ${file.path} does not exist`]
  if (!/\.(?:ts|tsx)$/.test(file.path)) return []
  return importsOf(source).flatMap(spec => {
    if (spec.startsWith('.')) {
      const target = path.normalize(path.join(path.dirname(file.path), spec))
      return installed.files.has(target)
        ? []
        : [`${item.name}: ${file.path} imports ${spec}, which no installed item provides`]
    }
    if (PROVIDED.has(spec) || installed.packages.has(packageOf(spec))) return []
    return [`${item.name}: ${file.path} imports ${packageOf(spec)}, which is not a listed dependency`]
  })
}

/**
 * Every problem with the registry, as messages; empty when it can be installed as written. Each
 * item's files must exist, each relative import must be a file the item or its registry
 * dependencies install, and each package import must be a declared dependency.
 */
export const checkRegistry = (root: string, registry: Registry = readRegistry(root)): string[] => {
  const problems: string[] = []
  const byName = new Map(registry.items.map(item => [item.name, item]))
  const closure = (item: RegistryItem): RegistryItem[] => [
    item,
    ...(item.registryDependencies ?? []).flatMap(name => {
      const dep = byName.get(name)
      if (!dep) problems.push(`${item.name}: registry dependency "${name}" is not an item`)
      return dep ? closure(dep) : []
    }),
  ]
  for (const item of registry.items) {
    const reachable = closure(item)
    const installed: Installed = {
      files: new Set(reachable.flatMap(i => i.files.map(f => path.normalize(f.path)))),
      packages: new Set(reachable.flatMap(i => i.dependencies ?? [])),
    }
    for (const file of item.files) problems.push(...checkFile(root, item, file, installed))
  }
  return problems
}

/** Write one registry item file per item, with each file's content inlined. */
export const buildRegistry = (root: string, out: string = path.join(root, 'dist', 'r')): string[] => {
  const registry = readRegistry(root)
  const problems = checkRegistry(root, registry)
  if (problems.length > 0) throw new Error(`The registry cannot be built:\n${problems.join('\n')}`)
  mkdirSync(out, { recursive: true })
  return registry.items.map(item => {
    const written = path.join(out, `${item.name}.json`)
    const files = item.files.map(f => ({ ...f, content: readFileSync(path.join(root, f.path), 'utf8') }))
    writeFileSync(
      written,
      `${JSON.stringify({ $schema: 'https://ui.shadcn.com/schema/registry-item.json', ...item, files }, null, 2)}\n`,
    )
    return path.relative(root, written)
  })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'packages', 'ui')
  for (const written of buildRegistry(root)) process.stdout.write(`${written}\n`)
}
