import { Button, Link as MuiLink, Stack, TextField, Typography } from '@mui/material'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router'
import { useLogin } from '../api/auth'
import type { LoginDto } from '../api/types'
import ErrorAlert from '../components/ErrorAlert'

function LoginPage() {
  const navigate = useNavigate()
  const login = useLogin()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginDto>({ defaultValues: { email: '', password: '' } })

  const onSubmit = handleSubmit((credentials) =>
    login.mutate(credentials, { onSuccess: () => navigate('/projects', { replace: true }) }),
  )

  return (
    <>
      <Typography variant="h6" component="h1" gutterBottom>
        Log in
      </Typography>
      <Stack component="form" noValidate onSubmit={onSubmit} spacing={2} sx={{ mb: 2 }}>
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
      <Typography variant="body2">
        No account?{' '}
        <MuiLink component={Link} to="/register">
          Register
        </MuiLink>
      </Typography>
    </>
  )
}

export default LoginPage
