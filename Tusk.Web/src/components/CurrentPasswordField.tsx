import { TextField } from '@mui/material'
import { useFormContext } from 'react-hook-form'

function CurrentPasswordField() {
  const {
    register,
    formState: { errors },
  } = useFormContext<{ currentPassword: string }>()

  return (
    <TextField
      {...register('currentPassword', { required: 'Enter your current password.' })}
      label="Current password"
      type="password"
      autoComplete="current-password"
      error={!!errors.currentPassword}
      helperText={errors.currentPassword?.message}
    />
  )
}

export default CurrentPasswordField
