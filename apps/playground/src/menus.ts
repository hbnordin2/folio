import {
  type ChainedCommands,
  type Editor,
  linkAt,
  type SlashItem,
  type SuggestionProps,
  type SuggestionRenderer,
} from '@folio-editor/core'

interface BubbleTool {
  readonly label: string
  readonly name: string
  readonly className: string
  /** Adds the tool's command to a chain that already holds focus. */
  readonly command: (chain: ChainedCommands) => ChainedCommands
}

const BUBBLE_TOOLS: readonly BubbleTool[] = [
  { label: 'B', name: 'bold', className: 'is-bold', command: chain => chain.toggleBold() },
  { label: 'I', name: 'italic', className: 'is-italic', command: chain => chain.toggleItalic() },
  { label: 'S', name: 'strike', className: 'is-strike', command: chain => chain.toggleStrike() },
  { label: '</>', name: 'code', className: 'is-mono', command: chain => chain.toggleCode() },
  { label: 'H', name: 'highlight', className: 'is-highlight', command: chain => chain.toggleHighlight() },
  { label: '🔗', name: 'link', className: '', command: chain => chain.setLink({ href: 'https://' }) },
]

/** The bubble menu's buttons. Folio decides when it shows and where; this decides what is in it. */
export const mountBubbleMenu = (element: HTMLElement, editor: Editor): void => {
  const buttons = BUBBLE_TOOLS.map(spec => {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = `tool ${spec.className}`
    button.textContent = spec.label
    button.setAttribute('aria-label', spec.name)
    button.addEventListener('mousedown', event => {
      event.preventDefault()
      spec.command(editor.chain().focus()).run()
    })
    element.append(button)
    return { button, spec }
  })
  editor.on('transaction', () => {
    for (const { button, spec } of buttons) button.classList.toggle('is-active', editor.isActive(spec.name))
  })
}

/** The link menu: edit the URL at the cursor, open it, or unlink. */
export const mountLinkMenu = (element: HTMLElement, editor: Editor): void => {
  const input = element.querySelector('input')
  if (!input) throw new Error('The link menu has no input.')
  const current = (): ReturnType<typeof linkAt> => linkAt(editor.state, editor.state.selection.main.head)
  editor.on('transaction', () => {
    const link = current()
    if (link && document.activeElement !== input) input.value = link.href
  })
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.preventDefault()
      editor.chain().focus().setLink({ href: input.value.trim() }).run()
    } else if (event.key === 'Escape') {
      event.preventDefault()
      editor.focusNow()
    }
  })
  for (const button of element.querySelectorAll<HTMLButtonElement>('button')) {
    button.addEventListener('mousedown', event => {
      event.preventDefault()
      const link = current()
      if (!link) return
      if (button.dataset['action'] === 'open') window.open(link.href, '_blank', 'noopener,noreferrer')
      else editor.chain().focus().unsetLink().run()
    })
  }
}

/** Space between the line with the cursor and the slash menu. */
const MENU_GAP = 6
/** How close the slash menu may come to the right edge of the window. */
const VIEWPORT_MARGIN = 8

const renderItems = (element: HTMLElement, props: SuggestionProps<SlashItem>, selected: number): void => {
  element.replaceChildren()
  if (props.items.length === 0) {
    const empty = document.createElement('div')
    empty.className = 'slash-empty'
    empty.textContent = 'No matching blocks'
    element.append(empty)
  }
  let group = ''
  for (const [index, item] of props.items.entries()) {
    const itemGroup = item.group ?? ''
    if (itemGroup !== '' && itemGroup !== group) {
      group = itemGroup
      const heading = document.createElement('div')
      heading.className = 'slash-group'
      heading.textContent = group
      element.append(heading)
    }
    const row = document.createElement('button')
    row.type = 'button'
    row.className = `slash-item${index === selected ? ' is-selected' : ''}`
    row.setAttribute('role', 'option')
    row.setAttribute('aria-selected', String(index === selected))
    row.textContent = item.title
    row.addEventListener('mousedown', event => {
      event.preventDefault()
      props.command(item)
    })
    element.append(row)
  }
}

/** Below the cursor when it fits, otherwise above it. */
const position = (element: HTMLElement, rect: DOMRect): void => {
  const below = rect.bottom + MENU_GAP
  const fitsBelow = below + element.offsetHeight < window.innerHeight
  const left = Math.min(rect.left, window.innerWidth - element.offsetWidth - VIEWPORT_MARGIN)
  const top = fitsBelow ? below : rect.top - element.offsetHeight - MENU_GAP
  element.style.setProperty('visibility', 'visible')
  element.style.setProperty('left', `${String(left)}px`)
  element.style.setProperty('top', `${String(top)}px`)
}

/** A TipTap-style slash menu popup: grouped items, arrow keys, Enter, and filtering as you type. */
export const slashRenderer =
  (element: HTMLElement): (() => SuggestionRenderer<SlashItem>) =>
  () => {
    let props: SuggestionProps<SlashItem> | null = null
    let selected = 0

    const render = (): void => {
      if (!props) return
      renderItems(element, props, selected)
      const rect = props.clientRect()
      if (rect) position(element, rect)
    }

    return {
      onStart(next) {
        props = next
        selected = 0
        render()
      },
      onUpdate(next) {
        props = next
        selected = Math.min(selected, Math.max(0, next.items.length - 1))
        render()
      },
      onKeyDown({ event }) {
        if (!props || props.items.length === 0) return false
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          const step = event.key === 'ArrowDown' ? 1 : -1
          selected = (selected + step + props.items.length) % props.items.length
          render()
          return true
        }
        if (event.key === 'Enter' || event.key === 'Tab') {
          const item = props.items[selected]
          if (item) props.command(item)
          return true
        }
        return false
      },
      onExit() {
        props = null
        element.style.setProperty('visibility', 'hidden')
        element.replaceChildren()
      },
    }
  }
