import { describe, expect, it } from 'vitest'
import { searchEmoji } from '../src/data.ts'

const SMILE = '😄'

describe('searchEmoji', () => {
  it('a keyword finds its emoji', async () => {
    const results = await searchEmoji('happy', 200)
    expect(results.map(r => r.emoji)).toContain(SMILE)
  })

  it('a prefix ranks first', async () => {
    const [first] = await searchEmoji('rock')
    expect(first?.shortcode.startsWith('rock')).toBe(true)
  })

  it('no match', async () => {
    expect(await searchEmoji('zzzzqq')).toEqual([])
  })
})
