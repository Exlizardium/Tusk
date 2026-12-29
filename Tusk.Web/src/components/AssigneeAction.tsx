import { Button } from '@mui/material'
import { useState } from 'react'
import { hasRole, useCurrentUser } from '../api/auth'
import { RoleType } from '../api/enums'
import type { TicketDto } from '../api/types'
import ConfirmDialog from './ConfirmDialog'

interface AssigneeActionProps {
  ticket: TicketDto
  isPending: boolean
  onAction: (action: 'take' | 'take?takeOver=true') => void
}

function AssigneeAction({ ticket, isPending, onAction }: AssigneeActionProps) {
  const user = useCurrentUser()
  const [isConfirming, setIsConfirming] = useState(false)

  if (ticket.assignedToId === null) {
    return (
      <Button size="small" disabled={isPending} onClick={() => onAction('take')}>
        Take
      </Button>
    )
  }

  if (ticket.assignedToId === user?.id || !hasRole(user, RoleType.Admin)) return null

  return (
    <>
      <Button size="small" disabled={isPending} onClick={() => setIsConfirming(true)}>
        Take over
      </Button>
      <ConfirmDialog
        open={isConfirming}
        title="Take over this ticket?"
        text={`${ticket.assignedToName} is working on it now. It will be assigned to you instead.`}
        keepLabel="Cancel"
        confirmLabel="Take over"
        onKeep={() => setIsConfirming(false)}
        onConfirm={() => {
          setIsConfirming(false)
          onAction('take?takeOver=true')
        }}
      />
    </>
  )
}

export default AssigneeAction
