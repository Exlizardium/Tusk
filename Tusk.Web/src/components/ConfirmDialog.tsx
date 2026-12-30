import { Alert, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@mui/material'
import { useId } from 'react'
import { errorMessage } from '../api/ApiError'

interface ConfirmDialogProps {
  open: boolean
  title: string
  text: string
  keepLabel: string
  confirmLabel: string
  confirmColor?: 'error' | 'primary'
  error?: unknown
  loading?: boolean
  onKeep: () => void
  onConfirm: () => void
}

function ConfirmDialog({
  open,
  title,
  text,
  keepLabel,
  confirmLabel,
  confirmColor = 'error',
  error,
  loading,
  onKeep,
  onConfirm,
}: ConfirmDialogProps) {
  const titleId = useId()

  return (
    <Dialog open={open} onClose={onKeep} aria-labelledby={titleId}>
      <DialogTitle id={titleId}>{title}</DialogTitle>
      <DialogContent>
        <DialogContentText>{text}</DialogContentText>
        {error != null && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {errorMessage(error)}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onKeep} autoFocus>
          {keepLabel}
        </Button>
        <Button onClick={onConfirm} color={confirmColor} loading={loading}>
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default ConfirmDialog
