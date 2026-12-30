import { MenuItem, TextField } from '@mui/material'
import { useState } from 'react'
import { useCurrentUser } from '../api/auth'
import { RoleType, roleLabels, roleValues } from '../api/enums'
import type { UserWithRoleDto } from '../api/types'
import { useSetUserRole } from '../api/users'
import ConfirmDialog from './ConfirmDialog'

const roleNames: Record<RoleType, string> = {
  [RoleType.Customer]: 'a customer',
  [RoleType.Agent]: 'an agent',
  [RoleType.Admin]: 'an admin',
}

const roleEffects: Record<RoleType, string> = {
  [RoleType.Customer]:
    "Customers only see the tickets they created. Tickets assigned to this person that aren't closed go back to the queue.",
  [RoleType.Agent]: 'Agents can see and work on all tickets.',
  [RoleType.Admin]: 'Admins can work on all tickets and manage projects and users.',
}

function UserRoleSelect({ user }: { user: UserWithRoleDto }) {
  const [newRole, setNewRole] = useState<RoleType | null>(null)
  const isMe = useCurrentUser()?.id === user.id
  const { mutate, error, isPending, reset } = useSetUserRole(user.id)

  const close = () => {
    setNewRole(null)
    reset()
  }

  return (
    <>
      <TextField
        select
        fullWidth
        size="small"
        variant="standard"
        value={user.role ?? ''}
        onChange={(event) => setNewRole(Number(event.target.value) as RoleType)}
        slotProps={{
          select: { displayEmpty: true, SelectDisplayProps: { 'aria-label': `Role of ${user.fullName}` } },
          input: { disableUnderline: true },
        }}
      >
        {user.role === null && (
          <MenuItem value="" disabled>
            No role
          </MenuItem>
        )}
        {roleValues.map((role) => (
          <MenuItem key={role} value={role}>
            {roleLabels[role]}
          </MenuItem>
        ))}
      </TextField>
      {newRole !== null && (
        <ConfirmDialog
          open
          title={isMe ? `Make yourself ${roleNames[newRole]}?` : `Make ${user.fullName} ${roleNames[newRole]}?`}
          text={isMe ? `You'll lose access to the admin pages. ${roleEffects[newRole]}` : roleEffects[newRole]}
          keepLabel="Cancel"
          confirmLabel="Change role"
          confirmColor="primary"
          error={error}
          loading={isPending}
          onKeep={() => !isPending && close()}
          onConfirm={() => mutate(newRole, { onSuccess: close })}
        />
      )}
    </>
  )
}

export default UserRoleSelect
