import { Box, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { useRef } from 'react'
import { hasRole, useCurrentUser } from '../api/auth'
import { commentsQuery, useCreateComment } from '../api/comments'
import { RoleType } from '../api/enums'
import ErrorAlert from './ErrorAlert'
import Loading from './Loading'
import MessageBubble from './MessageBubble'
import MessageForm from './MessageForm'

function TicketMessages({ ticketId }: { ticketId: number }) {
  const user = useCurrentUser()
  const comments = useQuery(commentsQuery(ticketId))
  const createComment = useCreateComment(ticketId)
  const scrollArea = useRef<HTMLDivElement>(null)

  const send = async (message: string, attachmentIds: string[]) => {
    await createComment.mutateAsync({ message, attachmentIds })
    if (scrollArea.current) scrollArea.current.scrollTop = 0
  }

  return (
    <Box
      sx={{
        order: { xs: 1, md: 0 },
        display: 'flex',
        flexDirection: 'column',
        flex: { md: '1 1 0' },
        height: { xs: '75dvh', md: 'auto' },
        minHeight: 0,
        borderTop: 1,
        borderColor: 'divider',
      }}
    >
      <Box
        ref={scrollArea}
        sx={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column-reverse' }}
      >
        {comments.data ? (
          <Box
            component="ul"
            aria-label="Messages"
            sx={{ listStyle: 'none', m: 0, p: 0, py: 2, pr: 1, display: 'flex', flexDirection: 'column', gap: 1 }}
          >
            {comments.data.map((comment) => {
              const isMine = comment.userId === user?.id
              return (
                <MessageBubble
                  key={comment.id}
                  comment={comment}
                  isMine={isMine}
                  canDelete={isMine || hasRole(user, RoleType.Admin)}
                />
              )
            })}
            {comments.data.length === 0 && (
              <Typography component="li" color="textSecondary" align="center">
                No messages yet.
              </Typography>
            )}
          </Box>
        ) : (
          <Box sx={{ my: 'auto' }}>
            {comments.error ? (
              <ErrorAlert error={comments.error} onRetry={() => comments.refetch()} />
            ) : (
              <Loading />
            )}
          </Box>
        )}
      </Box>
      <MessageForm label="Write a message" acceptsFiles onSubmit={send} />
    </Box>
  )
}

export default TicketMessages
