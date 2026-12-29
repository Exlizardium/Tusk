import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  FormLabel,
  Radio,
  RadioGroup,
} from '@mui/material'
import { useId, useState } from 'react'
import { errorMessage } from '../api/ApiError'
import { ticketCloseReasonLabels, ticketCloseReasonValues, type TicketCloseReason } from '../api/enums'
import { useTicketAction } from '../api/tickets'
import type { TicketDto } from '../api/types'

function CloseTicketDialog({ ticket, onDone }: { ticket: TicketDto; onDone: () => void }) {
  const titleId = useId()
  const reasonId = useId()
  const [reason, setReason] = useState<TicketCloseReason | null>(null)
  const closeTicket = useTicketAction()

  return (
    <Dialog
      open
      fullWidth
      maxWidth="xs"
      onClose={() => !closeTicket.isPending && onDone()}
      aria-labelledby={titleId}
    >
      <DialogTitle id={titleId}>Close this ticket?</DialogTitle>
      <DialogContent>
        <FormControl>
          <FormLabel id={reasonId}>Reason</FormLabel>
          <RadioGroup
            aria-labelledby={reasonId}
            value={reason}
            onChange={(event) => setReason(Number(event.target.value) as TicketCloseReason)}
          >
            {ticketCloseReasonValues.map((value) => (
              <FormControlLabel
                key={value}
                value={value}
                control={<Radio size="small" />}
                label={ticketCloseReasonLabels[value]}
              />
            ))}
          </RadioGroup>
        </FormControl>
        {closeTicket.error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {errorMessage(closeTicket.error)}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onDone} disabled={closeTicket.isPending}>
          Cancel
        </Button>
        <Button
          variant="contained"
          disabled={reason === null}
          loading={closeTicket.isPending}
          onClick={() => reason !== null && closeTicket.mutate({ ticket, action: 'close', body: { reason } }, { onSuccess: onDone })}
        >
          Close ticket
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default CloseTicketDialog
