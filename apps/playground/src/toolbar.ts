import type { CharacterCountStorage, Editor } from '@folio-editor/core'
import { type Button, ITEMS, type Menu } from './toolbar-items.ts'

/**
 * TipTap Simple Editor-style fixed toolbar, written against the public API: every button runs a
 * chain, and active and disabled states come from `isActive` and `can()`.
 */

const press = (el: HTMLElement, run: () => void): void => {
  el.addEventListener('mousedown', event => {
    event.preventDefault()
    run()
  })
}

/** Which dropdown is open; one at a time across the toolbar. */
class OpenMenu {
  #current: HTMLElement | null = null

  open(menu: HTMLElement): void {
    this.close()
    menu.classList.add('is-open')
    this.#current = menu
  }

  close(): void {
    this.#current?.classList.remove('is-open')
    this.#current = null
  }

  /** Close unless the click landed inside the open menu. */
  closeUnlessInside(target: EventTarget | null): void {
    if (!this.#current) return
    if (target instanceof Node && this.#current.contains(target)) return
    this.close()
  }
}

const renderSeparator = (container: HTMLElement): void => {
  const sep = document.createElement('div')
  sep.className = 'separator'
  container.append(sep)
}

const renderButton = (container: HTMLElement, editor: Editor, item: Button): (() => void) => {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = `tool ${item.className ?? ''}`
  button.textContent = item.label
  button.title = item.title
  button.setAttribute('aria-label', item.title)
  press(button, () => item.run(editor))
  container.append(button)
  return () => {
    const active = item.active?.(editor) ?? false
    button.classList.toggle('is-active', active)
    button.setAttribute('aria-pressed', String(active))
    button.disabled = !(item.enabled?.(editor) ?? true)
  }
}

const renderMenu = (container: HTMLElement, editor: Editor, item: Menu, open: OpenMenu): (() => void) => {
  const wrap = document.createElement('div')
  wrap.className = 'dropdown'
  const trigger = document.createElement('button')
  trigger.type = 'button'
  trigger.className = 'tool trigger'
  trigger.title = item.title
  trigger.setAttribute('aria-haspopup', 'menu')
  const list = document.createElement('div')
  list.className = 'dropdown-list'
  list.setAttribute('role', 'menu')
  const rows = item.options.map(option => {
    const row = document.createElement('button')
    row.type = 'button'
    row.className = 'dropdown-item'
    row.setAttribute('role', 'menuitem')
    const label = document.createElement('span')
    label.textContent = option.label
    const hint = document.createElement('kbd')
    hint.textContent = option.hint
    row.append(label, hint)
    press(row, () => {
      option.run(editor)
      open.close()
    })
    list.append(row)
    return { row, option }
  })
  press(trigger, () => {
    if (wrap.classList.contains('is-open')) open.close()
    else open.open(wrap)
  })
  wrap.append(trigger, list)
  container.append(wrap)
  return () => {
    trigger.textContent = item.current(editor)
    const caret = document.createElement('span')
    caret.className = 'caret'
    caret.textContent = '▾'
    trigger.append(caret)
    for (const { row, option } of rows) row.classList.toggle('is-active', option.active(editor))
  }
}

export const mountToolbar = (container: HTMLElement, editor: Editor, counts: () => CharacterCountStorage): void => {
  const refreshers: (() => void)[] = []
  const open = new OpenMenu()
  document.addEventListener('mousedown', event => {
    open.closeUnlessInside(event.target)
  })

  for (const item of ITEMS) {
    if (item.kind === 'separator') renderSeparator(container)
    else if (item.kind === 'button') refreshers.push(renderButton(container, editor, item))
    else refreshers.push(renderMenu(container, editor, item, open))
  }

  const spacer = document.createElement('div')
  spacer.className = 'spacer'
  const count = document.createElement('div')
  count.className = 'count'
  container.append(spacer, count)
  refreshers.push(() => {
    count.textContent = `${String(counts().words())} words · ${String(counts().characters())} characters`
  })

  const refresh = (): void => {
    for (const r of refreshers) r()
  }
  editor.on('transaction', refresh)
  editor.on('create', refresh)
  refresh()
}
