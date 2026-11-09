import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  durationsStillMoving,
  literalDurations,
  literalDurationsIn,
  tokensStillMoving,
} from '../../../scripts/motion.ts'

const packages = fileURLToPath(new URL('../..', import.meta.url))

describe('motion tokens', () => {
  it('every duration is a token', () => {
    expect(literalDurations(packages)).toEqual([])
    expect(literalDurationsIn('.a { transition: opacity 80ms ease; }')).toEqual(['transition: opacity 80ms ease'])
    expect(literalDurationsIn('.a { animation: in var(--folio-duration-short) linear; }')).toEqual([])
  })

  it('reduced motion zeroes every duration', () => {
    expect(tokensStillMoving(packages)).toEqual([])
    expect(durationsStillMoving('.a { --folio-duration: 1s; }')).toEqual(['--folio-duration'])
  })
})
