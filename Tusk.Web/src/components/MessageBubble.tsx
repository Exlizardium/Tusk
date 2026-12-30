import { Box, IconButton, Typography } from '@mui/material'
import { useState } from 'react'
import { useDeleteComment, useUpdateComment } from '../api/comments'
import type { CommentDto } from '../api/types'
import { formatDateTime } from '../format'
import { normalizeMarkdown } from '../markdown'
import AttachmentList from './AttachmentList'
import CaveIcon from './CaveIcon'
import ConfirmDialog from './ConfirmDialog'
import FormattedText from './FormattedText'
import MessageForm from './MessageForm'

interface MessageBubbleProps {
  comment: CommentDto
  isMine: boolean
  canDelete: boolean
}

const smallIcon = { fontSize: 16 }

function MessageBubble({ comment, isMine, canDelete }: MessageBubbleProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const updateComment = useUpdateComment(comment.ticketId, comment.id)
  const deleteComment = useDeleteComment(comment.ticketId, comment.id)

  const save = async (message: string) => {
    if (message !== normalizeMarkdown(comment.message)) await updateComment.mutateAsync({ message })
    setIsEditing(false)
  }

  const askToDelete = () => {
    deleteComment.reset()
    setIsDeleting(true)
  }

  return (
    <Box
      component="li"
      data-mine={isMine}
      sx={{
        alignSelf: isMine ? 'flex-end' : 'flex-start',
        width: isEditing ? '100%' : 'auto',
        maxWidth: 'min(85%, 640px)',
      }}
    >
      <Box
        sx={{
          px: 1.5,
          py: 1,
          borderRadius: 3,
          [isMine ? 'borderBottomRightRadius' : 'borderBottomLeftRadius']: 4,
          border: 1,
          borderColor: isMine ? 'transparent' : 'divider',
          bgcolor: isMine ? 'message.own' : 'background.paper',
        }}
      >
        {!isMine && (
          <Typography variant="subtitle2" component="p">
            {comment.userName}
          </Typography>
        )}
        {isEditing ? (
          <MessageForm
            label="Edit your message"
            message={normalizeMarkdown(comment.message)}
            canBeEmpty={comment.attachments.length > 0}
            onSubmit={save}
            onCancel={() => setIsEditing(false)}
          />
        ) : (
          comment.message && <FormattedText markdown={comment.message} variant="body2" />
        )}
        <AttachmentList attachments={comment.attachments} />
      </Box>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: isMine ? 'flex-end' : 'flex-start',
          gap: 0.5,
          px: 1,
          minHeight: 24,
        }}
      >
        <Typography variant="caption" color="textSecondary">
          {formatDateTime(comment.createdAt)}
          {comment.updatedAt && ' (edited)'}
        </Typography>
        {isMine && !isEditing && (
          <IconButton size="small" aria-label="Edit message" onClick={() => setIsEditing(true)}>
            <CaveIcon name="stick" sx={smallIcon} />
          </IconButton>
        )}
        {canDelete && !isEditing && (
          <IconButton size="small" aria-label="Delete message" onClick={askToDelete}>
            <CaveIcon name="cross" sx={smallIcon} />
          </IconButton>
        )}
      </Box>
      <ConfirmDialog
        open={isDeleting}
        title="Delete this message?"
        text="It will be gone for everyone, and you can't get it back."
        keepLabel="Keep it"
        confirmLabel="Delete"
        error={deleteComment.error}
        loading={deleteComment.isPending}
        onKeep={() => setIsDeleting(false)}
        onConfirm={() => deleteComment.mutate(undefined, { onSuccess: () => setIsDeleting(false) })}
      />
    </Box>
  )
}

export default MessageBubble
