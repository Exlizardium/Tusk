import { Alert, Button, Stack, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { Link, useLocation } from 'react-router'
import { isMissing } from '../api/ApiError'
import { confirmEmailQuery } from '../api/auth'
import ErrorAlert from '../components/ErrorAlert'
import Loading from '../components/Loading'

function ConfirmEmailPage() {
  const values = new URLSearchParams(useLocation().hash.slice(1))
  const { isPending, error, refetch } = useQuery(
    confirmEmailQuery({ userId: values.get('userId') ?? '', token: values.get('token') ?? '' }),
  )

  if (isPending) return <Loading />

  if (error && !isMissing(error)) return <ErrorAlert error={error} onRetry={() => refetch()} />

  return (
    <Stack spacing={2}>
      <Typography variant="h6" component="h1">
        Confirm your email
      </Typography>
      {error ? (
        <Alert severity="warning">This link doesn't work anymore. Log in to get a new one.</Alert>
      ) : (
        <Alert severity="success">Your email is confirmed. You can log in now.</Alert>
      )}
      <Button component={Link} to="/login" variant="contained">
        Log in
      </Button>
    </Stack>
  )
}

export default ConfirmEmailPage
