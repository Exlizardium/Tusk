import ConfirmDialog from './ConfirmDialog'

interface DiscardDialogProps {
  open: boolean
  onKeep: () => void
  onDiscard: () => void
}

function DiscardDialog({ open, onKeep, onDiscard }: DiscardDialogProps) {
  return (
    <ConfirmDialog
      open={open}
      title="Discard your changes?"
      text="What you typed hasn't been saved and will be lost."
      keepLabel="Keep editing"
      confirmLabel="Discard"
      onKeep={onKeep}
      onConfirm={onDiscard}
    />
  )
}

export default DiscardDialog
