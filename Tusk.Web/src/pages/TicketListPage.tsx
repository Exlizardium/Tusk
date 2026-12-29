import { Box, Button, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams, useSearchParams } from 'react-router'
import { ApiError } from '../api/ApiError'
import { hasRole, useCurrentUser } from '../api/auth'
import { RoleType } from '../api/enums'
import { projectQuery } from '../api/projects'
import { projectTicketsQuery } from '../api/tickets'
import ErrorAlert from '../components/ErrorAlert'
import Loading from '../components/Loading'
import Pager from '../components/Pager'
import TicketFilters from '../components/TicketFilters'
import TicketTable from '../components/TicketTable'
import { readPage } from '../paging'
import { readTicketFilters } from '../ticketFilters'

const isMissing = (error: unknown) => error instanceof ApiError && [400, 404].includes(error.status)

function TicketListPage() {
  const { projectId = '' } = useParams()

  return <ProjectTickets key={projectId} projectId={projectId} />
}

function ProjectTickets({ projectId }: { projectId: string }) {
  const [search] = useSearchParams()
  const showCustomer = hasRole(useCurrentUser(), RoleType.Agent)
  const filters = readTicketFilters(search)
  const isFiltered = filters.status !== undefined || filters.priority !== undefined

  const project = useQuery(projectQuery(projectId))
  const tickets = useQuery(projectTicketsQuery(projectId, { page: readPage(search), ...filters }))

  if (isMissing(project.error)) return <ProjectNotFound />
  if (!project.data) {
    return project.error ? <ErrorAlert error={project.error} onRetry={() => project.refetch()} /> : <Loading />
  }

  return (
    <>
      <Typography variant="h4" component="h1" noWrap title={project.data.name} gutterBottom>
        {project.data.name}
      </Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2, mb: 2 }}>
        <TicketFilters />
        {tickets.data && (
          <Typography variant="body2" color="textSecondary">
            {tickets.data.totalCount} {tickets.data.totalCount === 1 ? 'ticket' : 'tickets'}
          </Typography>
        )}
        <Button component={Link} to={`/projects/${projectId}/tickets/new`} variant="contained" sx={{ ml: 'auto' }}>
          New ticket
        </Button>
      </Box>
      {!tickets.data && !tickets.error && <Loading />}
      {!tickets.data && tickets.error && <ErrorAlert error={tickets.error} onRetry={() => tickets.refetch()} />}
      {tickets.data?.totalCount === 0 && (
        <Typography>{isFiltered ? 'No tickets match these filters.' : 'There are no tickets yet.'}</Typography>
      )}
      {tickets.data && tickets.data.items.length > 0 && (
        <TicketTable tickets={tickets.data.items} showCustomer={showCustomer} dimmed={tickets.isPlaceholderData} />
      )}
      {tickets.data && <Pager totalPages={tickets.data.totalPages} />}
    </>
  )
}

function ProjectNotFound() {
  return (
    <>
      <Typography variant="h4" component="h1" gutterBottom>
        Project not found
      </Typography>
      <Button component={Link} to="/projects" variant="contained">
        Go to projects
      </Button>
    </>
  )
}

export default TicketListPage
