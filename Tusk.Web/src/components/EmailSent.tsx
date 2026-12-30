import { Alert, Button, Stack, Typography } from '@mui/material'
import type { UseMutationResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import ErrorAlert from './ErrorAlert'

interface EmailSentProps {
  email: string
  resend: UseMutationResult<void, Error, { email: string }>
  onLogin: () => void
  children: ReactNode
}

function EmailSent({ email, resend, onLogin, children }: EmailSentProps) {
  return (
    <Stack spacing={2}>
      <Typography variant="h6" component="h1">
        Check your email
      </Typography>
      <Typography sx={{ overflowWrap: 'anywhere' }}>{children}</Typography>
      <Typography variant="body2" color="text.secondary">
        Can't find it? Check your spam folder, or send it again.
      </Typography>
      {resend.isSuccess && <Alert severity="success">Sent. It can take a minute to arrive.</Alert>}
      {resend.isError && <ErrorAlert error={resend.error} />}
      <Button variant="contained" onClick={onLogin}>
        Log in
      </Button>
      <Button onClick={() => resend.mutate({ email })} loading={resend.isPending}>
        Send again
      </Button>
    </Stack>
  )
}

export default EmailSent
