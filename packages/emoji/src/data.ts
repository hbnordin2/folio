/** One emoji and how it is found. */
export interface EmojiItem {
  /** The character itself, which is what goes in the Markdown. */
  readonly emoji: string
  /** GitHub's name for it, as in `:smile:`. */
  readonly shortcode: string
  /** Its other names and search words, lower-case. */
  readonly keywords: readonly string[]
  /** Its category, such as "Smileys & Emotion". */
  readonly group: string
}

/** How many matches a list shows. */
const DEFAULT_LIMIT = 8

const loaded: { items?: Promise<readonly EmojiItem[]>; shortcodes?: ReadonlyMap<string, string> } = {}

const load = async (): Promise<readonly EmojiItem[]> => {
  const { gemoji } = await import('gemoji')
  const items = gemoji.map(
    ({ emoji, names, tags, description, category }): EmojiItem => ({
      emoji,
      shortcode: names[0] ?? description,
      keywords: [...names.slice(1), ...tags, description].map(word => word.toLowerCase()),
      group: category,
    }),
  )
  loaded.shortcodes = new Map(gemoji.flatMap(({ emoji, names }) => names.map(name => [name, emoji] as const)))
  return items
}

/** Every emoji in GitHub's order. The data arrives the first time anything asks for it. */
export const loadEmoji = async (): Promise<readonly EmojiItem[]> => {
  loaded.items ??= load()
  return loaded.items
}

/** The character for an exact shortcode, once the data has arrived. */
export const emojiForShortcode = (shortcode: string): string | undefined => loaded.shortcodes?.get(shortcode)

const SHORTCODE_START = 0
const SHORTCODE_INSIDE = 1
const KEYWORD = 2

/** How well `item` matches: lower is better, and `null` is no match. */
const rank = (item: EmojiItem, query: string): number | null => {
  if (item.shortcode.startsWith(query)) return SHORTCODE_START
  if (item.shortcode.includes(query)) return SHORTCODE_INSIDE
  return item.keywords.some(word => word.includes(query)) ? KEYWORD : null
}

/** Emoji matching `query` by shortcode or keyword, shortcodes that start with it first. */
export const searchEmoji = async (query: string, limit: number = DEFAULT_LIMIT): Promise<readonly EmojiItem[]> => {
  const items = await loadEmoji()
  const q = query.toLowerCase()
  return items
    .flatMap(item => {
      const score = rank(item, q)
      return score === null ? [] : [{ item, score }]
    })
    .toSorted((a, b) => a.score - b.score)
    .slice(0, limit)
    .map(({ item }) => item)
}
