import {
  Box,
  Link as MuiLink,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
  Typography,
  type SxProps,
} from '@mui/material'
import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import type { TicketSortColumn } from '../api/enums'
import type { TicketDto } from '../api/types'
import { formatDate } from '../format'
import { ticketPath } from '../ticketPath'
import type { TicketSort } from '../ticketSort'
import { LabelChips } from './LabelChips'
import { PriorityLabel, StatusLabel } from './TicketLabels'

export type OptionalTicketColumn = 'project' | 'customer' | 'assignee'

interface TicketTableProps {
  tickets: TicketDto[]
  columns: OptionalTicketColumn[]
  sort: TicketSort
  onSort: (column: TicketSortColumn) => void
  dimmed: boolean
  rowAction?: (ticket: TicketDto) => ReactNode
}

const wideOnlySx = { display: { xs: 'none', md: 'table-cell' } }
const widestOnlySx = { display: { xs: 'none', lg: 'table-cell' } }

const labelCellSx = { px: { xs: 0.5, sm: 2 } }

const rowActionSx = {
  '& [data-row-action]': { opacity: 0 },
  '&:hover [data-row-action], &:focus-within [data-row-action]': { opacity: 1 },
  '@media (hover: none)': { '& [data-row-action]': { opacity: 1 } },
}

function TicketTable({ tickets, columns, sort, onSort, dimmed, rowAction }: TicketTableProps) {
  const navigate = useNavigate()
  const showProject = columns.includes('project')
  const showCustomer = columns.includes('customer')
  const showAssignee = columns.includes('assignee')
  const customerSx = showProject && (showAssignee || rowAction) ? widestOnlySx : wideOnlySx
  const nameWidth = rowAction ? { md: 130, lg: 160 } : 160

  const sortHeader = (column: TicketSortColumn, label: string, sx?: SxProps) => (
    <SortHeader column={column} label={label} sort={sort} onSort={onSort} sx={sx} />
  )

  return (
    <TableContainer component={Paper} sx={{ opacity: dimmed ? 0.6 : 1 }}>
      <Table sx={{ tableLayout: 'fixed' }}>
        <TableHead>
          <TableRow>
            {sortHeader('title', 'Title')}
            {sortHeader('status', 'Status', { ...labelCellSx, width: { xs: 84, sm: 136 } })}
            {sortHeader('priority', 'Priority', { ...labelCellSx, width: { xs: 90, sm: 120 } })}
            {showProject && sortHeader('project', 'Project', { ...wideOnlySx, width: nameWidth })}
            {showCustomer && sortHeader('customer', 'Customer', { ...customerSx, width: nameWidth })}
            {showAssignee && sortHeader('assignedTo', 'Assigned to', { ...wideOnlySx, width: nameWidth })}
            {sortHeader('created', 'Created', { ...wideOnlySx, width: 140 })}
            {rowAction && <TableCell sx={{ ...wideOnlySx, width: 90 }} />}
          </TableRow>
        </TableHead>
        <TableBody>
          {tickets.map((ticket) => (
            <TableRow
              key={ticket.id}
              hover
              onClick={() => navigate(ticketPath(ticket))}
              sx={{ cursor: 'pointer', ...rowActionSx }}
            >
              <TableCell>
                <Typography variant="body2" noWrap title={ticket.title}>
                  <MuiLink
                    component={Link}
                    to={ticketPath(ticket)}
                    underline="hover"
                    onClick={(event) => event.stopPropagation()}
                  >
                    {ticket.title}
                  </MuiLink>
                </Typography>
                {ticket.labels.length > 0 && (
                  <Box sx={{ mt: 0.5 }}>
                    <LabelChips labels={ticket.labels} />
                  </Box>
                )}
              </TableCell>
              <TableCell sx={{ ...labelCellSx, '& svg': { display: { xs: 'none', sm: 'block' } } }}>
                <StatusLabel status={ticket.status} />
              </TableCell>
              <TableCell sx={labelCellSx}>
                <PriorityLabel priority={ticket.priority} />
              </TableCell>
              {showProject && (
                <TableCell sx={wideOnlySx}>
                  <Typography variant="body2" noWrap title={ticket.projectName}>
                    {ticket.projectName}
                  </Typography>
                </TableCell>
              )}
              {showCustomer && (
                <TableCell sx={customerSx}>
                  <Typography variant="body2" noWrap title={ticket.customerName}>
                    {ticket.customerName}
                  </Typography>
                </TableCell>
              )}
              {showAssignee && (
                <TableCell sx={wideOnlySx}>
                  {ticket.assignedToName ? (
                    <Typography variant="body2" noWrap title={ticket.assignedToName}>
                      {ticket.assignedToName}
                    </Typography>
                  ) : (
                    <Typography variant="body2" color="textSecondary">
                      Unassigned
                    </Typography>
                  )}
                </TableCell>
              )}
              <TableCell sx={wideOnlySx}>{formatDate(ticket.createdAt)}</TableCell>
              {rowAction && (
                <TableCell data-row-action sx={{ ...wideOnlySx, py: 0, px: 1 }}>
                  {rowAction(ticket)}
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  )
}

interface SortHeaderProps {
  column: TicketSortColumn
  label: string
  sort: TicketSort
  onSort: (column: TicketSortColumn) => void
  sx?: SxProps
}

function SortHeader({ column, label, sort, onSort, sx }: SortHeaderProps) {
  const active = sort.column === column
  const direction = active && sort.descending ? 'desc' : 'asc'

  return (
    <TableCell sortDirection={active && direction} sx={sx}>
      <TableSortLabel
        active={active}
        direction={direction}
        onClick={() => onSort(column)}
        sx={{ whiteSpace: 'nowrap', '& .MuiTableSortLabel-icon': { mr: 0 } }}
      >
        {label}
      </TableSortLabel>
    </TableCell>
  )
}

export default TicketTable
