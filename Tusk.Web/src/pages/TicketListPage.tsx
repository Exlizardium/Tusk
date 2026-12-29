import { Button, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams, useSearchParams } from 'react-router'
import { ApiError } from '../api/ApiError'
import { hasRole, useCurrentUser } from '../api/auth'
import { RoleType } from '../api/enums'
import { projectQuery } from '../api/projects'
import { projectTicketsQuery } from '../api/tickets'
import ErrorAlert from '../components/ErrorAlert'
import Loading from '../components/Loading'
import TicketList from '../components/TicketList'
import { readPage } from '../paging'
import { readTicketFilters } from '../ticketFilters'
import { readTicketSort } from '../ticketSort'

const isMissing = (error: unknown) => error instanceof ApiError && [400, 404].includes(error.status)

function TicketListPage() {
  const { projectId = '' } = useParams()

  return <ProjectTickets key={projectId} projectId={projectId} />
}

function ProjectTickets({ projectId }: { projectId: string }) {
  const [search] = useSearchParams()
  const isStaff = hasRole(useCurrentUser(), RoleType.Agent)

  const project = useQuery(projectQuery(projectId))
  const tickets = useQuery(
    projectTicketsQuery(projectId, { page: readPage(search), sort: readTicketSort(search), ...readTicketFilters(search) }),
  )

  if (isMissing(project.error)) return <ProjectNotFound />
  if (!project.data) {
    return project.error ? <ErrorAlert error={project.error} onRetry={() => project.refetch()} /> : <Loading />
  }

  return (
    <>
      <Typography variant="h4" component="h1" noWrap title={project.data.name} gutterBottom>
        {project.data.name}
      </Typography>
      <TicketList
        tickets={tickets}
        columns={isStaff ? ['customer', 'assignee'] : ['assignee']}
        emptyText="There are no tickets yet."
        action={
          <Button component={Link} to={`/projects/${projectId}/tickets/new`} variant="contained">
            New ticket
          </Button>
        }
      />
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
