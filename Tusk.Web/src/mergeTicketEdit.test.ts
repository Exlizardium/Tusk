import { describe, expect, it } from 'vitest'
import { mergeTicketEdit, type TicketContent } from './mergeTicketEdit'

const base: TicketContent = { title: 'Title', description: 'Text', attachmentIds: ['a', 'b'] }
const merge = (mine: Partial<TicketContent>, theirs: Partial<TicketContent>) =>
  mergeTicketEdit(base, { ...base, ...mine }, { ...base, ...theirs })

describe('mergeTicketEdit', () => {
  it.each<[string, Partial<TicketContent>, Partial<TicketContent>, Partial<TicketContent>]>([
    ['only I changed something', { title: 'Mine' }, {}, { title: 'Mine' }],
    ['only they changed something', {}, { title: 'Theirs' }, { title: 'Theirs' }],
    ['we changed different fields', { title: 'Mine' }, { description: null }, { title: 'Mine', description: null }],
    ['we made the same change', { title: 'Same' }, { title: 'Same' }, { title: 'Same' }],
    ['I cleared the description', { description: null }, { title: 'Theirs' }, { title: 'Theirs', description: null }],
  ])('combines the changes when %s', (_, mine, theirs, expected) => {
    expect(merge(mine, theirs)).toEqual({ merged: { ...base, ...expected }, conflicts: [] })
  })

  it.each<[Partial<TicketContent>, Partial<TicketContent>, string[]]>([
    [{ title: 'Mine' }, { title: 'Theirs' }, ['title']],
    [{ description: 'Mine' }, { description: null }, ['description']],
    [{ title: 'Mine', description: 'Mine' }, { title: 'Theirs', description: 'Theirs' }, ['title', 'description']],
    [{ title: 'Mine', description: 'Mine' }, { title: 'Theirs' }, ['title']],
  ])('reports only the fields we both changed: %o and %o', (mine, theirs, conflicts) => {
    expect(merge(mine, theirs).conflicts).toEqual(conflicts)
  })

  it.each([
    ['both added', ['a', 'b', 'm'], ['a', 'b', 't'], ['a', 'b', 't', 'm']],
    ['both removed', ['b'], ['a'], []],
    ['I added and they removed', ['a', 'b', 'm'], ['b'], ['b', 'm']],
    ['I removed and they added', ['a'], ['a', 'b', 't'], ['a', 't']],
  ])('applies the file changes of both sides when %s', (_, mine, theirs, expected) => {
    const { merged, conflicts } = merge({ attachmentIds: mine }, { attachmentIds: theirs })

    expect(merged.attachmentIds).toEqual(expected)
    expect(conflicts).toEqual([])
  })
})
