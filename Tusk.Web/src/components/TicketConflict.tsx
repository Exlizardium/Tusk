import { Alert, Box, Typography } from '@mui/material'
import type { ReactNode } from 'react'
import type { TicketDto } from '../api/types'
import type { ConflictField } from '../mergeTicketEdit'
import FormattedText from './FormattedText'

function TicketConflict({ latest, fields }: { latest: TicketDto; fields: ConflictField[] }) {
  return (
    <Alert severity="warning" sx={{ '& .MuiAlert-message': { flexGrow: 1, minWidth: 0 } }}>
      Someone else changed this too while you were editing. Your changes aren't saved yet.
      {fields.includes('title') && (
        <TheirVersion label="Their title">
          <Typography sx={{ overflowWrap: 'anywhere' }}>{latest.title}</Typography>
        </TheirVersion>
      )}
      {fields.includes('description') && (
        <TheirVersion label="Their description">
          {latest.description ? (
            <FormattedText markdown={latest.description} />
          ) : (
            <Typography color="textSecondary">They removed the description.</Typography>
          )}
        </TheirVersion>
      )}
    </Alert>
  )
}

function TheirVersion({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box
      role="group"
      aria-label={label}
      sx={{ mt: 1, p: 1, borderRadius: 1, bgcolor: 'background.paper', color: 'text.primary' }}
    >
      <Typography variant="caption" color="textSecondary">
        {label}
      </Typography>
      <Box sx={{ maxHeight: 160, overflowY: 'auto' }}>{children}</Box>
    </Box>
  )
}

export default TicketConflict
