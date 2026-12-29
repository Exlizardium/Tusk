import { Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { myTicketsQuery } from '../api/tickets'
import TicketList from '../components/TicketList'
import { readPage } from '../paging'
import { readTicketFilters } from '../ticketFilters'
import { readTicketSort } from '../ticketSort'

function MyTicketsPage() {
  const [search] = useSearchParams()
  const tickets = useQuery(
    myTicketsQuery({ page: readPage(search), sort: readTicketSort(search), ...readTicketFilters(search) }),
  )

  return (
    <>
      <Typography variant="h4" component="h1" gutterBottom>
        My tickets
      </Typography>
      <TicketList
        tickets={tickets}
        columns={['project', 'assignee']}
        emptyText="You haven't created any tickets yet."
      />
    </>
  )
}

export default MyTicketsPage
