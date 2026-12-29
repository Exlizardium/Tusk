import {
  Alert,
  Autocomplete,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  ListItemText,
  TextField,
} from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { errorMessage } from '../api/ApiError'
import { useCurrentUser } from '../api/auth'
import { useTicketAction } from '../api/tickets'
import type { AssignableUserDto, TicketDto } from '../api/types'
import { assignableUsersQuery } from '../api/users'

function AssignTicketDialog({ ticket, onDone }: { ticket: TicketDto; onDone: () => void }) {
  const titleId = useId()
  const user = useCurrentUser()
  const people = useQuery(assignableUsersQuery())
  const { mutate, error, isPending } = useTicketAction()
  const [person, setPerson] = useState<AssignableUserDto | null>(null)
  const problem = error ?? people.error

  return (
    <Dialog open fullWidth maxWidth="xs" onClose={() => !isPending && onDone()} aria-labelledby={titleId}>
      <DialogTitle id={titleId}>Assign this ticket</DialogTitle>
      <DialogContent>
        <Autocomplete
          options={(people.data ?? []).filter(({ id }) => id !== user?.id && id !== ticket.assignedToId)}
          loading={people.isPending}
          noOptionsText="Nobody found"
          value={person}
          onChange={(_, value) => setPerson(value)}
          disabled={isPending}
          getOptionKey={({ id }) => id}
          getOptionLabel={({ fullName, email }) => (email ? `${fullName} (${email})` : fullName)}
          isOptionEqualToValue={(option, value) => option.id === value.id}
          renderOption={({ key, ...props }, { fullName, email }) => (
            <li key={key} {...props}>
              <ListItemText primary={fullName} secondary={email} />
            </li>
          )}
          renderInput={(params) => <TextField {...params} autoFocus margin="dense" label="Name or email" />}
        />
        {problem && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {errorMessage(problem)}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onDone} disabled={isPending}>
          Cancel
        </Button>
        <Button
          variant="contained"
          disabled={person === null}
          loading={isPending}
          onClick={() =>
            person && mutate({ ticket, action: 'assign', body: { assignedToId: person.id } }, { onSuccess: onDone })
          }
        >
          Assign
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default AssignTicketDialog
