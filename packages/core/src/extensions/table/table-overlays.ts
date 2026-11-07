/**
 * Line the overlay controls up with the cells they act on. Runs when the pointer enters the table
 * and when it scrolls sideways, so the overlays follow the grid without taking space in it.
 */
export const placeOverlays = (dom: HTMLElement): void => {
  const box = dom.getBoundingClientRect()
  const headers = dom.querySelectorAll<HTMLElement>(':scope th.folio-table-cell')
  const columnControls = dom.querySelectorAll<HTMLElement>(':scope .folio-table-column-control')
  for (const [i, th] of headers.entries()) {
    const control = columnControls[i]
    if (!control) continue
    const rect = th.getBoundingClientRect()
    control.style.left = `${String(rect.left - box.left)}px`
    control.style.width = `${String(rect.width)}px`
  }
  const rows = dom.querySelectorAll<HTMLElement>(':scope tbody tr')
  const rowButtons = dom.querySelectorAll<HTMLElement>(':scope .folio-table-rows button')
  for (const [i, tr] of rows.entries()) {
    const control = rowButtons[i]
    if (!control) continue
    const rect = tr.getBoundingClientRect()
    control.style.top = `${String(rect.top - box.top + rect.height / 2)}px`
  }
}
