import { Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material'
import type { Editor } from '@tiptap/react'
import { useId, useState } from 'react'
import { isSafeLink } from '../markdown'

function toAddress(text: string): string | null {
  const trimmed = text.trim()
  const address = /^[a-z][a-z\d+.-]*:/i.test(trimmed) && !/^[^:/]+:\d/.test(trimmed) ? trimmed : `https://${trimmed}`
  return trimmed !== '' && !/\s/.test(trimmed) && isSafeLink(address) && URL.canParse(address) ? address : null
}

function LinkDialog({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const titleId = useId()
  const isEditing = editor.isActive('link')
  const [text, setText] = useState(() => String(editor.getAttributes('link').href ?? ''))
  const [isInvalid, setIsInvalid] = useState(false)

  const save = () => {
    const href = toAddress(text)
    if (!href) {
      setIsInvalid(true)
      return
    }
    const chain = editor.chain().extendMarkRange('link')
    if (editor.state.selection.empty && !isEditing) {
      chain.insertContent({ type: 'text', text: text.trim(), marks: [{ type: 'link', attrs: { href } }] }).run()
    } else {
      chain.setLink({ href }).run()
    }
    onClose()
  }

  const remove = () => {
    editor.chain().extendMarkRange('link').unsetLink().run()
    onClose()
  }

  return (
    <Dialog
      open
      fullWidth
      maxWidth="xs"
      onClose={onClose}
      aria-labelledby={titleId}
      disableRestoreFocus
    >
      <DialogTitle id={titleId}>{isEditing ? 'Edit link' : 'Add a link'}</DialogTitle>
      <DialogContent>
        <TextField
          autoFocus
          fullWidth
          margin="dense"
          label="Link address"
          placeholder="https://"
          value={text}
          onChange={(event) => {
            setText(event.target.value)
            setIsInvalid(false)
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return
            event.preventDefault()
            save()
          }}
          error={isInvalid}
          helperText={isInvalid ? 'Enter a web address, such as https://example.com.' : undefined}
        />
      </DialogContent>
      <DialogActions>
        {isEditing && (
          <Button color="error" onClick={remove} sx={{ mr: 'auto' }}>
            Remove link
          </Button>
        )}
        <Button onClick={onClose}>Cancel</Button>
        <Button onClick={save}>Save link</Button>
      </DialogActions>
    </Dialog>
  )
}

export default LinkDialog
