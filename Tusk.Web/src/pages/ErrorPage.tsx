import { Box, Button, Typography } from '@mui/material'
import { isRouteErrorResponse, useRouteError } from 'react-router'
import { ApiError } from '../api/ApiError'

function ErrorPage() {
  const error = useRouteError()

  const title = isRouteErrorResponse(error) ? `${error.status} ${error.statusText}` : 'Something went wrong'

  return (
    <Box component="main" sx={{ p: 3 }}>
      <Typography variant="h4" gutterBottom>
        {title}
      </Typography>
      {error instanceof ApiError && <Typography sx={{ mb: 2 }}>{error.message}</Typography>}
      <Button href="/" variant="contained">
        Go to projects
      </Button>
    </Box>
  )
}

export default ErrorPage
