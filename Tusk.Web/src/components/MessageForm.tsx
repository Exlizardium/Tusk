import SendIcon from '@mui/icons-material/Send'
import { Alert, Box, Button, IconButton } from '@mui/material'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { showApiError } from '../api/formErrors'
import { useUnsavedChanges } from '../unsavedChanges'
import { useAttachmentDrafts } from '../useAttachmentDrafts'
import AttachmentDrafts from './AttachmentDrafts'
import DiscardDialog from './DiscardDialog'
import RichTextField from './RichTextField'

const MAX_LENGTH = 4000

interface MessageFormProps {
  label: string
  message?: string
  acceptsFiles?: boolean
  canBeEmpty?: boolean
  onSubmit: (message: string, attachmentIds: string[]) => Promise<void>
  onCancel?: () => void
}

function MessageForm({
  label,
  message = '',
  acceptsFiles = false,
  canBeEmpty = false,
  onSubmit,
  onCancel,
}: MessageFormProps) {
  const {
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty: isTextDirty, isSubmitting },
  } = useForm({ defaultValues: { message } })
  const files = useAttachmentDrafts()
  const isDirty = isTextDirty || files.isDirty
  const canSubmit = (text: string) =>
    !files.isUploading && (canBeEmpty || files.ids.length > 0 || text.trim() !== '')
  const [isCancelling, setIsCancelling] = useState(false)
  useUnsavedChanges(isDirty && !isSubmitting)

  const submit = handleSubmit(async (values) => {
    if (!canSubmit(values.message)) return
    try {
      await onSubmit(values.message.trim(), files.ids)
      reset()
      files.clear()
    } catch (error) {
      showApiError(error, setError, ['message'])
    }
  })

  return (
    <Box component="form" noValidate onSubmit={submit}>
      {errors.root && (
        <Alert severity="error" sx={{ mb: 1 }}>
          {errors.root.message}
        </Alert>
      )}
      <AttachmentDrafts files={files} locked={isSubmitting} />
      <Controller
        name="message"
        control={control}
        rules={{ maxLength: { value: MAX_LENGTH, message: `Use at most ${MAX_LENGTH} characters.` } }}
        render={({ field: { ref, ...field } }) => (
          <Box sx={{ display: 'flex', flexDirection: onCancel ? 'column' : 'row', alignItems: 'flex-end', gap: 1 }}>
            <RichTextField
              {...field}
              ref={ref}
              label={label}
              hiddenLabel
              maxRows={6}
              autoFocus={onCancel !== undefined}
              placeholder={onCancel ? undefined : label}
              locked={isSubmitting}
              onEnter={() => void submit()}
              onFiles={acceptsFiles ? files.add : undefined}
              error={errors.message?.message}
            />
            {onCancel ? (
              <Box sx={{ display: 'flex', gap: 1 }}>
                <Button size="small" onClick={() => (isDirty ? setIsCancelling(true) : onCancel())}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="small"
                  variant="contained"
                  loading={isSubmitting}
                  disabled={!canSubmit(field.value)}
                >
                  Save
                </Button>
              </Box>
            ) : (
              <IconButton
                type="submit"
                color="primary"
                aria-label="Send"
                loading={isSubmitting}
                disabled={!canSubmit(field.value)}
              >
                <SendIcon />
              </IconButton>
            )}
          </Box>
        )}
      />
      <DiscardDialog open={isCancelling} onKeep={() => setIsCancelling(false)} onDiscard={() => onCancel?.()} />
    </Box>
  )
}

export default MessageForm
