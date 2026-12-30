import { Alert, Button, Stack, Typography } from '@mui/material'
import { FormProvider, useForm } from 'react-hook-form'
import { Link, useLocation } from 'react-router'
import { ApiError } from '../api/ApiError'
import { useResetPassword } from '../api/auth'
import { showApiError } from '../api/formErrors'
import NewPasswordFields, { type NewPasswordForm } from '../components/NewPasswordFields'

const isBrokenLink = (error: unknown) =>
  error instanceof ApiError && error.status === 400 && !error.fieldErrors?.password

function ResetPasswordPage() {
  const values = new URLSearchParams(useLocation().hash.slice(1))
  const userId = values.get('userId')
  const token = values.get('token')
  const reset = useResetPassword()
  const form = useForm<NewPasswordForm>({ defaultValues: { password: '', confirmPassword: '' } })
  const { root } = form.formState.errors

  if (reset.isSuccess) {
    return (
      <Stack spacing={2}>
        <Alert severity="success">Your new password is set. Log in with it to continue.</Alert>
        <Button component={Link} to="/login" variant="contained">
          Log in
        </Button>
      </Stack>
    )
  }

  if (!userId || !token || isBrokenLink(reset.error)) {
    return (
      <Stack spacing={2}>
        <Alert severity="warning">This link doesn't work anymore. Ask for a new one.</Alert>
        <Button component={Link} to="/forgot-password" variant="contained">
          Get a new link
        </Button>
      </Stack>
    )
  }

  const onSubmit = form.handleSubmit(({ password }) =>
    reset.mutate(
      { userId, token, password },
      { onError: (error) => !isBrokenLink(error) && showApiError(error, form.setError, ['password']) },
    ),
  )

  return (
    <FormProvider {...form}>
      <Typography variant="h6" component="h1" gutterBottom>
        Set a new password
      </Typography>
      <Stack component="form" noValidate onSubmit={onSubmit} spacing={2}>
        <Typography variant="body2" color="text.secondary">
          This logs you out on all your devices.
        </Typography>
        {root && <Alert severity="error">{root.message}</Alert>}
        <NewPasswordFields label="New password" />
        <Button type="submit" variant="contained" loading={reset.isPending}>
          Save password
        </Button>
      </Stack>
    </FormProvider>
  )
}

export default ResetPasswordPage
