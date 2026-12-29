import SendIcon from '@mui/icons-material/Send'
import { Alert, Box, Button, IconButton } from '@mui/material'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { showApiError } from '../api/formErrors'
import { useUnsavedChanges } from '../unsavedChanges'
import DiscardDialog from './DiscardDialog'
import RichTextField from './RichTextField'

const MAX_LENGTH = 4000

interface MessageFormProps {
  label: string
  message?: string
  onSubmit: (message: string) => Promise<void>
  onCancel?: () => void
}

function MessageForm({ label, message = '', onSubmit, onCancel }: MessageFormProps) {
  const {
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty, isSubmitting },
  } = useForm({ defaultValues: { message } })
  const [isCancelling, setIsCancelling] = useState(false)
  useUnsavedChanges(isDirty && !isSubmitting)

  const submit = handleSubmit(async (values) => {
    const text = values.message.trim()
    if (text === '') return
    try {
      await onSubmit(text)
      reset()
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
                  disabled={field.value.trim() === ''}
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
                disabled={field.value.trim() === ''}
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
