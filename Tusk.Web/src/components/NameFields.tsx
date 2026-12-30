import { TextField } from '@mui/material'
import { useFormContext } from 'react-hook-form'
import type { UpdateNameDto } from '../api/types'

const nameLength = { value: 100, message: 'Use at most 100 characters.' }

function NameFields() {
  const {
    register,
    formState: { errors },
  } = useFormContext<UpdateNameDto>()

  return (
    <>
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
    </>
  )
}

export default NameFields
