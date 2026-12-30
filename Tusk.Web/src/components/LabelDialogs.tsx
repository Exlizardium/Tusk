import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  FormLabel,
  Radio,
  RadioGroup,
  Stack,
  TextField,
} from '@mui/material'
import { useId, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { LabelColor, labelColorNames, labelColorValues } from '../api/enums'
import { showApiError } from '../api/formErrors'
import { useDeleteLabel, useSaveLabel } from '../api/labels'
import type { LabelDto, LabelListItemDto, SaveLabelDto } from '../api/types'
import { useUnsavedChanges } from '../unsavedChanges'
import ConfirmDialog from './ConfirmDialog'
import DiscardDialog from './DiscardDialog'
import { LabelChip } from './LabelChips'

const MAX_NAME_LENGTH = 30

export function LabelFormDialog({ label, onClose }: { label?: LabelDto; onClose: () => void }) {
  const titleId = useId()
  const colorId = useId()
  const saveLabel = useSaveLabel(label?.id)
  const [isCancelling, setIsCancelling] = useState(false)
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<SaveLabelDto>({ defaultValues: { name: label?.name ?? '', color: label?.color ?? LabelColor.Clay } })
  useUnsavedChanges(isDirty && !isSubmitting)

  const submit = handleSubmit(async ({ name, color }) => {
    try {
      if (isDirty) await saveLabel.mutateAsync({ name: name.trim(), color })
      onClose()
    } catch (error) {
      showApiError(error, setError, ['name', 'color'])
    }
  })

  const cancel = () => {
    if (isSubmitting) return
    if (isDirty) setIsCancelling(true)
    else onClose()
  }

  return (
    <Dialog open fullWidth maxWidth="xs" onClose={cancel} aria-labelledby={titleId}>
      <Box
        component="form"
        noValidate
        onSubmit={submit}
        sx={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}
      >
        <DialogTitle id={titleId}>{label ? 'Edit label' : 'New label'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {errors.root && <Alert severity="error">{errors.root.message}</Alert>}
            <TextField
              {...register('name', {
                validate: (value) => value.trim() !== '' || 'Enter a name.',
                maxLength: { value: MAX_NAME_LENGTH, message: `Use at most ${MAX_NAME_LENGTH} characters.` },
              })}
              label="Name"
              autoFocus
              error={!!errors.name}
              helperText={errors.name?.message}
            />
            <FormControl>
              <FormLabel id={colorId}>Color</FormLabel>
              <Controller
                control={control}
                name="color"
                render={({ field: { value, onChange } }) => (
                  <RadioGroup
                    aria-labelledby={colorId}
                    value={value}
                    onChange={(event) => onChange(Number(event.target.value))}
                    sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}
                  >
                    {labelColorValues.map((color) => (
                      <FormControlLabel
                        key={color}
                        value={color}
                        control={<Radio size="small" />}
                        label={<LabelChip name={labelColorNames[color]} color={color} />}
                      />
                    ))}
                  </RadioGroup>
                )}
              />
            </FormControl>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={cancel} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" loading={isSubmitting}>
            {label ? 'Save' : 'Create label'}
          </Button>
        </DialogActions>
      </Box>
      <DiscardDialog open={isCancelling} onKeep={() => setIsCancelling(false)} onDiscard={onClose} />
    </Dialog>
  )
}

export function DeleteLabelDialog({ label, onClose }: { label: LabelListItemDto; onClose: () => void }) {
  const { mutate, error, isPending } = useDeleteLabel(label.id)
  const { ticketCount } = label

  return (
    <ConfirmDialog
      open
      title={`Delete the label “${label.name}”?`}
      text={
        ticketCount === 0
          ? 'No ticket uses it.'
          : `It will be removed from ${ticketCount} ${ticketCount === 1 ? 'ticket' : 'tickets'}. The tickets themselves stay.`
      }
      keepLabel="Keep it"
      confirmLabel="Delete"
      error={error}
      loading={isPending}
      onKeep={onClose}
      onConfirm={() => mutate(undefined, { onSuccess: onClose })}
    />
  )
}
