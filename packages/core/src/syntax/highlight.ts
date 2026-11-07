import type { MarkdownConfig } from '@lezer/markdown'
import { delimiterSyntax } from '../definition/delimiter-syntax.ts'

/** The `==highlight==` syntax (Obsidian), with the same flanking rules as GFM's `~~`. */
export const highlightSyntax: MarkdownConfig = delimiterSyntax('Highlight', '==')
