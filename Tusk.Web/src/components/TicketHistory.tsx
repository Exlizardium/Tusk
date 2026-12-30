import { Box, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { ticketHistoryQuery } from '../api/tickets'
import type { IsoDateString, TicketDto } from '../api/types'
import { formatDateTime } from '../format'
import { ticketChangeText } from '../ticketChangeText'
import ErrorAlert from './ErrorAlert'
import Loading from './Loading'

function TicketHistory({ ticket }: { ticket: TicketDto }) {
  const history = useQuery(ticketHistoryQuery(String(ticket.projectId), String(ticket.id)))

  if (!history.data) {
    return history.error ? <ErrorAlert error={history.error} onRetry={() => history.refetch()} /> : <Loading />
  }

  return (
    <Box sx={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column-reverse' }}>
      <Box
        component="ul"
        aria-label="History"
        sx={{ listStyle: 'none', m: 0, mb: 'auto', p: 0, py: 2, pr: 1, display: 'grid', gap: 1.5 }}
      >
        <Entry time={ticket.createdAt} name={ticket.customerName} text="created this ticket" />
        {history.data.map((change) => (
          <Entry key={change.id} time={change.createdAt} name={change.userName} text={ticketChangeText(change)} />
        ))}
      </Box>
    </Box>
  )
}

function Entry({ time, name, text }: { time: IsoDateString; name: string; text: string }) {
  return (
    <Box component="li" sx={{ overflowWrap: 'anywhere' }}>
      <Typography variant="body2">
        <strong>{name}</strong> {text}
      </Typography>
      <Typography variant="caption" color="textSecondary">
        {formatDateTime(time)}
      </Typography>
    </Box>
  )
}

export default TicketHistory
