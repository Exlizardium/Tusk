import { Alert, Button, Link as MuiLink, Stack, TextField, Typography } from '@mui/material'
import { FormProvider, useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router'
import { useRegister } from '../api/auth'
import { showApiError } from '../api/formErrors'
import type { RegisterDto } from '../api/types'
import CheckEmail from '../components/CheckEmail'
import NewPasswordFields, { type NewPasswordForm } from '../components/NewPasswordFields'

type RegisterForm = RegisterDto & NewPasswordForm

const nameLength = { value: 100, message: 'Use at most 100 characters.' }

function RegisterPage() {
  const navigate = useNavigate()
  const { search } = useLocation()
  const registration = useRegister()
  const form = useForm<RegisterForm>({
    defaultValues: { firstName: '', lastName: '', email: '', password: '', confirmPassword: '' },
  })
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = form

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
    <FormProvider {...form}>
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
        <NewPasswordFields />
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
    </FormProvider>
  )
}

export default RegisterPage
