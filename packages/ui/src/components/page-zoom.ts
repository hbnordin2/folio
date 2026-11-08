import { type RefObject, useLayoutEffect, useState } from 'react'
import type { Zoom } from './zoom-menu.tsx'

/** A CSS pixel length, such as `16px`, as a number. */
const px = (length: string): number => {
  const value = Number(length.trim().replace(/px$/, ''))
  return Number.isNaN(value) ? 0 : value
}

/** The page's own width in pixels, from the stylesheet's `--folio-page-width`. */
const pageWidthOf = (el: HTMLElement): number => px(getComputedStyle(el).getPropertyValue('--folio-page-width'))

/** The canvas width the page may take: less its padding and, when shown, the outline beside it. */
const roomIn = (canvas: HTMLElement): number => {
  const style = getComputedStyle(canvas)
  const padding = px(style.paddingLeft) + px(style.paddingRight)
  const outline = canvas.querySelector<HTMLElement>('.folio-ui-outline')
  const beside = outline && outline.offsetParent !== null ? outline.offsetWidth + px(style.columnGap) : 0
  return canvas.clientWidth - padding - beside
}

const PERCENT = 100

/** Docs' largest zoom. */
const MAX_FIT = 2

/**
 * The page's zoom factor for `zoom`: the percentage as a factor, or for `fit` the largest factor at
 * which the page fits `canvas`, followed as the canvas resizes.
 */
export const usePageZoom = (canvas: RefObject<HTMLElement | null>, zoom: Zoom): number => {
  const [fit, setFit] = useState(1)
  useLayoutEffect(() => {
    const el = canvas.current
    if (zoom !== 'fit' || !el) return
    const measure = (): void => {
      setFit(Math.min(MAX_FIT, roomIn(el) / pageWidthOf(el)))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => {
      observer.disconnect()
    }
  }, [canvas, zoom])
  return zoom === 'fit' ? fit : zoom / PERCENT
}
