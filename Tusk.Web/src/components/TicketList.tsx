import { Box, Typography } from '@mui/material'
import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import type { PagedResultDto, TicketDto } from '../api/types'
import { readTicketFilters, type TicketFilterValues } from '../ticketFilters'
import { NEWEST_FIRST, readTicketSort, toggleSort, type TicketSort } from '../ticketSort'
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
  filterDefaults?: TicketFilterValues
  defaultSort?: TicketSort
  rowAction?: (ticket: TicketDto) => ReactNode
}

function TicketList({
  tickets,
  columns,
  emptyText,
  action,
  filterDefaults = {},
  defaultSort = NEWEST_FIRST,
  rowAction,
}: TicketListProps) {
  const [search, setSearch] = useSearchParams()
  const sort = readTicketSort(search) ?? defaultSort
  const filters = readTicketFilters(search, filterDefaults)
  const isFiltered =
    filters.status !== filterDefaults.status ||
    filters.priority !== filterDefaults.priority ||
    filters.assignedTo !== filterDefaults.assignedTo ||
    filters.label !== undefined

  return (
    <>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2, mb: 2 }}>
        <TicketFilters defaults={filterDefaults} />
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
        <TicketTable
          tickets={tickets.data.items}
          columns={columns}
          sort={sort}
          onSort={(column) => setSearch(toggleSort(search, column, sort, defaultSort))}
          dimmed={tickets.isPlaceholderData}
          rowAction={rowAction}
        />
      )}
      {tickets.data && <Pager totalPages={tickets.data.totalPages} />}
    </>
  )
}

export default TicketList
