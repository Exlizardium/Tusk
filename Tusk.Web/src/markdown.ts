import { MarkdownManager } from '@tiptap/markdown'
import type { JSONContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { Marked, Tokenizer } from 'marked'

const SAFE_LINK = /^(https?:\/\/|mailto:)/i

export const isSafeLink = (address: string) => SAFE_LINK.test(address)

export const richTextKit = StarterKit.configure({
  heading: false,
  blockquote: false,
  horizontalRule: false,
  underline: false,
  trailingNode: false,
  link: {
    openOnClick: false,
    defaultProtocol: 'https',
    isAllowedUri: isSafeLink,
    shouldAutoLink: (text) => isSafeLink(text) || text.startsWith('www.') || text.includes('@'),
  },
})

const keepAsText = () => undefined

function listWithoutCheckboxes(this: Tokenizer, source: string) {
  const tokenizer: Tokenizer = Object.create(this, { options: { value: { ...this.options, gfm: false } } })
  return Tokenizer.prototype.list.call(tokenizer, source)
}

const marked = new Marked({
  gfm: true,
  breaks: true,
  tokenizer: {
    heading: keepAsText,
    lheading: keepAsText,
    blockquote: keepAsText,
    hr: keepAsText,
    table: keepAsText,
    html: keepAsText,
    tag: keepAsText,
    def: keepAsText,
    code: keepAsText,
    list: listWithoutCheckboxes,
    link: (source) => (source.startsWith('!') ? undefined : false),
  },
})

const manager = new MarkdownManager({ marked: marked as never, extensions: [richTextKit] })

const emptyDocument: JSONContent = { type: 'doc', content: [{ type: 'paragraph' }] }

export function parseMarkdown(markdown: string): JSONContent {
  const content = manager.parse(markdown)
  return content.content?.length ? content : emptyDocument
}

export const toMarkdown = (content: JSONContent): string =>
  manager.serialize(content).replaceAll('  \n', '\n').trim()

export const normalizeMarkdown = (markdown: string): string => toMarkdown(parseMarkdown(markdown))
