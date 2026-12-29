import {
  Link as MuiLink,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import { Link, useNavigate } from 'react-router'
import { ticketPriorityLabels, ticketStatusLabels } from '../api/enums'
import type { TicketDto } from '../api/types'
import { formatDate } from '../format'

export type OptionalTicketColumn = 'project' | 'customer' | 'assignee'

interface TicketTableProps {
  tickets: TicketDto[]
  columns: OptionalTicketColumn[]
  dimmed: boolean
}

const wideOnlySx = { display: { xs: 'none', md: 'table-cell' } }

const ticketPath = (ticket: TicketDto) => `/projects/${ticket.projectId}/tickets/${ticket.id}`

function TicketTable({ tickets, columns, dimmed }: TicketTableProps) {
  const navigate = useNavigate()
  const showProject = columns.includes('project')
  const showCustomer = columns.includes('customer')
  const showAssignee = columns.includes('assignee')

  return (
    <TableContainer component={Paper} sx={{ opacity: dimmed ? 0.6 : 1 }}>
      <Table sx={{ tableLayout: 'fixed' }}>
        <TableHead>
          <TableRow>
            <TableCell>Title</TableCell>
            <TableCell sx={{ width: 115 }}>Status</TableCell>
            <TableCell sx={{ width: 95 }}>Priority</TableCell>
            {showProject && <TableCell sx={{ ...wideOnlySx, width: 160 }}>Project</TableCell>}
            {showCustomer && <TableCell sx={{ ...wideOnlySx, width: 160 }}>Customer</TableCell>}
            {showAssignee && <TableCell sx={{ ...wideOnlySx, width: 160 }}>Assigned to</TableCell>}
            <TableCell sx={{ ...wideOnlySx, width: 140 }}>Created</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {tickets.map((ticket) => (
            <TableRow key={ticket.id} hover onClick={() => navigate(ticketPath(ticket))} sx={{ cursor: 'pointer' }}>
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
              </TableCell>
              <TableCell>{ticketStatusLabels[ticket.status]}</TableCell>
              <TableCell>{ticketPriorityLabels[ticket.priority]}</TableCell>
              {showProject && (
                <TableCell sx={wideOnlySx}>
                  <Typography variant="body2" noWrap title={ticket.projectName}>
                    {ticket.projectName}
                  </Typography>
                </TableCell>
              )}
              {showCustomer && (
                <TableCell sx={wideOnlySx}>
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
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  )
}

export default TicketTable
