import { Alert, Box, Button } from '@mui/material'
import { useState } from 'react'
import { errorMessage } from '../api/ApiError'
import { TicketStatus } from '../api/enums'
import { useTicketAction } from '../api/tickets'
import type { TicketDto } from '../api/types'
import CloseTicketDialog from './CloseTicketDialog'

function CloseOrReopenTicket({ ticket }: { ticket: TicketDto }) {
  const [isClosing, setIsClosing] = useState(false)
  const reopenTicket = useTicketAction()
  const isClosed = ticket.status === TicketStatus.Closed

  const startClosing = () => {
    reopenTicket.reset()
    setIsClosing(true)
  }

  return (
    <Box sx={{ display: 'grid', gap: 1 }}>
      {reopenTicket.error && <Alert severity="error">{errorMessage(reopenTicket.error)}</Alert>}
      <Button
        fullWidth
        variant="outlined"
        loading={reopenTicket.isPending}
        onClick={() => (isClosed ? reopenTicket.mutate({ ticket, action: 'reopen' }) : startClosing())}
      >
        {isClosed ? 'Reopen ticket' : 'Close ticket'}
      </Button>
      {isClosing && <CloseTicketDialog ticket={ticket} onDone={() => setIsClosing(false)} />}
    </Box>
  )
}

export default CloseOrReopenTicket
