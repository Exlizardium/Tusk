import { Alert, Box, Button, Paper, Stack, Typography } from '@mui/material'
import { useId, type FormEventHandler, type ReactNode } from 'react'

interface ProfileSectionProps {
  title: string
  submitLabel: string
  onSubmit: FormEventHandler
  isPending: boolean
  error?: string
  success?: ReactNode
  children: ReactNode
}

function ProfileSection({ title, submitLabel, onSubmit, isPending, error, success, children }: ProfileSectionProps) {
  const titleId = useId()

  return (
    <Paper component="section" aria-labelledby={titleId} sx={{ p: 3 }}>
      <Typography id={titleId} variant="h6" component="h2" gutterBottom>
        {title}
      </Typography>
      <Stack component="form" noValidate onSubmit={onSubmit} spacing={2}>
        {error && <Alert severity="error">{error}</Alert>}
        {success && (
          <Alert severity="success" sx={{ overflowWrap: 'anywhere' }}>
            {success}
          </Alert>
        )}
        {children}
        <Box>
          <Button type="submit" variant="contained" loading={isPending}>
            {submitLabel}
          </Button>
        </Box>
      </Stack>
    </Paper>
  )
}

export default ProfileSection
