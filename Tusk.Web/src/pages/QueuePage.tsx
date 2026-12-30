import { Alert, Button, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { useNavigate, useSearchParams } from 'react-router'
import { errorMessage } from '../api/ApiError'
import { TicketStatus } from '../api/enums'
import { queueQuery, useTicketAction } from '../api/tickets'
import type { TicketDto } from '../api/types'
import TicketList from '../components/TicketList'
import { readPage } from '../paging'
import { NOT_CLOSED, UNASSIGNED, readTicketFilters, type TicketFilterValues } from '../ticketFilters'
import { ticketPath } from '../ticketPath'
import { OLDEST_FIRST, readTicketSort } from '../ticketSort'

const filterDefaults: TicketFilterValues = { status: NOT_CLOSED, assignedTo: UNASSIGNED, label: undefined }

function QueuePage() {
  const [search] = useSearchParams()
  const filters = readTicketFilters(search, filterDefaults)
  const tickets = useQuery(queueQuery({ page: readPage(search), sort: readTicketSort(search), ...filters }))
  const navigate = useNavigate()
  const { mutate, error, isPending, variables } = useTicketAction()

  const takeButton = (ticket: TicketDto) =>
    ticket.assignedToId === null &&
    ticket.status !== TicketStatus.Closed && (
      <Button
        size="small"
        variant="outlined"
        aria-label={`Take ${ticket.title}`}
        loading={isPending && variables.ticket.id === ticket.id}
        disabled={isPending}
        onClick={(event) => {
          event.stopPropagation()
          mutate({ ticket, action: 'take' }, { onSuccess: () => navigate(ticketPath(ticket)) })
        }}
      >
        Take
      </Button>
    )

  return (
    <>
      <Typography variant="h4" component="h1" gutterBottom>
        Queue
      </Typography>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {errorMessage(error)}
        </Alert>
      )}
      <TicketList
        tickets={tickets}
        columns={filters.assignedTo === UNASSIGNED ? ['project', 'customer'] : ['project', 'customer', 'assignee']}
        emptyText="No tickets are waiting. Nice work!"
        filterDefaults={filterDefaults}
        defaultSort={OLDEST_FIRST}
        rowAction={takeButton}
      />
    </>
  )
}

export default QueuePage
