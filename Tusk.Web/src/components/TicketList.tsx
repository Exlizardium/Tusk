import { Box, Typography } from '@mui/material'
import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import type { PagedResultDto, TicketDto } from '../api/types'
import { readTicketFilters } from '../ticketFilters'
import ErrorAlert from './ErrorAlert'
import Loading from './Loading'
import Pager from './Pager'
import TicketFilters from './TicketFilters'
import TicketTable, { type OptionalTicketColumn } from './TicketTable'

interface TicketListProps {
  tickets: UseQueryResult<PagedResultDto<TicketDto>>
  columns: OptionalTicketColumn[]
  emptyText: string
  action?: ReactNode
}

function TicketList({ tickets, columns, emptyText, action }: TicketListProps) {
  const [search] = useSearchParams()
  const { status, priority } = readTicketFilters(search)
  const isFiltered = status !== undefined || priority !== undefined

  return (
    <>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2, mb: 2 }}>
        <TicketFilters />
        {tickets.data && (
          <Typography variant="body2" color="textSecondary">
            {tickets.data.totalCount} {tickets.data.totalCount === 1 ? 'ticket' : 'tickets'}
          </Typography>
        )}
        {action && <Box sx={{ ml: 'auto' }}>{action}</Box>}
      </Box>
      {!tickets.data && !tickets.error && <Loading />}
      {!tickets.data && tickets.error && <ErrorAlert error={tickets.error} onRetry={() => tickets.refetch()} />}
      {tickets.data?.totalCount === 0 && (
        <Typography>{isFiltered ? 'No tickets match these filters.' : emptyText}</Typography>
      )}
      {tickets.data && tickets.data.items.length > 0 && (
        <TicketTable tickets={tickets.data.items} columns={columns} dimmed={tickets.isPlaceholderData} />
      )}
      {tickets.data && <Pager totalPages={tickets.data.totalPages} />}
    </>
  )
}

export default TicketList
