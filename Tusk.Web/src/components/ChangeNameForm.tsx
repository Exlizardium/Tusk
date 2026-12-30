import { FormProvider, useForm } from 'react-hook-form'
import { showApiError } from '../api/formErrors'
import { useUpdateName } from '../api/profile'
import type { ProfileDto, UpdateNameDto } from '../api/types'
import NameFields from './NameFields'
import ProfileSection from './ProfileSection'

function ChangeNameForm({ profile }: { profile: ProfileDto }) {
  const update = useUpdateName()
  const form = useForm<UpdateNameDto>({
    defaultValues: { firstName: profile.firstName, lastName: profile.lastName },
  })

  const onSubmit = form.handleSubmit((name) =>
    update.mutate(name, {
      onSuccess: ({ firstName, lastName }) => form.reset({ firstName, lastName }),
      onError: (error) => showApiError(error, form.setError, ['firstName', 'lastName']),
    }),
  )

  return (
    <FormProvider {...form}>
      <ProfileSection
        title="Name"
        submitLabel="Save name"
        onSubmit={onSubmit}
        isPending={update.isPending}
        error={form.formState.errors.root?.message}
        success={update.isSuccess && !form.formState.isDirty && 'Your name is saved.'}
      >
        <NameFields />
      </ProfileSection>
    </FormProvider>
  )
}

export default ChangeNameForm
