import { Typography } from '@mui/material'
import { useParams } from 'react-router'

function TicketDetailPage() {
  const { projectId, ticketId } = useParams()

  return (
    <Typography variant="h4">
      Ticket {ticketId} in project {projectId}
    </Typography>
  )
}

export default TicketDetailPage
