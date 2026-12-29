import { Button, Typography } from '@mui/material'
import { Link } from 'react-router'

interface MessagePageProps {
  title: string
}

function MessagePage({ title }: MessagePageProps) {
  return (
    <>
      <Typography variant="h4" component="h1" gutterBottom>
        {title}
      </Typography>
      <Button component={Link} to="/projects" variant="contained">
        Go to projects
      </Button>
    </>
  )
}

export default MessagePage
