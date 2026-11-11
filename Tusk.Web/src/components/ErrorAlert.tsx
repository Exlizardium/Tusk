import { Alert, Button } from '@mui/material'
import { errorMessage } from '../api/ApiError'

interface ErrorAlertProps {
  error: unknown
  onRetry?: () => void
}

function ErrorAlert({ error, onRetry }: ErrorAlertProps) {
  return (
    <Alert
      severity="error"
      action={
        onRetry && (
          <Button color="inherit" size="small" onClick={onRetry}>
            Try again
          </Button>
        )
      }
    >
      {errorMessage(error)}
    </Alert>
  )
}

export default ErrorAlert
