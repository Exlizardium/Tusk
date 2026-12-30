import { FormProvider, useForm } from 'react-hook-form'
import { showApiError } from '../api/formErrors'
import { useChangePassword } from '../api/profile'
import CurrentPasswordField from './CurrentPasswordField'
import NewPasswordFields, { type NewPasswordForm } from './NewPasswordFields'
import ProfileSection from './ProfileSection'

interface ChangePasswordFormValues extends NewPasswordForm {
  currentPassword: string
}

function ChangePasswordForm() {
  const change = useChangePassword()
  const form = useForm<ChangePasswordFormValues>({
    defaultValues: { currentPassword: '', password: '', confirmPassword: '' },
  })

  const onSubmit = form.handleSubmit(({ currentPassword, password }) =>
    change.mutate(
      { currentPassword, newPassword: password },
      {
        onSuccess: () => form.reset(),
        onError: (error) => showApiError(error, form.setError, ['currentPassword', 'password']),
      },
    ),
  )

  return (
    <FormProvider {...form}>
      <ProfileSection
        title="Password"
        submitLabel="Change password"
        onSubmit={onSubmit}
        isPending={change.isPending}
        error={form.formState.errors.root?.message}
        success={change.isSuccess && 'Your password is changed. All your other devices are logged out.'}
      >
        <CurrentPasswordField />
        <NewPasswordFields label="New password" />
      </ProfileSection>
    </FormProvider>
  )
}

export default ChangePasswordForm
