import { Stack, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { profileQuery } from '../api/profile'
import AppearanceSettings from '../components/AppearanceSettings'
import ChangeEmailForm from '../components/ChangeEmailForm'
import ChangeNameForm from '../components/ChangeNameForm'
import ChangePasswordForm from '../components/ChangePasswordForm'
import ErrorAlert from '../components/ErrorAlert'
import Loading from '../components/Loading'

function ProfilePage() {
  const { data: profile, isPending, error, refetch } = useQuery(profileQuery)

  if (isPending) return <Loading />

  if (!profile) return <ErrorAlert error={error} onRetry={() => refetch()} />

  return (
    <Stack spacing={3} sx={{ maxWidth: 560, mx: 'auto' }}>
      <Typography variant="h4" component="h1">
        Your profile
      </Typography>
      <ChangeNameForm profile={profile} />
      <ChangeEmailForm email={profile.email} />
      <ChangePasswordForm />
      <AppearanceSettings />
    </Stack>
  )
}

export default ProfilePage
