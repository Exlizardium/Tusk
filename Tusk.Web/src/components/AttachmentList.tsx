import FileIcon from '@mui/icons-material/InsertDriveFileOutlined'
import { Box, Link, Typography } from '@mui/material'
import { attachmentUrl, isImage } from '../api/attachments'
import type { AttachmentDto } from '../api/types'
import { formatFileSize } from '../format'

function AttachmentList({ attachments }: { attachments: AttachmentDto[] }) {
  if (attachments.length === 0) return null

  return (
    <Box
      component="ul"
      aria-label="Files"
      sx={{ listStyle: 'none', m: 0, p: 0, py: 0.5, display: 'flex', flexWrap: 'wrap', gap: 1 }}
    >
      {attachments.map((attachment) => (
        <Box component="li" key={attachment.id} sx={{ maxWidth: '100%' }}>
          <Link
            href={attachmentUrl(attachment.id)}
            target="_blank"
            rel="noopener noreferrer"
            title={attachment.fileName}
            underline="hover"
            sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}
          >
            {isImage(attachment) ? (
              <Box
                component="img"
                src={attachmentUrl(attachment.id)}
                alt={attachment.fileName}
                loading="lazy"
                sx={{
                  height: 140,
                  minWidth: 60,
                  maxWidth: '100%',
                  objectFit: 'cover',
                  borderRadius: 1,
                  border: 1,
                  borderColor: 'divider',
                  bgcolor: 'background.paper',
                }}
              />
            ) : (
              <>
                <FileIcon fontSize="small" />
                <Typography component="span" variant="body2" noWrap>
                  {attachment.fileName}
                </Typography>
                <Typography component="span" variant="caption" color="textSecondary" noWrap sx={{ flexShrink: 0 }}>
                  {formatFileSize(attachment.size)}
                </Typography>
              </>
            )}
          </Link>
        </Box>
      ))}
    </Box>
  )
}

export default AttachmentList
