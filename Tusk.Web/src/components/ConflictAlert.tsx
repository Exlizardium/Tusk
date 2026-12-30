import { Alert, Box, Typography } from '@mui/material'
import type { ReactNode } from 'react'

function ConflictAlert({ children }: { children: ReactNode }) {
  return (
    <Alert severity="warning" sx={{ '& .MuiAlert-message': { flexGrow: 1, minWidth: 0 } }}>
      Someone else changed this too while you were editing. Your changes aren't saved yet.
      {children}
    </Alert>
  )
}

export function TheirVersion({ label, children }: { label: string; children: ReactNode }) {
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

export default ConflictAlert
