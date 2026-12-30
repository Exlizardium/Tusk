import { Alert, Button, Stack, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { Link, useLocation } from 'react-router'
import { isMissing } from '../api/ApiError'
import { confirmNewEmailQuery } from '../api/profile'
import ErrorAlert from '../components/ErrorAlert'
import Loading from '../components/Loading'

function ConfirmNewEmailPage() {
  const values = new URLSearchParams(useLocation().hash.slice(1))
  const email = values.get('email') ?? ''
  const { isPending, error, refetch } = useQuery(
    confirmNewEmailQuery({ userId: values.get('userId') ?? '', email, token: values.get('token') ?? '' }),
  )

  if (isPending) return <Loading />

  if (error && !isMissing(error)) return <ErrorAlert error={error} onRetry={() => refetch()} />

  return (
    <Stack spacing={2}>
      <Typography variant="h6" component="h1">
        Confirm your new email
      </Typography>
      {error ? (
        <Alert severity="warning">
          This link was already used or has expired. Your profile page shows which email is in use.
        </Alert>
      ) : (
        <Alert severity="success" sx={{ overflowWrap: 'anywhere' }}>
          Your email is now <strong>{email}</strong>. Use it to log in from now on.
        </Alert>
      )}
      <Button component={Link} to="/profile" variant="contained">
        Go to your profile
      </Button>
    </Stack>
  )
}

export default ConfirmNewEmailPage
