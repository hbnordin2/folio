const isApple = (): boolean => typeof navigator !== 'undefined' && /Mac|iP(?:hone|ad|od)/.test(navigator.userAgent)

const APPLE: Readonly<Record<string, string>> = { Mod: '⌘', Shift: '⇧', Alt: '⌥', Ctrl: '⌃', Enter: '↵' }
const OTHER: Readonly<Record<string, string>> = {
  Mod: 'Ctrl',
  Shift: 'Shift',
  Alt: 'Alt',
  Ctrl: 'Ctrl',
  Enter: 'Enter',
}

const ARROWS: Readonly<Record<string, string>> = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' }

/**
 * A CodeMirror key name such as `Mod-Shift-x` as the keys to show: `['⌘', '⇧', 'X']` on Apple
 * platforms, `['Ctrl', 'Shift', 'X']` elsewhere.
 */
export const shortcutKeys = (shortcut: string, apple: boolean = isApple()): string[] => {
  const names = apple ? APPLE : OTHER
  return shortcut.split('-').map(part => names[part] ?? ARROWS[part] ?? (part.length === 1 ? part.toUpperCase() : part))
}

/** A shortcut as one string: `⌘⇧X` on Apple platforms, `Ctrl+Shift+X` elsewhere. */
export const formatShortcut = (shortcut: string, apple: boolean = isApple()): string => {
  return shortcutKeys(shortcut, apple).join(apple ? '' : '+')
}
