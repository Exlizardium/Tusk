import { Box, Tab, Tabs } from '@mui/material'
import { useId, useState } from 'react'
import type { TicketDto } from '../api/types'
import TicketHistory from './TicketHistory'
import TicketMessages from './TicketMessages'

interface TicketActivityProps {
  ticket: TicketDto
  showHistory: boolean
}

const panelSx = { flexDirection: 'column', flex: '1 1 0', minHeight: 0 }

function TicketActivity({ ticket, showHistory }: TicketActivityProps) {
  const id = useId()
  const [tab, setTab] = useState<'messages' | 'history'>('messages')
  const isHistoryOpen = showHistory && tab === 'history'

  const tabProps = (name: string) => ({ id: `${id}-${name}`, 'aria-controls': `${id}-${name}-panel` })
  const panelProps = (name: string) =>
    showHistory ? { role: 'tabpanel', id: `${id}-${name}-panel`, 'aria-labelledby': `${id}-${name}` } : {}

  return (
    <Box
      sx={{
        order: { xs: 1, md: 0 },
        display: 'flex',
        flexDirection: 'column',
        flex: { md: '1 1 0' },
        height: { xs: '75dvh', md: 'auto' },
        minHeight: 0,
        borderTop: showHistory ? 0 : 1,
        borderColor: 'divider',
      }}
    >
      {showHistory && (
        <Tabs
          aria-label="Ticket activity"
          value={tab}
          onChange={(_, value: typeof tab) => setTab(value)}
          sx={{ flexShrink: 0, borderBottom: 1, borderColor: 'divider' }}
        >
          <Tab label="Messages" value="messages" {...tabProps('messages')} />
          <Tab label="History" value="history" {...tabProps('history')} />
        </Tabs>
      )}
      <Box {...panelProps('messages')} sx={{ ...panelSx, display: isHistoryOpen ? 'none' : 'flex' }}>
        <TicketMessages ticketId={ticket.id} />
      </Box>
      {showHistory && (
        <Box {...panelProps('history')} sx={{ ...panelSx, display: isHistoryOpen ? 'flex' : 'none' }}>
          {isHistoryOpen && <TicketHistory ticket={ticket} />}
        </Box>
      )}
    </Box>
  )
}

export default TicketActivity
