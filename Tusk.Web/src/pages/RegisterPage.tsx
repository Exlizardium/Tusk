import { Alert, Button, Link as MuiLink, Stack, TextField, Typography } from '@mui/material'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router'
import { useRegister } from '../api/auth'
import { showApiError } from '../api/formErrors'
import type { RegisterDto } from '../api/types'
import CheckEmail from '../components/CheckEmail'

interface RegisterForm extends RegisterDto {
  confirmPassword: string
}

const PASSWORD_RULES =
  'Use at least 6 characters, with an uppercase letter, a lowercase letter, a number and a symbol.'

const nameLength = { value: 100, message: 'Use at most 100 characters.' }

function RegisterPage() {
  const navigate = useNavigate()
  const { search } = useLocation()
  const registration = useRegister()
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({
    defaultValues: { firstName: '', lastName: '', email: '', password: '', confirmPassword: '' },
  })

  const onSubmit = handleSubmit(async ({ firstName, lastName, email, password }) => {
    try {
      await registration.mutateAsync({ firstName, lastName, email, password })
    } catch (error) {
      showApiError(error, setError, ['firstName', 'lastName', 'email', 'password'])
    }
  })

  if (registration.isSuccess) {
    return (
      <CheckEmail email={registration.variables.email} onLogin={() => navigate({ pathname: '/login', search })} />
    )
  }

  return (
    <>
      <Typography variant="h6" component="h1" gutterBottom>
        Register
      </Typography>
      <Stack component="form" noValidate onSubmit={onSubmit} spacing={2} sx={{ mb: 2 }}>
        {errors.root && <Alert severity="error">{errors.root.message}</Alert>}
        <TextField
          {...register('firstName', { required: 'Enter your first name.', maxLength: nameLength })}
          label="First name"
          autoComplete="given-name"
          error={!!errors.firstName}
          helperText={errors.firstName?.message}
        />
        <TextField
          {...register('lastName', { required: 'Enter your last name.', maxLength: nameLength })}
          label="Last name"
          autoComplete="family-name"
          error={!!errors.lastName}
          helperText={errors.lastName?.message}
        />
        <TextField
          {...register('email', { required: 'Enter your email.' })}
          label="Email"
          type="email"
          autoComplete="username"
          error={!!errors.email}
          helperText={errors.email?.message}
        />
        <TextField
          {...register('password', { required: 'Enter a password.', deps: 'confirmPassword' })}
          label="Password"
          type="password"
          autoComplete="new-password"
          error={!!errors.password}
          helperText={errors.password?.type === 'server' ? PASSWORD_RULES : errors.password?.message}
        />
        <TextField
          {...register('confirmPassword', {
            required: 'Enter the password again.',
            validate: (value, form) => value === form.password || "The passwords don't match.",
          })}
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          error={!!errors.confirmPassword}
          helperText={errors.confirmPassword?.message}
        />
        <Button type="submit" variant="contained" loading={isSubmitting}>
          Register
        </Button>
      </Stack>
      <Typography variant="body2">
        Already have an account?{' '}
        <MuiLink component={Link} to={{ pathname: '/login', search }}>
          Log in
        </MuiLink>
      </Typography>
    </>
  )
}

export default RegisterPage
