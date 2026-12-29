import { Link, Typography, type TypographyProps } from '@mui/material'
import type { JSONContent } from '@tiptap/react'
import { Fragment, useMemo, type ReactNode } from 'react'
import { isSafeLink, parseMarkdown } from '../markdown'
import { formattedTextSx } from './formattedTextSx'

interface FormattedTextProps {
  markdown: string
  variant?: TypographyProps['variant']
}

type Mark = NonNullable<JSONContent['marks']>[number]

function FormattedText({ markdown, variant = 'body1' }: FormattedTextProps) {
  const content = useMemo(() => parseMarkdown(markdown), [markdown])

  return (
    <Typography component="div" variant={variant} sx={formattedTextSx}>
      {renderNodes(content.content)}
    </Typography>
  )
}

function renderNodes(nodes: JSONContent[] = []): ReactNode {
  return nodes.map((node, index) => <Fragment key={index}>{renderNode(node)}</Fragment>)
}

function renderNode(node: JSONContent): ReactNode {
  switch (node.type) {
    case 'text':
      return (node.marks ?? []).reduceRight<ReactNode>(renderMark, node.text)
    case 'hardBreak':
      return <br />
    case 'paragraph':
      return <p>{node.content?.length ? renderNodes(node.content) : <br />}</p>
    case 'bulletList':
      return <ul>{renderNodes(node.content)}</ul>
    case 'orderedList':
      return <ol start={Number(node.attrs?.start ?? 1)}>{renderNodes(node.content)}</ol>
    case 'listItem':
      return <li>{renderNodes(node.content)}</li>
    case 'codeBlock':
      return (
        <pre>
          <code>{renderNodes(node.content)}</code>
        </pre>
      )
    default:
      return renderNodes(node.content)
  }
}

function renderMark(children: ReactNode, { type, attrs }: Mark): ReactNode {
  switch (type) {
    case 'bold':
      return <strong>{children}</strong>
    case 'italic':
      return <em>{children}</em>
    case 'strike':
      return <s>{children}</s>
    case 'code':
      return <code>{children}</code>
    case 'link':
      return isSafeLink(String(attrs?.href)) ? (
        <Link href={String(attrs?.href)} target="_blank" rel="noopener noreferrer">
          {children}
        </Link>
      ) : (
        children
      )
    default:
      return children
  }
}

export default FormattedText
