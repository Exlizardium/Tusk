import { Alert, Button, MenuItem, Stack, TextField } from '@mui/material'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { ticketPriorityLabels, ticketPriorityValues, type TicketPriority } from '../api/enums'
import { showApiError } from '../api/formErrors'
import type { AttachmentDto } from '../api/types'
import { useUnsavedChanges } from '../unsavedChanges'
import { useAttachmentDrafts } from '../useAttachmentDrafts'
import AttachmentDrafts from './AttachmentDrafts'
import DiscardDialog from './DiscardDialog'
import RichTextField from './RichTextField'

export interface TicketFormValues {
  title: string
  description: string
  priority: TicketPriority
}

type TicketFormProps = {
  defaultValues: TicketFormValues
  attachments?: AttachmentDto[]
  showPriority?: boolean
  descriptionRows?: number
  submitLabel: string
  onSubmit: (values: TicketFormValues, attachmentIds: string[]) => Promise<void>
} & ({ cancelTo: string; onCancel?: never } | { cancelTo?: never; onCancel: () => void })

const maxLength = (value: number) => ({ value, message: `Use at most ${value} characters.` })

function TicketForm({
  defaultValues,
  attachments,
  showPriority = false,
  descriptionRows = 20,
  submitLabel,
  cancelTo,
  onCancel,
  onSubmit,
}: TicketFormProps) {
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isDirty: isTextDirty, isSubmitting },
  } = useForm<TicketFormValues>({ defaultValues })
  const files = useAttachmentDrafts(attachments)
  const isDirty = isTextDirty || files.isDirty
  const [isCancelling, setIsCancelling] = useState(false)
  useUnsavedChanges(isDirty && !isSubmitting)

  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit({ ...values, title: values.title.trim() }, files.ids)
    } catch (error) {
      showApiError(error, setError, ['title', 'description', 'priority'])
    }
  })

  return (
    <Stack component="form" noValidate onSubmit={submit} spacing={2}>
      {errors.root && <Alert severity="error">{errors.root.message}</Alert>}
      <TextField
        {...register('title', {
          validate: (value) => value.trim() !== '' || 'Enter a title.',
          maxLength: maxLength(200),
        })}
        label="Title"
        autoFocus
        error={!!errors.title}
        helperText={errors.title?.message}
      />
      <Controller
        name="description"
        control={control}
        rules={{ maxLength: maxLength(4000) }}
        render={({ field: { ref, ...field } }) => (
          <RichTextField
            {...field}
            ref={ref}
            label="Description"
            minRows={5}
            maxRows={descriptionRows}
            locked={isSubmitting}
            onFiles={files.add}
            error={errors.description?.message}
          />
        )}
      />
      <AttachmentDrafts files={files} locked={isSubmitting} />
      {showPriority && (
        <Controller
          name="priority"
          control={control}
          render={({ field }) => (
            <TextField
              {...field}
              select
              label="Priority"
              error={!!errors.priority}
              helperText={errors.priority?.message}
              sx={{ maxWidth: 200 }}
            >
              {ticketPriorityValues.map((value) => (
                <MenuItem key={value} value={value}>
                  {ticketPriorityLabels[value]}
                </MenuItem>
              ))}
            </TextField>
          )}
        />
      )}
      <Stack direction="row" spacing={2}>
        <Button type="submit" variant="contained" loading={isSubmitting} disabled={files.isUploading}>
          {submitLabel}
        </Button>
        {cancelTo !== undefined ? (
          <Button component={Link} to={cancelTo}>
            Cancel
          </Button>
        ) : (
          <Button onClick={() => (isDirty ? setIsCancelling(true) : onCancel())}>Cancel</Button>
        )}
      </Stack>
      <DiscardDialog open={isCancelling} onKeep={() => setIsCancelling(false)} onDiscard={() => onCancel?.()} />
    </Stack>
  )
}

export default TicketForm
