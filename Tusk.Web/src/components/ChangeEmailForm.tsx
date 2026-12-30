import { TextField, Typography } from '@mui/material'
import { FormProvider, useForm } from 'react-hook-form'
import { showApiError } from '../api/formErrors'
import { useChangeEmail } from '../api/profile'
import type { ChangeEmailDto } from '../api/types'
import CurrentPasswordField from './CurrentPasswordField'
import ProfileSection from './ProfileSection'

function ChangeEmailForm({ email }: { email: string }) {
  const change = useChangeEmail()
  const form = useForm<ChangeEmailDto>({ defaultValues: { email: '', currentPassword: '' } })
  const { errors } = form.formState

  const onSubmit = form.handleSubmit((details) =>
    change.mutate(details, {
      onSuccess: () => form.reset(),
      onError: (error) => showApiError(error, form.setError, ['email', 'currentPassword']),
    }),
  )

  return (
    <FormProvider {...form}>
      <ProfileSection
        title="Email"
        submitLabel="Change email"
        onSubmit={onSubmit}
        isPending={change.isPending}
        error={errors.root?.message}
        success={
          change.isSuccess && (
            <>
              We sent a link to <strong>{change.variables.email}</strong>. Open it to finish the change. Until then, your
              old email stays in use.
            </>
          )
        }
      >
        <Typography sx={{ overflowWrap: 'anywhere' }}>
          Your email is <strong>{email}</strong>.
        </Typography>
        <TextField
          {...form.register('email', { required: 'Enter your new email.' })}
          label="New email"
          type="email"
          autoComplete="email"
          error={!!errors.email}
          helperText={errors.email?.message}
        />
        <CurrentPasswordField />
      </ProfileSection>
    </FormProvider>
  )
}

export default ChangeEmailForm
