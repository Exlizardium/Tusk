import RemoveIcon from '@mui/icons-material/Close'
import FileIcon from '@mui/icons-material/InsertDriveFileOutlined'
import { Alert, Box, CircularProgress, IconButton, Typography } from '@mui/material'
import { attachmentUrl, isImage } from '../api/attachments'
import { formatFileSize } from '../format'
import type { AttachmentDraft, AttachmentDraftsState } from '../useAttachmentDrafts'

function AttachmentDrafts({ files, locked }: { files: AttachmentDraftsState; locked: boolean }) {
  const { drafts, problems, remove } = files
  if (drafts.length === 0 && problems.length === 0) return null

  return (
    <Box sx={{ display: 'grid', gap: 1, py: 1 }}>
      {problems.length > 0 && (
        <Alert severity="error">
          {problems.map((problem, index) => (
            <div key={index}>{problem}</div>
          ))}
        </Alert>
      )}
      {drafts.length > 0 && (
        <Box
          component="ul"
          aria-label="Files to add"
          sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexWrap: 'wrap', gap: 1 }}
        >
          {drafts.map((draft) => (
            <Box
              component="li"
              key={draft.key}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 0.75,
                maxWidth: 260,
                pl: 1,
                pr: 0.5,
                height: 36,
                border: 1,
                borderColor: 'divider',
                borderRadius: 1,
                bgcolor: 'background.paper',
              }}
            >
              <DraftIcon draft={draft} />
              <Typography variant="body2" noWrap title={draft.fileName}>
                {draft.fileName}
              </Typography>
              <Typography variant="caption" color="textSecondary" noWrap sx={{ flexShrink: 0 }}>
                {formatFileSize(draft.size)}
              </Typography>
              <IconButton
                size="small"
                aria-label={`Remove ${draft.fileName}`}
                disabled={locked}
                onClick={() => remove(draft)}
                sx={{ p: 0.25 }}
              >
                <RemoveIcon sx={{ fontSize: 16 }} />
              </IconButton>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  )
}

function DraftIcon({ draft: { attachment, fileName } }: { draft: AttachmentDraft }) {
  if (!attachment) return <CircularProgress size={18} aria-label={`Uploading ${fileName}`} sx={{ flexShrink: 0 }} />
  if (!isImage(attachment)) return <FileIcon fontSize="small" color="action" />

  return (
    <Box
      component="img"
      src={attachmentUrl(attachment.id)}
      alt=""
      sx={{ width: 26, height: 26, objectFit: 'cover', borderRadius: 0.5, flexShrink: 0 }}
    />
  )
}

export default AttachmentDrafts
