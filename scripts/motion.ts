import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

const REDUCED = '@media (prefers-reduced-motion: reduce)'

const withoutComments = (css: string): string => css.replaceAll(/\/\*[\s\S]*?\*\//g, '')

/** The `transition` and `animation` declarations in `css` that hold a literal duration. */
export const literalDurationsIn = (css: string): readonly string[] =>
  Array.from(
    withoutComments(css).matchAll(/(?:transition|animation)[\w-]*:[^;}]*/g),
    ([declaration]) => declaration,
  ).filter(declaration => /(?<![\w-])[\d.]+m?s\b/.test(declaration))

/** Each literal duration in the style sheets of Folio's packages, under `packages`. */
export const literalDurations = (packages: string): readonly string[] =>
  ['core/src', 'math/src', 'ui/src'].flatMap(root =>
    readdirSync(path.join(packages, root), { recursive: true, encoding: 'utf8' })
      .filter(file => file.endsWith('.css'))
      .flatMap(file =>
        literalDurationsIn(readFileSync(path.join(packages, root, file), 'utf8')).map(
          found => `${root}/${file}: ${found}`,
        ),
      ),
  )

/** The duration tokens that `css`, a tokens file, does not set to `0s` under reduced motion. */
export const durationsStillMoving = (css: string): readonly string[] => {
  const [before = '', reduced = ''] = withoutComments(css).split(REDUCED, 2)
  return Array.from(before.matchAll(/(--folio-duration[\w-]*):/g), ([, name]) => String(name)).filter(
    name => !reduced.includes(`${name}: 0s`),
  )
}

/** The duration tokens of the core package that reduced motion leaves running. */
export const tokensStillMoving = (packages: string): readonly string[] =>
  durationsStillMoving(readFileSync(path.join(packages, 'core/src/style/tokens.css'), 'utf8'))
