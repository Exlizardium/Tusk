import { Box, FormHelperText } from '@mui/material'
import { Placeholder } from '@tiptap/extensions'
import { EditorContent, useEditor, type Editor } from '@tiptap/react'
import { useEffect, useImperativeHandle, useRef, type Ref } from 'react'
import { parseMarkdown, richTextKit, toMarkdown } from '../markdown'
import FormattingToolbar from './FormattingToolbar'
import { formattedTextSx } from './formattedTextSx'

interface RichTextFieldProps {
  ref?: Ref<{ focus: () => void }>
  name?: string
  value: string
  onChange: (markdown: string) => void
  onBlur?: () => void
  onEnter?: () => void
  label: string
  hiddenLabel?: boolean
  placeholder?: string
  minRows?: number
  maxRows: number
  autoFocus?: boolean
  locked?: boolean
  error?: string
}

const isTouchScreen = () => window.matchMedia?.('(pointer: coarse)').matches

const startNewLine = (editor: Editor) =>
  editor.commands.first(({ commands }) => [
    () => commands.newlineInCode(),
    () => commands.splitListItem('listItem'),
    () => commands.liftListItem('listItem'),
    () => commands.splitBlock(),
  ])

function RichTextField({
  ref,
  value,
  onChange,
  onBlur,
  onEnter,
  label,
  hiddenLabel = false,
  placeholder = '',
  minRows = 1,
  maxRows,
  autoFocus = false,
  locked = false,
  error,
}: RichTextFieldProps) {
  const currentValue = useRef(value)

  const editor: Editor = useEditor({
    extensions: [richTextKit, Placeholder.configure({ placeholder })],
    content: parseMarkdown(value),
    autofocus: autoFocus ? 'end' : false,
    onUpdate: ({ editor }) => {
      currentValue.current = toMarkdown(editor.getJSON())
      onChange(currentValue.current)
    },
    onBlur,
    editorProps: {
      attributes: { role: 'textbox', 'aria-multiline': 'true', 'aria-label': label, 'aria-invalid': String(!!error) },
      handlePaste: () => locked,
      handleDrop: () => locked,
      handleTextInput: () => locked,
      handleKeyDown: (_, event) => {
        if (locked) return event.key !== 'Tab'
        if (event.key !== 'Enter' || !onEnter || event.isComposing || isTouchScreen()) return false
        if (event.shiftKey) return startNewLine(editor)
        onEnter()
        return true
      },
    },
  })

  useImperativeHandle(ref, () => ({ focus: () => editor.commands.focus('end') }), [editor])

  useEffect(() => {
    if (value === currentValue.current) return
    currentValue.current = value
    editor.commands.setContent(parseMarkdown(value), { emitUpdate: false })
  }, [editor, value])

  return (
    <Box sx={{ width: '100%', minWidth: 0 }}>
      <Box
        sx={{
          position: 'relative',
          border: 1,
          borderColor: error ? 'error.main' : 'rgba(0, 0, 0, 0.23)',
          borderRadius: 1,
          bgcolor: 'background.paper',
          '&:hover': { borderColor: error ? 'error.main' : 'text.primary' },
          '&:focus-within': {
            borderColor: error ? 'error.main' : 'primary.main',
            boxShadow: (theme) => `inset 0 0 0 1px ${error ? theme.palette.error.main : theme.palette.primary.main}`,
          },
          '& .tiptap': {
            ...formattedTextSx,
            px: 1.75,
            py: 1,
            minHeight: `calc(${minRows * 1.5}em + 16px)`,
            maxHeight: `calc(${maxRows * 1.5}em + 16px)`,
            overflowY: 'auto',
            lineHeight: 1.5,
            outline: 'none',
          },
          '& .tiptap p.is-editor-empty:first-of-type::before': {
            content: 'attr(data-placeholder)',
            color: 'text.disabled',
            float: 'left',
            height: 0,
            pointerEvents: 'none',
          },
        }}
      >
        {!hiddenLabel && (
          <Box
            aria-hidden
            sx={{
              position: 'absolute',
              top: -9,
              left: 9,
              px: 0.6,
              fontSize: 12,
              lineHeight: 1.5,
              color: error ? 'error.main' : 'text.secondary',
              bgcolor: 'background.paper',
            }}
          >
            {label}
          </Box>
        )}
        <FormattingToolbar editor={editor} />
        <EditorContent editor={editor} />
      </Box>
      {error && (
        <FormHelperText error sx={{ mx: 1.75 }}>
          {error}
        </FormHelperText>
      )}
    </Box>
  )
}

export default RichTextField
