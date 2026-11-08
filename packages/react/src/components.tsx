import {
  BubbleMenu as BubbleMenuExtension,
  type Editor,
  type Extension,
  FloatingMenu as FloatingMenuExtension,
  type MenuOptions,
} from '@folio-editor/core'
import { type HTMLAttributes, type ReactNode, useEffect, useRef, useState } from 'react'
import { NodeViewPortals } from './node-view.tsx'

export interface EditorContentProps extends HTMLAttributes<HTMLDivElement> {
  readonly editor: Editor | null
}

/**
 * Where the editor renders. Moving it to another `EditorContent` moves the editor. It also renders
 * the editor's React node views, so they share this tree's context.
 */
export const EditorContent = ({ editor, ...props }: EditorContentProps): ReactNode => {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (editor && ref.current) editor.mount(ref.current)
  }, [editor])
  return (
    <>
      <div ref={ref} {...props} />
      {editor && <NodeViewPortals editor={editor} />}
    </>
  )
}

export interface MenuProps extends HTMLAttributes<HTMLDivElement> {
  readonly editor: Editor | null
  readonly shouldShow?: MenuOptions['shouldShow']
  readonly placement?: MenuOptions['placement']
  readonly offset?: number
  readonly children?: ReactNode
}

interface MenuSettings {
  readonly shouldShow: MenuOptions['shouldShow'] | undefined
  readonly placement: MenuOptions['placement'] | undefined
  readonly offset: number | undefined
}

/** Attach a menu extension to a running editor for as long as the component is mounted. */
const useMenu = (
  editor: Editor | null,
  element: HTMLElement | null,
  base: Extension<MenuOptions>,
  { shouldShow, placement, offset }: MenuSettings,
): void => {
  useEffect(() => {
    if (!editor || !element) return
    const configured = base.configure({
      element,
      ...(shouldShow && { shouldShow }),
      ...(placement !== undefined && { placement }),
      ...(offset !== undefined && { offset }),
    })
    return editor.registerExtension(configured)
  }, [editor, element, base, shouldShow, placement, offset])
}

/** A menu over the selection. Children are your buttons. */
export const BubbleMenu = ({ editor, shouldShow, placement, offset, children, ...props }: MenuProps): ReactNode => {
  const [element, setElement] = useState<HTMLDivElement | null>(null)
  useMenu(editor, element, BubbleMenuExtension, { shouldShow, placement, offset })
  return (
    <div ref={setElement} {...props}>
      {children}
    </div>
  )
}

/** A menu beside the empty line that holds the cursor. */
export const FloatingMenu = ({ editor, shouldShow, placement, offset, children, ...props }: MenuProps): ReactNode => {
  const [element, setElement] = useState<HTMLDivElement | null>(null)
  useMenu(editor, element, FloatingMenuExtension, { shouldShow, placement, offset })
  return (
    <div ref={setElement} {...props}>
      {children}
    </div>
  )
}
