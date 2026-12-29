import { Alert, Box, Button } from '@mui/material'
import { useState } from 'react'
import { errorMessage } from '../api/ApiError'
import { hasRole, useCurrentUser } from '../api/auth'
import { RoleType, TicketStatus } from '../api/enums'
import { useTicketAction } from '../api/tickets'
import type { TicketDto } from '../api/types'
import ConfirmDialog from './ConfirmDialog'

function ReleaseTicket({ ticket }: { ticket: TicketDto }) {
  const user = useCurrentUser()
  const { mutate, error, isPending } = useTicketAction()
  const [isConfirming, setIsConfirming] = useState(false)
  const isMine = ticket.assignedToId === user?.id
  const canRelease =
    ticket.assignedToId !== null &&
    ticket.status !== TicketStatus.Closed &&
    (isMine || hasRole(user, RoleType.Admin))

  const release = () => {
    setIsConfirming(false)
    mutate({ ticket, action: 'unassign' })
  }

  if (!canRelease && !error) return null

  return (
    <Box sx={{ display: 'grid', gap: 1 }}>
      {error && <Alert severity="error">{errorMessage(error)}</Alert>}
      {canRelease && (
        <Button
          fullWidth
          variant="outlined"
          loading={isPending}
          onClick={() => (isMine ? release() : setIsConfirming(true))}
        >
          Release
        </Button>
      )}
      <ConfirmDialog
        open={isConfirming}
        title="Release this ticket?"
        text={`${ticket.assignedToName} is working on it now. It will go back to the queue.`}
        keepLabel="Cancel"
        confirmLabel="Release"
        onKeep={() => setIsConfirming(false)}
        onConfirm={release}
      />
    </Box>
  )
}

export default ReleaseTicket
