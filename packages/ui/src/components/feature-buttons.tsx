import {
  type BlockName,
  type Feature,
  type ListName,
  type MarkName,
  useBlock,
  useList,
  useMark,
  useUndoRedo,
} from '@folio-editor/react'
import type { ReactNode } from 'react'
import { Icon } from '../icons.tsx'
import { Button } from '../primitives/button.tsx'

/** A toolbar button for one feature. It hides itself when no installed extension provides it. */
export const FeatureButton = ({ feature }: { readonly feature: Feature }): ReactNode => {
  if (!feature.isAvailable) return null
  return (
    <Button
      tooltip={feature.label}
      shortcut={feature.shortcut}
      active={feature.isActive}
      disabled={!feature.canRun}
      onClick={feature.run}
    >
      <Icon name={feature.icon} />
    </Button>
  )
}

/** Bold, italic, strike, code or highlight. */
export const MarkButton = ({ name }: { readonly name: MarkName }): ReactNode => {
  return <FeatureButton feature={useMark(name)} />
}

/** Quote, code block or callout. */
export const BlockButton = ({ name }: { readonly name: BlockName }): ReactNode => {
  return <FeatureButton feature={useBlock(name)} />
}

/** Bullet, numbered or task list. */
export const ListButton = ({ name }: { readonly name: ListName }): ReactNode => {
  return <FeatureButton feature={useList(name)} />
}

/** Undo and redo, disabled when there is nothing to undo or redo. */
export const UndoRedoButtons = (): ReactNode => {
  const { undo, redo } = useUndoRedo()
  return (
    <>
      <FeatureButton feature={undo} />
      <FeatureButton feature={redo} />
    </>
  )
}
