import EditIcon from '@mui/icons-material/Edit'
import { Box, IconButton, Typography } from '@mui/material'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useParams } from 'react-router'
import { ApiError, isMissing } from '../api/ApiError'
import { hasRole, useCurrentUser } from '../api/auth'
import { RoleType } from '../api/enums'
import { ticketQuery, useUpdateTicketContent } from '../api/tickets'
import type { TicketDto } from '../api/types'
import AttachmentList from '../components/AttachmentList'
import CloseOrReopenTicket from '../components/CloseOrReopenTicket'
import ErrorAlert from '../components/ErrorAlert'
import FormattedText from '../components/FormattedText'
import Loading from '../components/Loading'
import MessagePage from '../components/MessagePage'
import PageContainer from '../components/PageContainer'
import ReleaseTicket from '../components/ReleaseTicket'
import SidePanel from '../components/SidePanel'
import TicketDetails from '../components/TicketDetails'
import TicketForm from '../components/TicketForm'
import TicketMessages from '../components/TicketMessages'
import UnsavedChangesGuard from '../components/UnsavedChangesGuard'
import { normalizeMarkdown } from '../markdown'

const CONFLICT_MESSAGE =
  "Someone else changed this ticket while you were editing, so your changes weren't saved. " +
  'Copy anything you want to keep, then press Cancel to see the latest version.'

const hasStatus = (error: unknown, status: number) => error instanceof ApiError && error.status === status

const isTicket = (body: unknown): body is TicketDto =>
  typeof body === 'object' && body !== null && 'version' in body && 'attachments' in body

const attachmentIdsOf = ({ attachments }: TicketDto) => attachments.map(({ id }) => id).join()

const hasSameContent = (a: TicketDto, b: TicketDto) =>
  a.title === b.title && a.description === b.description && attachmentIdsOf(a) === attachmentIdsOf(b)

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

  const { id, title, description, customerId, attachments } = ticket.data
  const isStaff = hasRole(user, RoleType.Agent)
  const canEdit = user?.id === customerId || isStaff

  return (
    <UnsavedChangesGuard>
      <SidePanel
        name="details"
        storageKey="tusk.detailsPanel"
        panel={<TicketDetails ticket={ticket.data} canManage={isStaff && !editedTicket} />}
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
                  <EditIcon fontSize="small" />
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
        <TicketMessages ticketId={id} />
      </SidePanel>
    </UnsavedChangesGuard>
  )
}

function EditTicket({ ticket, onDone }: { ticket: TicketDto; onDone: () => void }) {
  const queryClient = useQueryClient()
  const { queryKey } = ticketQuery(String(ticket.projectId), String(ticket.id))
  const description = normalizeMarkdown(ticket.description ?? '')
  const updateContent = useUpdateTicketContent(String(ticket.projectId), String(ticket.id))

  const save = async (
    title: string,
    description: string | null,
    attachmentIds: string[],
    version = ticket.version,
  ): Promise<void> => {
    const hasSameFiles = attachmentIds.join() === attachmentIdsOf(ticket)
    if (title === ticket.title && description === ticket.description && hasSameFiles) return
    try {
      await updateContent.mutateAsync({ title, description, version, attachmentIds })
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 409) throw error
      const latest = error.body
      if (isTicket(latest) && latest.version > version && hasSameContent(latest, ticket)) {
        return save(title, description, attachmentIds, latest.version)
      }
      void queryClient.invalidateQueries({ queryKey })
      throw new ApiError(409, CONFLICT_MESSAGE, { cause: error })
    }
  }

  return (
    <Box>
      <Typography variant="h5" component="h1" sx={{ mb: 2 }}>
        Edit ticket
      </Typography>
      <TicketForm
        defaultValues={{ title: ticket.title, description, priority: ticket.priority }}
        attachments={ticket.attachments}
        descriptionRows={8}
        submitLabel="Save"
        onCancel={onDone}
        onSubmit={async (values, attachmentIds) => {
          const newDescription = values.description === description ? ticket.description : values.description || null
          await save(values.title, newDescription, attachmentIds)
          onDone()
        }}
      />
    </Box>
  )
}

export default TicketDetailPage
