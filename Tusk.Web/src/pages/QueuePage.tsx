import { Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { queueQuery } from '../api/tickets'
import TicketList from '../components/TicketList'
import { readPage } from '../paging'
import { NOT_CLOSED, readTicketFilters, type TicketFilterValues } from '../ticketFilters'
import { OLDEST_FIRST, readTicketSort } from '../ticketSort'

const filterDefaults: TicketFilterValues = { status: NOT_CLOSED, unassigned: true }

function QueuePage() {
  const [search] = useSearchParams()
  const filters = readTicketFilters(search, filterDefaults)
  const tickets = useQuery(queueQuery({ page: readPage(search), sort: readTicketSort(search), ...filters }))

  return (
    <>
      <Typography variant="h4" component="h1" gutterBottom>
        Queue
      </Typography>
      <TicketList
        tickets={tickets}
        columns={filters.unassigned ? ['project', 'customer'] : ['project', 'customer', 'assignee']}
        emptyText="No tickets are waiting. Nice work!"
        filterDefaults={filterDefaults}
        defaultSort={OLDEST_FIRST}
        reserveRowAction
      />
    </>
  )
}

export default QueuePage
