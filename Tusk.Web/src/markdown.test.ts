import { describe, expect, it } from 'vitest'
import type { JSONContent } from '@tiptap/react'
import { normalizeMarkdown, parseMarkdown, toMarkdown } from './markdown'

const textOf = ({ text, type, content = [] }: JSONContent): string =>
  type === 'hardBreak' ? '\n' : (text ?? content.map(textOf).join(type === 'doc' ? '\n' : ''))

describe('opening and saving text', () => {
  it.each(['', '  \n'])('opens %j as one empty paragraph', (markdown) => {
    expect(parseMarkdown(markdown).content).toEqual([{ type: 'paragraph' }])
    expect(normalizeMarkdown(markdown)).toBe('')
  })

  it.each([
    '# hash',
    'before\n# hash\nafter',
    'Total: 5\n===',
    'above\n---\nbelow',
    '> quote',
    '<b>Nothing</b> happens',
    '<script>alert(1)</script>',
    '| a | b |\n|---|---|\n| 1 | 2 |',
    '[a]: https://example.com',
    '2 * 3 * 4 and snake_case_name',
    'a < b && c > d &amp; e',
  ])('never loses or changes ordinary text: %j', (text) => {
    const visible = text.replace('&amp;', '&')
    const once = parseMarkdown(text)
    const twice = parseMarkdown(toMarkdown(once))

    expect(textOf(once)).toBe(visible)
    expect(textOf(twice)).toBe(visible)
  })

  it('keeps checkbox brackets in lists', () => {
    expect(textOf(parseMarkdown('- [ ] todo\n- [x] done'))).toBe('[ ] todo[x] done')
  })

  it.each([
    '**bold** *italic* ~~old~~ `code` [link](https://example.com)',
    'one\ntwo\n\nthree',
    '- a\n  - b\n- c',
    '5. five\n6. six',
    '```\n<b> - [ ] x\n  y\n```',
  ])('saves formatted text exactly as it was: %j', (markdown) => {
    expect(normalizeMarkdown(markdown)).toBe(markdown)
  })

  it.each(['&nbsp;', ' \n\n ', '```\nunclosed', '- a\n\n\n- b', '**a\nb**', 'x\n- a\ny', 'C:\\new\\*x*'])(
    'gives the same result when saved again: %j',
    (markdown) => {
      const saved = normalizeMarkdown(markdown)
      expect(normalizeMarkdown(saved)).toBe(saved)
    },
  )
})
