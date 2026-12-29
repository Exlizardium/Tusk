import AttachIcon from '@mui/icons-material/AttachFile'
import CodeIcon from '@mui/icons-material/Code'
import CodeBlockIcon from '@mui/icons-material/DataObject'
import BoldIcon from '@mui/icons-material/FormatBold'
import ItalicIcon from '@mui/icons-material/FormatItalic'
import BulletListIcon from '@mui/icons-material/FormatListBulleted'
import NumberedListIcon from '@mui/icons-material/FormatListNumbered'
import StrikeIcon from '@mui/icons-material/FormatStrikethrough'
import LinkIcon from '@mui/icons-material/Link'
import { Box, IconButton, type SvgIcon } from '@mui/material'
import { useEditorState, type Editor } from '@tiptap/react'
import { useRef, useState } from 'react'
import { ACCEPTED_FILES } from '../api/attachments'
import LinkDialog from './LinkDialog'

interface Tool {
  label: string
  shortcut?: string
  Icon: typeof SvgIcon
  type: string
  run: (editor: Editor) => void
}

const tools: Tool[] = [
  { label: 'Bold', shortcut: 'Ctrl+B', Icon: BoldIcon, type: 'bold', run: (e) => e.chain().focus().toggleBold().run() },
  {
    label: 'Italic',
    shortcut: 'Ctrl+I',
    Icon: ItalicIcon,
    type: 'italic',
    run: (e) => e.chain().focus().toggleItalic().run(),
  },
  {
    label: 'Strikethrough',
    shortcut: 'Ctrl+Shift+S',
    Icon: StrikeIcon,
    type: 'strike',
    run: (e) => e.chain().focus().toggleStrike().run(),
  },
  {
    label: 'Bulleted list',
    shortcut: 'Ctrl+Shift+8',
    Icon: BulletListIcon,
    type: 'bulletList',
    run: (e) => e.chain().focus().toggleBulletList().run(),
  },
  {
    label: 'Numbered list',
    shortcut: 'Ctrl+Shift+7',
    Icon: NumberedListIcon,
    type: 'orderedList',
    run: (e) => e.chain().focus().toggleOrderedList().run(),
  },
  { label: 'Code', shortcut: 'Ctrl+E', Icon: CodeIcon, type: 'code', run: (e) => e.chain().focus().toggleCode().run() },
  {
    label: 'Code block',
    shortcut: 'Ctrl+Alt+C',
    Icon: CodeBlockIcon,
    type: 'codeBlock',
    run: (e) => e.chain().focus().toggleCodeBlock().run(),
  },
]

interface FormattingToolbarProps {
  editor: Editor
  onFiles?: (files: File[]) => void
}

function FormattingToolbar({ editor, onFiles }: FormattingToolbarProps) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [isLinking, setIsLinking] = useState(false)
  const active = useEditorState({
    editor,
    selector: ({ editor }) => [...tools.map(({ type }) => type), 'link'].filter((type) => editor.isActive(type)),
  })

  const closeLink = () => {
    setIsLinking(false)
    editor.commands.focus()
  }

  const button = ({ label, shortcut, Icon, type }: Omit<Tool, 'run'>, onClick: () => void) => (
    <IconButton
      key={type}
      size="small"
      aria-label={label}
      aria-pressed={active.includes(type)}
      title={shortcut ? `${label} (${shortcut})` : label}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      sx={{ borderRadius: 1, p: 0.5, '&[aria-pressed=true]': { bgcolor: 'action.selected', color: 'primary.main' } }}
    >
      <Icon sx={{ fontSize: 18 }} />
    </IconButton>
  )

  return (
    <Box
      role="toolbar"
      aria-label="Formatting"
      sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.25, px: 1, pt: 0.75 }}
    >
      {tools.map((tool) => button(tool, () => tool.run(editor)))}
      {button({ label: 'Link', Icon: LinkIcon, type: 'link' }, () => setIsLinking(true))}
      {onFiles && (
        <>
          <IconButton
            size="small"
            aria-label="Add files"
            title="Add files (or drag them in, or paste a screenshot)"
            onClick={() => fileInput.current?.click()}
            sx={{ borderRadius: 1, p: 0.5 }}
          >
            <AttachIcon sx={{ fontSize: 18 }} />
          </IconButton>
          <input
            ref={fileInput}
            type="file"
            multiple
            hidden
            accept={ACCEPTED_FILES}
            aria-label="Choose files"
            onChange={(event) => {
              onFiles([...(event.target.files ?? [])])
              event.target.value = ''
            }}
          />
        </>
      )}
      {isLinking && <LinkDialog editor={editor} onClose={closeLink} />}
    </Box>
  )
}

export default FormattingToolbar
