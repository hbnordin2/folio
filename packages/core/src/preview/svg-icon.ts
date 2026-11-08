const SVG = 'http://www.w3.org/2000/svg'

/**
 * Path data for a 24×24 stroke icon, drawn with round caps and joins at a 2px stroke: the format
 * Lucide icons use, so any Lucide icon's paths can be passed as they are.
 */
export type IconPaths = readonly string[]

/** A stroke icon that takes its colour from the surrounding text. */
export const svgIcon = (paths: IconPaths, className: string): SVGSVGElement => {
  const svg = document.createElementNS(SVG, 'svg')
  svg.setAttribute('class', className)
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('fill', 'none')
  svg.setAttribute('stroke', 'currentColor')
  svg.setAttribute('stroke-width', '2')
  svg.setAttribute('stroke-linecap', 'round')
  svg.setAttribute('stroke-linejoin', 'round')
  svg.setAttribute('aria-hidden', 'true')
  for (const d of paths) {
    const path = document.createElementNS(SVG, 'path')
    path.setAttribute('d', d)
    svg.append(path)
  }
  return svg
}

const CIRCLE = 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0'

/** Icons from Lucide (ISC licence; see LICENSE). */
type IconName =
  | 'info'
  | 'lightbulb'
  | 'circleCheck'
  | 'circleHelp'
  | 'triangleAlert'
  | 'octagonX'
  | 'quote'
  | 'chevronRight'

export const ICONS: Readonly<Record<IconName, IconPaths>> = {
  info: [CIRCLE, 'M12 16v-4', 'M12 8h.01'],
  lightbulb: [
    'M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5',
    'M9 18h6',
    'M10 22h4',
  ],
  circleCheck: [CIRCLE, 'm9 12 2 2 4-4'],
  circleHelp: [CIRCLE, 'M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3', 'M12 17h.01'],
  triangleAlert: ['m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3', 'M12 9v4', 'M12 17h.01'],
  octagonX: [
    'M2.586 16.726A2 2 0 0 1 2 15.312V8.688a2 2 0 0 1 .586-1.414l4.688-4.688A2 2 0 0 1 8.688 2h6.624a2 2 0 0 1 1.414.586l4.688 4.688A2 2 0 0 1 22 8.688v6.624a2 2 0 0 1-.586 1.414l-4.688 4.688a2 2 0 0 1-1.414.586H8.688a2 2 0 0 1-1.414-.586z',
    'm15 9-6 6',
    'm9 9 6 6',
  ],
  quote: [
    'M16 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z',
    'M5 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z',
  ],
  chevronRight: ['m9 18 6-6-6-6'],
}

/** The icon for each callout type. */
export const CALLOUT_ICONS: Readonly<Record<string, IconPaths>> = {
  note: ICONS.info,
  info: ICONS.info,
  tip: ICONS.lightbulb,
  success: ICONS.circleCheck,
  question: ICONS.circleHelp,
  warning: ICONS.triangleAlert,
  danger: ICONS.octagonX,
  quote: ICONS.quote,
}
