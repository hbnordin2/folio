/** `wikiLink` → `WikiLink`: the Lezer node name for an extension name. */
export const pascalCase = (name: string): string => name.charAt(0).toUpperCase() + name.slice(1)

/** `wikiLink` → `wiki-link`: the class name part for an extension name. */
export const kebabCase = (name: string): string => name.replaceAll(/[A-Z]/g, c => `-${c.toLowerCase()}`)

/** The pattern that matches `text` literally. */
export const escapeRegExp = (text: string): string => text.replaceAll(/[.*+?^${}()|[\]\\]/g, char => `\\${char}`)
