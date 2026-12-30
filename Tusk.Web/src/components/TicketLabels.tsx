import { Box } from '@mui/material'
import type { ReactNode } from 'react'
import { TicketPriority, ticketPriorityLabels, TicketStatus, ticketStatusLabels } from '../api/enums'
import type { CaveIconName } from '../caveIcons'
import CaveIcon from './CaveIcon'

const statusIcons: Record<TicketStatus, CaveIconName> = {
  [TicketStatus.Open]: 'stone',
  [TicketStatus.InProgress]: 'flint',
  [TicketStatus.Closed]: 'tick',
}

const priorityIcons: Record<TicketPriority, { name: CaveIconName; color: string }> = {
  [TicketPriority.Low]: { name: 'ember', color: 'flame.low' },
  [TicketPriority.Medium]: { name: 'smallFire', color: 'flame.medium' },
  [TicketPriority.High]: { name: 'fire', color: 'flame.high' },
  [TicketPriority.Critical]: { name: 'bonfire', color: 'flame.critical' },
}

export function StatusLabel({ status }: { status: TicketStatus }) {
  return (
    <IconLabel icon={<CaveIcon name={statusIcons[status]} sx={{ fontSize: 20 }} />}>
      {ticketStatusLabels[status]}
    </IconLabel>
  )
}

export function PriorityLabel({ priority }: { priority: TicketPriority }) {
  const { name, color } = priorityIcons[priority]

  return (
    <IconLabel icon={<CaveIcon name={name} sx={{ fontSize: 20, color }} />}>{ticketPriorityLabels[priority]}</IconLabel>
  )
}

function IconLabel({ icon, children }: { icon: ReactNode; children: string }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, whiteSpace: 'nowrap' }}>
      {icon}
      <span>{children}</span>
    </Box>
  )
}
