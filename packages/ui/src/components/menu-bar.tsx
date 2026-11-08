import { type ReactNode, useState } from 'react'
import { Menubar, MenubarMenu, MenubarSub } from '../primitives/menubar.tsx'
import { MenubarNodes } from './menu-render.tsx'
import type { TopMenu } from './menu-tree.ts'

/**
 * Docs' menu bar: File, Edit, View and the rest as text menus. `menus` builds the menus each time
 * one opens, so every item reflects the editor at that moment. On narrow screens the bar folds into
 * one "Menus" menu holding the same menus as submenus.
 */
export const EditorMenuBar = ({ menus }: { readonly menus: () => readonly TopMenu[] }): ReactNode => {
  const [open, setOpen] = useState('')
  const [folded, setFolded] = useState('')
  const built = menus()
  const close = (): void => {
    setOpen('')
    setFolded('')
  }
  return (
    <>
      <div className="folio-ui-menubar-wide">
        <Menubar label="Menu bar" value={open} onValueChange={setOpen}>
          {built.map(menu => (
            <MenubarMenu key={menu.label} label={menu.label}>
              <MenubarNodes items={menu.items} close={close} />
            </MenubarMenu>
          ))}
        </Menubar>
      </div>
      <div className="folio-ui-menubar-narrow">
        <Menubar label="Menu bar" value={folded} onValueChange={setFolded}>
          <MenubarMenu label="Menus">
            {built.map(menu => (
              <MenubarSub key={menu.label} label={menu.label}>
                <MenubarNodes items={menu.items} close={close} />
              </MenubarSub>
            ))}
          </MenubarMenu>
        </Menubar>
      </div>
    </>
  )
}
