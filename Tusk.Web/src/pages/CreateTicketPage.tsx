import { Box, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router'
import { isMissing } from '../api/ApiError'
import { TicketPriority } from '../api/enums'
import { projectQuery } from '../api/projects'
import { useCreateTicket } from '../api/tickets'
import ErrorAlert from '../components/ErrorAlert'
import Loading from '../components/Loading'
import MessagePage from '../components/MessagePage'
import TicketForm, { type TicketFormValues } from '../components/TicketForm'
import UnsavedChangesGuard from '../components/UnsavedChangesGuard'

const emptyTicket: TicketFormValues = { title: '', description: '', priority: TicketPriority.Medium }

function CreateTicketPage() {
  const { projectId = '' } = useParams()
  const navigate = useNavigate()
  const project = useQuery(projectQuery(projectId))
  const createTicket = useCreateTicket(projectId)

  if (isMissing(project.error)) return <MessagePage title="Project not found" />
  if (!project.data) {
    return project.error ? <ErrorAlert error={project.error} onRetry={() => project.refetch()} /> : <Loading />
  }

  const listPath = `/projects/${projectId}/tickets`

  return (
    <Box sx={{ maxWidth: 800 }}>
      <Typography variant="h4" component="h1">
        New ticket
      </Typography>
      <Typography color="textSecondary" noWrap title={project.data.name} sx={{ mb: 3 }}>
        {project.data.name}
      </Typography>
      <UnsavedChangesGuard>
        <TicketForm
          defaultValues={emptyTicket}
          showPriority
          submitLabel="Create ticket"
          cancelTo={listPath}
          onSubmit={async ({ title, description, priority }, attachmentIds) => {
            const created = await createTicket.mutateAsync({
              title,
              description: description || null,
              priority,
              attachmentIds,
            })
            await navigate(`${listPath}/${created.id}`, { replace: true })
          }}
        />
      </UnsavedChangesGuard>
    </Box>
  )
}

export default CreateTicketPage
