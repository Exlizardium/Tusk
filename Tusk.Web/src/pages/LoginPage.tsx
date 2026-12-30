import { Alert, Button, Link as MuiLink, Stack, TextField, Typography } from '@mui/material'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router'
import { ApiError } from '../api/ApiError'
import { useLogin } from '../api/auth'
import type { LoginDto } from '../api/types'
import CheckEmail from '../components/CheckEmail'
import ErrorAlert from '../components/ErrorAlert'
import { readReturnTo } from '../returnTo'

function LoginPage() {
  const navigate = useNavigate()
  const { search, state } = useLocation()
  const sessionExpired = (state as { sessionExpired?: boolean } | null)?.sessionExpired
  const login = useLogin()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginDto>({ defaultValues: { email: '', password: '' } })

  const onSubmit = handleSubmit((credentials) =>
    login.mutate(credentials, { onSuccess: () => navigate(readReturnTo(new URLSearchParams(search)), { replace: true }) }),
  )

  if (login.isError && login.error instanceof ApiError && login.error.status === 403) {
    return <CheckEmail email={login.variables.email} onLogin={login.reset} />
  }

  return (
    <>
      <Typography variant="h6" component="h1" gutterBottom>
        Log in
      </Typography>
      <Stack component="form" noValidate onSubmit={onSubmit} spacing={2} sx={{ mb: 2 }}>
        {sessionExpired && !login.isError && (
          <Alert severity="info">Your session has expired. Log in to pick up where you left off.</Alert>
        )}
        {login.isError && <ErrorAlert error={login.error} />}
        <TextField
          {...register('email', { required: 'Enter your email.' })}
          label="Email"
          type="email"
          autoComplete="username"
          error={!!errors.email}
          helperText={errors.email?.message}
        />
        <TextField
          {...register('password', { required: 'Enter your password.' })}
          label="Password"
          type="password"
          autoComplete="current-password"
          error={!!errors.password}
          helperText={errors.password?.message}
        />
        <Button type="submit" variant="contained" loading={login.isPending}>
          Log in
        </Button>
      </Stack>
      <Typography variant="body2" sx={{ mb: 1 }}>
        <MuiLink component={Link} to={{ pathname: '/forgot-password', search }}>
          Forgot password?
        </MuiLink>
      </Typography>
      <Typography variant="body2">
        No account?{' '}
        <MuiLink component={Link} to={{ pathname: '/register', search }}>
          Register
        </MuiLink>
      </Typography>
    </>
  )
}

export default LoginPage
