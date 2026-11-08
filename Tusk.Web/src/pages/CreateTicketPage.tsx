import { Typography } from '@mui/material'
import { useParams } from 'react-router'

function CreateTicketPage() {
  const { projectId } = useParams()

  return <Typography variant="h4">New ticket in project {projectId}</Typography>
}

export default CreateTicketPage
