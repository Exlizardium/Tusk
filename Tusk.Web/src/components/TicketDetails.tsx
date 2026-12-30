import { Alert, Box, Link as MuiLink, MenuItem, Select, Typography } from '@mui/material'
import { useId, type ReactNode } from 'react'
import { Link } from 'react-router'
import { errorMessage } from '../api/ApiError'
import {
  ticketCloseReasonLabels,
  ticketPriorityValues,
  TicketStatus,
  ticketStatusValues,
} from '../api/enums'
import { useTicketAction } from '../api/tickets'
import type { TicketDto } from '../api/types'
import { formatDateTime } from '../format'
import AssigneeAction from './AssigneeAction'
import LabelPicker from './LabelPicker'
import { PriorityLabel, StatusLabel } from './TicketLabels'

interface TicketDetailsProps {
  ticket: TicketDto
  canManage: boolean
  showLabels: boolean
}

const selectableStatuses = ticketStatusValues.filter((status) => status !== TicketStatus.Closed)

function TicketDetails({ ticket, canManage, showLabels }: TicketDetailsProps) {
  const statusId = useId()
  const priorityId = useId()
  const { mutate, error, isPending, variables } = useTicketAction()
  const isClosed = ticket.status === TicketStatus.Closed
  const pending = isPending ? variables : undefined

  return (
    <Box component="dl" sx={{ m: 0, display: 'grid', gap: 1.5, overflowWrap: 'anywhere' }}>
      <Detail label="Status" labelId={statusId}>
        {canManage && !isClosed ? (
          <DetailSelect
            labelId={statusId}
            value={pending?.action === 'status' ? pending.body.status : ticket.status}
            values={selectableStatuses}
            renderLabel={(status) => <StatusLabel status={status} />}
            disabled={isPending}
            onChange={(status) => mutate({ ticket, action: 'status', body: { status } })}
          />
        ) : (
          <StatusLabel status={ticket.status} />
        )}
      </Detail>
      <Detail label="Priority" labelId={priorityId}>
        {canManage ? (
          <DetailSelect
            labelId={priorityId}
            value={pending?.action === 'priority' ? pending.body.priority : ticket.priority}
            values={ticketPriorityValues}
            renderLabel={(priority) => <PriorityLabel priority={priority} />}
            disabled={isPending}
            onChange={(priority) => mutate({ ticket, action: 'priority', body: { priority } })}
          />
        ) : (
          <PriorityLabel priority={ticket.priority} />
        )}
      </Detail>
      <Detail label="Assigned to">
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1 }}>
          {ticket.assignedToName ?? 'Unassigned'}
          {canManage && !isClosed && (
            <AssigneeAction ticket={ticket} isPending={isPending} onAction={(action) => mutate({ ticket, action })} />
          )}
        </Box>
      </Detail>
      {error && <Alert severity="error">{errorMessage(error)}</Alert>}
      {showLabels && (
        <Detail label="Labels">
          <LabelPicker ticket={ticket} canManage={canManage} />
        </Detail>
      )}
      <Detail label="Project">
        <MuiLink component={Link} to={`/projects/${ticket.projectId}/tickets`} underline="hover">
          {ticket.projectName}
        </MuiLink>
      </Detail>
      <Detail label="Customer">{ticket.customerName}</Detail>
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

function Detail({ label, labelId, children }: { label: string; labelId?: string; children: ReactNode }) {
  return (
    <Box>
      <Typography component="dt" id={labelId} variant="caption" color="textSecondary">
        {label}
      </Typography>
      <Typography component="dd" variant="body2" sx={{ m: 0, minWidth: 0 }}>
        {children}
      </Typography>
    </Box>
  )
}

interface DetailSelectProps<T extends number> {
  labelId: string
  value: T
  values: T[]
  renderLabel: (value: T) => ReactNode
  disabled: boolean
  onChange: (value: T) => void
}

function DetailSelect<T extends number>({ labelId, value, values, renderLabel, disabled, onChange }: DetailSelectProps<T>) {
  return (
    <Select
      fullWidth
      size="small"
      labelId={labelId}
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(Number(event.target.value) as T)}
      sx={{ mt: 0.5, fontSize: 'inherit' }}
    >
      {values.map((option) => (
        <MenuItem key={option} value={option}>
          {renderLabel(option)}
        </MenuItem>
      ))}
    </Select>
  )
}

export default TicketDetails
