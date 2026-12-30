import { Alert, Button, Stack, Typography } from '@mui/material'
import { useResendConfirmation } from '../api/auth'
import ErrorAlert from './ErrorAlert'

interface CheckEmailProps {
  email: string
  onLogin: () => void
}

function CheckEmail({ email, onLogin }: CheckEmailProps) {
  const resend = useResendConfirmation()

  return (
    <Stack spacing={2}>
      <Typography variant="h6" component="h1">
        Check your email
      </Typography>
      <Typography sx={{ overflowWrap: 'anywhere' }}>
        We sent a link to <strong>{email}</strong>. Open it to confirm your email, then log in.
      </Typography>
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

export default CheckEmail
