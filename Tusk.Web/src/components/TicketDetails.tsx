import { Box, Link as MuiLink, Typography } from '@mui/material'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ticketCloseReasonLabels, ticketPriorityLabels, ticketStatusLabels } from '../api/enums'
import type { TicketDto } from '../api/types'
import { formatDateTime } from '../format'

interface TicketDetailsProps {
  ticket: TicketDto
}

function TicketDetails({ ticket }: TicketDetailsProps) {
  return (
    <Box component="dl" sx={{ m: 0, display: 'grid', gap: 1.5, overflowWrap: 'anywhere' }}>
      <Detail label="Status">{ticketStatusLabels[ticket.status]}</Detail>
      <Detail label="Priority">{ticketPriorityLabels[ticket.priority]}</Detail>
      <Detail label="Project">
        <MuiLink component={Link} to={`/projects/${ticket.projectId}/tickets`} underline="hover">
          {ticket.projectName}
        </MuiLink>
      </Detail>
      <Detail label="Customer">{ticket.customerName}</Detail>
      <Detail label="Assigned to">{ticket.assignedToName ?? 'Unassigned'}</Detail>
      <Detail label="Created">{formatDateTime(ticket.createdAt)}</Detail>
      {ticket.updatedAt && <Detail label="Updated">{formatDateTime(ticket.updatedAt)}</Detail>}
      {ticket.closedAt && (
        <>
          <Detail label="Closed">{formatDateTime(ticket.closedAt)}</Detail>
          <Detail label="Closed by">{ticket.closedByName ?? 'Unknown'}</Detail>
          <Detail label="Reason">
            {ticket.closeReason === null ? 'Not given' : ticketCloseReasonLabels[ticket.closeReason]}
          </Detail>
        </>
      )}
    </Box>
  )
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box>
      <Typography component="dt" variant="caption" color="textSecondary">
        {label}
      </Typography>
      <Typography component="dd" variant="body2" sx={{ m: 0 }}>
        {children}
      </Typography>
    </Box>
  )
}

export default TicketDetails
