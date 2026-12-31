import { describe, it, expect } from 'vitest'
import { wrapWords, placeInLines, acceptEdit } from './textFit'

// 4pt per character at size 8, so the arithmetic is easy to follow.
const measure = (t, s) => String(t).length * s * 0.5
const two = [{ x0: 0, x1: 20, base: 10 }, { x0: 0, x1: 20, base: 20 }]

describe('wrapWords', () => {
  it('wraps on word boundaries', () => {
    expect(wrapWords('aaaa bbbb cccc', 20, 8, measure)).toEqual(['aaaa', 'bbbb', 'cccc'])
  })
  it('splits a word longer than the line', () => {
    expect(wrapWords('abcdefghij', 20, 8, measure)).toEqual(['abcde', 'fghij'])
  })
  it('treats newlines as spaces', () => {
    expect(wrapWords('a\nb', 100, 8, measure)).toEqual(['a b'])
  })
})

describe('placeInLines', () => {
  it('fills the printed lines in order', () => {
    const r = placeInLines('aaaa bbbb', two, 8, measure)
    expect(r.placed.map(p => p.text)).toEqual(['aaaa', 'bbbb'])
    expect(r.overflow).toBe(false)
  })
  it('reports overflow when text needs a line that does not exist', () => {
    expect(placeInLines('aaaa bbbb cccc', two, 8, measure).overflow).toBe(true)
  })
  it('keeps each line position', () => {
    expect(placeInLines('aaaa', two, 8, measure).placed[0]).toMatchObject({ x0: 0, base: 10, text: 'aaaa' })
  })
})

describe('acceptEdit', () => {
  const line = { kind: 'line', x0: 0, x1: 20 }
  it('accepts text up to the printed width', () => {
    expect(acceptEdit('abc', 'abcde', line, 8, measure)).toBe('abcde')
  })
  it('refuses the keystroke that would overrun', () => {
    expect(acceptEdit('abcde', 'abcdef', line, 8, measure)).toBe('abcde')
  })
  it('refuses text that would need a printed line that does not exist', () => {
    const spec = { kind: 'lines', lines: two }
    expect(acceptEdit('aaaa bbbb', 'aaaa bbbb cccc', spec, 8, measure)).toBe('aaaa bbbb')
    expect(acceptEdit('aaaa', 'aaaa bbbb', spec, 8, measure)).toBe('aaaa bbbb')
  })
})
