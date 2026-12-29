import { Button } from '@mui/material'
import { useState } from 'react'
import { hasRole, useCurrentUser } from '../api/auth'
import { RoleType } from '../api/enums'
import type { TicketDto } from '../api/types'
import AssignTicketDialog from './AssignTicketDialog'
import ConfirmDialog from './ConfirmDialog'

interface AssigneeActionProps {
  ticket: TicketDto
  isPending: boolean
  onAction: (action: 'take' | 'take?takeOver=true') => void
}

function AssigneeAction({ ticket, isPending, onAction }: AssigneeActionProps) {
  const user = useCurrentUser()
  const [openDialog, setOpenDialog] = useState<'takeOver' | 'assign' | null>(null)
  const isFree = ticket.assignedToId === null
  const isMine = ticket.assignedToId === user?.id
  const isAdmin = hasRole(user, RoleType.Admin)
  const closeDialog = () => setOpenDialog(null)

  return (
    <>
      {isFree && (
        <Button size="small" disabled={isPending} onClick={() => onAction('take')}>
          Take
        </Button>
      )}
      {!isFree && !isMine && isAdmin && (
        <Button size="small" disabled={isPending} onClick={() => setOpenDialog('takeOver')}>
          Take over
        </Button>
      )}
      {(isFree || isMine || isAdmin) && (
        <Button size="small" disabled={isPending} onClick={() => setOpenDialog('assign')}>
          Assign
        </Button>
      )}
      {openDialog === 'assign' && <AssignTicketDialog ticket={ticket} onDone={closeDialog} />}
      <ConfirmDialog
        open={openDialog === 'takeOver'}
        title="Take over this ticket?"
        text={`${ticket.assignedToName} is working on it now. It will be assigned to you instead.`}
        keepLabel="Cancel"
        confirmLabel="Take over"
        onKeep={closeDialog}
        onConfirm={() => {
          closeDialog()
          onAction('take?takeOver=true')
        }}
      />
    </>
  )
}

export default AssigneeAction
