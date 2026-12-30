import { Button, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams, useSearchParams } from 'react-router'
import { isMissing } from '../api/ApiError'
import { hasRole, useCurrentUser } from '../api/auth'
import { RoleType } from '../api/enums'
import { projectQuery } from '../api/projects'
import { projectTicketsQuery } from '../api/tickets'
import ErrorAlert from '../components/ErrorAlert'
import Loading from '../components/Loading'
import MessagePage from '../components/MessagePage'
import TicketList from '../components/TicketList'
import { readPage } from '../paging'
import { readTicketFilters, type TicketFilterValues } from '../ticketFilters'
import { readTicketSort } from '../ticketSort'

const staffFilters: TicketFilterValues = { assignedTo: undefined, label: undefined }

function TicketListPage() {
  const { projectId = '' } = useParams()

  return <ProjectTickets key={projectId} projectId={projectId} />
}

function ProjectTickets({ projectId }: { projectId: string }) {
  const [search] = useSearchParams()
  const isStaff = hasRole(useCurrentUser(), RoleType.Agent)
  const filterDefaults = isStaff ? staffFilters : {}

  const project = useQuery(projectQuery(projectId))
  const tickets = useQuery(
    projectTicketsQuery(projectId, {
      page: readPage(search),
      sort: readTicketSort(search),
      ...readTicketFilters(search, filterDefaults),
    }),
  )

  if (isMissing(project.error)) return <MessagePage title="Project not found" />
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
        filterDefaults={filterDefaults}
        action={
          <Button component={Link} to={`/projects/${projectId}/tickets/new`} variant="contained">
            New ticket
          </Button>
        }
      />
    </>
  )
}

export default TicketListPage
