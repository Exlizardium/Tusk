import { Box, IconButton, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useParams } from 'react-router'
import { ApiError, isMissing } from '../api/ApiError'
import { hasRole, useCurrentUser } from '../api/auth'
import { RoleType } from '../api/enums'
import { ticketQuery } from '../api/tickets'
import type { TicketDto } from '../api/types'
import AttachmentList from '../components/AttachmentList'
import CaveIcon from '../components/CaveIcon'
import CloseOrReopenTicket from '../components/CloseOrReopenTicket'
import EditTicket from '../components/EditTicket'
import ErrorAlert from '../components/ErrorAlert'
import FormattedText from '../components/FormattedText'
import Loading from '../components/Loading'
import MessagePage from '../components/MessagePage'
import PageContainer from '../components/PageContainer'
import ReleaseTicket from '../components/ReleaseTicket'
import SidePanel from '../components/SidePanel'
import TicketActivity from '../components/TicketActivity'
import TicketDetails from '../components/TicketDetails'
import UnsavedChangesGuard from '../components/UnsavedChangesGuard'

const hasStatus = (error: unknown, status: number) => error instanceof ApiError && error.status === status

function TicketDetailPage() {
  const { projectId = '', ticketId = '' } = useParams()

  return <Ticket key={`${projectId}/${ticketId}`} projectId={projectId} ticketId={ticketId} />
}

function Ticket({ projectId, ticketId }: { projectId: string; ticketId: string }) {
  const user = useCurrentUser()
  const ticket = useQuery(ticketQuery(projectId, ticketId))
  const [editedTicket, setEditedTicket] = useState<TicketDto | null>(null)

  if (!ticket.data || isMissing(ticket.error) || hasStatus(ticket.error, 403)) {
    return (
      <PageContainer>
        {isMissing(ticket.error) ? (
          <MessagePage title="Ticket not found" />
        ) : hasStatus(ticket.error, 403) ? (
          <MessagePage title="You can't open this ticket" />
        ) : ticket.error ? (
          <ErrorAlert error={ticket.error} onRetry={() => ticket.refetch()} />
        ) : (
          <Loading />
        )}
      </PageContainer>
    )
  }

  const { title, description, customerId, attachments } = ticket.data
  const isStaff = hasRole(user, RoleType.Agent)
  const canEdit = user?.id === customerId || isStaff

  return (
    <UnsavedChangesGuard>
      <SidePanel
        name="details"
        storageKey="tusk.detailsPanel"
        panel={<TicketDetails ticket={ticket.data} canManage={isStaff && !editedTicket} showLabels={isStaff} />}
        actions={
          canEdit &&
          !editedTicket && (
            <Box sx={{ display: 'grid', gap: 1 }}>
              {isStaff && <ReleaseTicket ticket={ticket.data} />}
              <CloseOrReopenTicket ticket={ticket.data} />
            </Box>
          )
        }
      >
        {editedTicket ? (
          <EditTicket ticket={editedTicket} onDone={() => setEditedTicket(null)} />
        ) : (
          <Box>
            <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, mb: 1 }}>
              <Typography variant="h5" component="h1" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                {title}
              </Typography>
              {canEdit && (
                <IconButton size="small" aria-label="Edit ticket" onClick={() => setEditedTicket(ticket.data)}>
                  <CaveIcon name="stick" fontSize="small" />
                </IconButton>
              )}
            </Box>
            {description || attachments.length > 0 ? (
              <Box sx={{ maxHeight: { md: '25vh' }, overflowY: { md: 'auto' } }}>
                {description && <FormattedText markdown={description} />}
                <AttachmentList attachments={attachments} />
              </Box>
            ) : (
              <Typography color="textSecondary">No description.</Typography>
            )}
          </Box>
        )}
        <TicketActivity ticket={ticket.data} showHistory={isStaff} />
      </SidePanel>
    </UnsavedChangesGuard>
  )
}

export default TicketDetailPage
