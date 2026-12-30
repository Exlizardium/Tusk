import { Alert, Button, Link as MuiLink, Stack, TextField, Typography } from '@mui/material'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router'
import { useForgotPassword } from '../api/auth'
import { showApiError } from '../api/formErrors'
import type { ForgotPasswordDto } from '../api/types'
import EmailSent from '../components/EmailSent'

function ForgotPasswordPage() {
  const navigate = useNavigate()
  const { search } = useLocation()
  const request = useForgotPassword()
  const resend = useForgotPassword()
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ForgotPasswordDto>({ defaultValues: { email: '' } })

  const onSubmit = handleSubmit((details) =>
    request.mutate(details, { onError: (error) => showApiError(error, setError, ['email']) }),
  )

  if (request.isSuccess) {
    const { email } = request.variables
    return (
      <EmailSent email={email} resend={resend} onLogin={() => navigate({ pathname: '/login', search })}>
        If there's an account for <strong>{email}</strong>, we sent it a link to set a new password.
      </EmailSent>
    )
  }

  return (
    <>
      <Typography variant="h6" component="h1" gutterBottom>
        Forgot your password?
      </Typography>
      <Stack component="form" noValidate onSubmit={onSubmit} spacing={2} sx={{ mb: 2 }}>
        <Typography>Enter your email and we'll send you a link to set a new one.</Typography>
        {errors.root && <Alert severity="error">{errors.root.message}</Alert>}
        <TextField
          {...register('email', { required: 'Enter your email.' })}
          label="Email"
          type="email"
          autoComplete="username"
          error={!!errors.email}
          helperText={errors.email?.message}
        />
        <Button type="submit" variant="contained" loading={request.isPending}>
          Send link
        </Button>
      </Stack>
      <Typography variant="body2">
        <MuiLink component={Link} to={{ pathname: '/login', search }}>
          Back to log in
        </MuiLink>
      </Typography>
    </>
  )
}

export default ForgotPasswordPage
