import { TextField } from '@mui/material'
import { useFormContext } from 'react-hook-form'

const PASSWORD_RULES =
  'Use at least 6 characters, with an uppercase letter, a lowercase letter, a number and a symbol.'

export interface NewPasswordForm {
  password: string
  confirmPassword: string
}

interface NewPasswordFieldsProps {
  label?: string
}

function NewPasswordFields({ label = 'Password' }: NewPasswordFieldsProps) {
  const {
    register,
    formState: { errors },
  } = useFormContext<NewPasswordForm>()

  return (
    <>
      <TextField
        {...register('password', { required: 'Enter a password.', deps: 'confirmPassword' })}
        label={label}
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
    </>
  )
}

export default NewPasswordFields
