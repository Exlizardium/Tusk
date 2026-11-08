import { Typography } from '@mui/material'
import { useParams } from 'react-router'

function TicketListPage() {
  const { projectId } = useParams()

  return <Typography variant="h4">Tickets in project {projectId}</Typography>
}

export default TicketListPage
