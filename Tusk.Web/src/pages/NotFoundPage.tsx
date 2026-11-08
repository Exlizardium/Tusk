import { Button, Typography } from '@mui/material'
import { Link } from 'react-router'

function NotFoundPage() {
  return (
    <>
      <Typography variant="h4" gutterBottom>
        Page not found
      </Typography>
      <Button component={Link} to="/" variant="contained">
        Go to projects
      </Button>
    </>
  )
}

export default NotFoundPage
