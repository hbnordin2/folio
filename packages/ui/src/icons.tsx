import {
  Bold,
  Check,
  ChevronDown,
  Code,
  CornerDownLeft,
  ExternalLink,
  Heading,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Heading5,
  Heading6,
  Highlighter,
  Image,
  Info,
  Italic,
  Link,
  List,
  ListOrdered,
  ListTodo,
  type LucideIcon,
  Minus,
  Moon,
  Pilcrow,
  Plus,
  Redo2,
  Sigma,
  SquareCode,
  Strikethrough,
  Sun,
  Table,
  TextQuote,
  Trash2,
  Undo2,
} from 'lucide-react'
import type { ReactNode } from 'react'

/**
 * Extensions name their icons in their metadata, as Lucide names in kebab case (`heading-2`).
 * This table turns a name into the component. Add an entry when an extension names a new icon.
 */
const ICONS: Readonly<Record<string, LucideIcon>> = {
  bold: Bold,
  check: Check,
  'chevron-down': ChevronDown,
  code: Code,
  'corner-down-left': CornerDownLeft,
  'external-link': ExternalLink,
  heading: Heading,
  'heading-1': Heading1,
  'heading-2': Heading2,
  'heading-3': Heading3,
  'heading-4': Heading4,
  'heading-5': Heading5,
  'heading-6': Heading6,
  highlighter: Highlighter,
  image: Image,
  info: Info,
  italic: Italic,
  link: Link,
  list: List,
  'list-ordered': ListOrdered,
  'list-todo': ListTodo,
  minus: Minus,
  moon: Moon,
  pilcrow: Pilcrow,
  plus: Plus,
  'redo-2': Redo2,
  sigma: Sigma,
  'square-code': SquareCode,
  strikethrough: Strikethrough,
  sun: Sun,
  table: Table,
  'text-quote': TextQuote,
  trash: Trash2,
  'undo-2': Undo2,
}

/** The icon called `name`, at 16px, inheriting the text colour. Draws nothing for an unknown name. */
export const Icon = ({
  name,
  className,
}: {
  readonly name: string | undefined
  readonly className?: string
}): ReactNode => {
  const Component = name === undefined ? undefined : ICONS[name]
  if (!Component) return null
  return <Component className={className ?? 'folio-ui-icon'} size={16} strokeWidth={2} aria-hidden />
}
