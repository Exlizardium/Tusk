import { Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { assignedTicketsQuery } from '../api/tickets'
import TicketList from '../components/TicketList'
import { readPage } from '../paging'
import { readTicketFilters, type TicketFilterValues } from '../ticketFilters'
import { readTicketSort } from '../ticketSort'

const filterDefaults: TicketFilterValues = { label: undefined }

function AssignedTicketsPage() {
  const [search] = useSearchParams()
  const tickets = useQuery(
    assignedTicketsQuery({
      page: readPage(search),
      sort: readTicketSort(search),
      ...readTicketFilters(search, filterDefaults),
    }),
  )

  return (
    <>
      <Typography variant="h4" component="h1" gutterBottom>
        Assigned to me
      </Typography>
      <TicketList
        tickets={tickets}
        columns={['project', 'customer']}
        emptyText="No tickets are assigned to you."
        filterDefaults={filterDefaults}
      />
    </>
  )
}

export default AssignedTicketsPage
