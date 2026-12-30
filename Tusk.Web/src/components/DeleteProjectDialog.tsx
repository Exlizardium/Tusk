import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  TextField,
} from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { useId, useState, type SubmitEvent } from 'react'
import { errorMessage } from '../api/ApiError'
import { useDeleteProject } from '../api/projects'
import { projectTicketCountQuery } from '../api/tickets'
import type { ProjectDto } from '../api/types'
import Loading from './Loading'

const withoutExtraSpaces = (text: string) => text.trim().replace(/\s+/g, ' ')

function describeLoss(ticketCount: number): string {
  if (ticketCount === 0) return 'It has no tickets.'
  const tickets = ticketCount === 1 ? 'its 1 ticket' : `its ${ticketCount} tickets`
  return `This also deletes ${tickets}, with all messages and files.`
}

function DeleteProjectDialog({ project, onClose }: { project: ProjectDto; onClose: () => void }) {
  const titleId = useId()
  const [typedName, setTypedName] = useState('')
  const { data: ticketCount, error: countError, refetch } = useQuery(projectTicketCountQuery(String(project.id)))
  const { mutate, error, isPending } = useDeleteProject()
  const name = withoutExtraSpaces(project.name)
  const canDelete = ticketCount !== undefined && withoutExtraSpaces(typedName) === name

  const submit = (event: SubmitEvent) => {
    event.preventDefault()
    if (canDelete && !isPending) mutate(project, { onSuccess: onClose })
  }

  return (
    <Dialog open fullWidth maxWidth="xs" onClose={() => !isPending && onClose()} aria-labelledby={titleId}>
      <form onSubmit={submit}>
        <DialogTitle id={titleId}>Delete this project?</DialogTitle>
        <DialogContent>
          {ticketCount === undefined && !countError && <Loading />}
          {ticketCount === undefined && countError && (
            <Alert
              severity="error"
              action={
                <Button color="inherit" size="small" onClick={() => refetch()}>
                  Try again
                </Button>
              }
            >
              {errorMessage(countError)}
            </Alert>
          )}
          {ticketCount !== undefined && (
            <>
              <DialogContentText>{describeLoss(ticketCount)} You can't undo this.</DialogContentText>
              <DialogContentText sx={{ mt: 2, overflowWrap: 'anywhere' }}>
                To confirm, type <strong>{name}</strong>
              </DialogContentText>
              <TextField
                fullWidth
                autoFocus
                margin="dense"
                label="Project name"
                autoComplete="off"
                value={typedName}
                onChange={(event) => setTypedName(event.target.value)}
                disabled={isPending}
              />
            </>
          )}
          {error && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {errorMessage(error)}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" color="error" disabled={!canDelete} loading={isPending}>
            Delete project
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

export default DeleteProjectDialog
