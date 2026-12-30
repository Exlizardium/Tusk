import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography } from '@mui/material'
import { useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { useForm } from 'react-hook-form'
import { ApiError } from '../api/ApiError'
import { showApiError } from '../api/formErrors'
import { projectQuery, useCreateProject, useUpdateProject } from '../api/projects'
import type { ProjectDto } from '../api/types'
import { mergeFields } from '../mergeFields'
import { useUnsavedChanges } from '../unsavedChanges'
import ConflictAlert, { TheirVersion } from './ConflictAlert'
import DiscardDialog from './DiscardDialog'

interface ProjectContent {
  name: string
  description: string | null
}

type ProjectField = keyof ProjectContent

interface Conflict {
  latest: ProjectDto
  fields: ProjectField[]
}

interface ProjectFormProps {
  title: string
  submitLabel: string
  project?: ProjectDto
  conflict?: Conflict
  onSubmit: (content: ProjectContent) => Promise<void>
  onClose: () => void
}

const projectFields: ProjectField[] = ['name', 'description']

const contentOf = ({ name, description }: ProjectDto): ProjectContent => ({ name, description: description || null })

const isProject = (body: unknown): body is ProjectDto =>
  typeof body === 'object' && body !== null && 'version' in body && 'name' in body

const maxLength = (value: number) => ({ value, message: `Use at most ${value} characters.` })

export function NewProjectDialog({ onClose }: { onClose: () => void }) {
  const createProject = useCreateProject()

  return (
    <ProjectForm
      title="New project"
      submitLabel="Create project"
      onClose={onClose}
      onSubmit={async (content) => {
        await createProject.mutateAsync(content)
        onClose()
      }}
    />
  )
}

export function EditProjectDialog({ project, onClose }: { project: ProjectDto; onClose: () => void }) {
  const queryClient = useQueryClient()
  const updateProject = useUpdateProject(project.id)
  const [base, setBase] = useState(() => contentOf(project))
  const [conflict, setConflict] = useState<Conflict>()

  const save = async (mine: ProjectContent, latest: ProjectDto): Promise<void> => {
    const theirs = contentOf(latest)
    const { merged, conflicts } = mergeFields(projectFields, base, mine, theirs)

    if (conflicts.length > 0) {
      setBase({ ...base, ...Object.fromEntries(conflicts.map((field) => [field, theirs[field]])) })
      setConflict({ latest, fields: conflicts })
      return
    }

    if (projectFields.some((field) => merged[field] !== theirs[field])) {
      try {
        await updateProject.mutateAsync({ ...merged, version: latest.version })
      } catch (error) {
        if (!(error instanceof ApiError) || error.status !== 409) throw error
        const newer = isProject(error.body)
          ? error.body
          : await queryClient.fetchQuery({ ...projectQuery(String(project.id)), staleTime: 0 })
        if (newer.version <= latest.version) throw error
        return save(mine, newer)
      }
    }
    onClose()
  }

  return (
    <ProjectForm
      title="Edit project"
      submitLabel={conflict ? 'Keep mine' : 'Save'}
      project={project}
      conflict={conflict}
      onClose={onClose}
      onSubmit={(mine) => save(mine, conflict?.latest ?? project)}
    />
  )
}

function ProjectForm({ title, submitLabel, project, conflict, onSubmit, onClose }: ProjectFormProps) {
  const titleId = useId()
  const [isCancelling, setIsCancelling] = useState(false)
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isDirty, isSubmitting },
  } = useForm({ defaultValues: { name: project?.name ?? '', description: project?.description ?? '' } })
  useUnsavedChanges(isDirty && !isSubmitting)

  const submit = handleSubmit(async ({ name, description }) => {
    try {
      await onSubmit({ name: name.trim(), description: description || null })
    } catch (error) {
      showApiError(error, setError, projectFields)
    }
  })

  const submitTheirs = () => {
    if (!conflict) return
    conflict.fields.forEach((field) => setValue(field, conflict.latest[field] ?? '', { shouldDirty: true }))
    void submit()
  }

  const cancel = () => {
    if (isSubmitting) return
    if (isDirty) setIsCancelling(true)
    else onClose()
  }

  return (
    <Dialog open fullWidth maxWidth="sm" onClose={cancel} aria-labelledby={titleId}>
      <Box
        component="form"
        noValidate
        onSubmit={submit}
        sx={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}
      >
        <DialogTitle id={titleId}>{title}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {errors.root && <Alert severity="error">{errors.root.message}</Alert>}
            <TextField
              {...register('name', {
                validate: (value) => value.trim() !== '' || 'Enter a name.',
                maxLength: maxLength(200),
              })}
              label="Name"
              autoFocus
              error={!!errors.name}
              helperText={errors.name?.message}
            />
            <TextField
              {...register('description', { maxLength: maxLength(250) })}
              label="Description"
              multiline
              minRows={3}
              error={!!errors.description}
              helperText={errors.description?.message}
            />
            {conflict && <ProjectConflict {...conflict} />}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={cancel} disabled={isSubmitting}>
            Cancel
          </Button>
          {conflict && (
            <Button variant="outlined" onClick={submitTheirs} disabled={isSubmitting}>
              Use theirs
            </Button>
          )}
          <Button type="submit" variant="contained" loading={isSubmitting}>
            {submitLabel}
          </Button>
        </DialogActions>
      </Box>
      <DiscardDialog open={isCancelling} onKeep={() => setIsCancelling(false)} onDiscard={onClose} />
    </Dialog>
  )
}

function ProjectConflict({ latest, fields }: Conflict) {
  return (
    <ConflictAlert>
      {fields.includes('name') && (
        <TheirVersion label="Their name">
          <Typography sx={{ overflowWrap: 'anywhere' }}>{latest.name}</Typography>
        </TheirVersion>
      )}
      {fields.includes('description') && (
        <TheirVersion label="Their description">
          {latest.description ? (
            <Typography sx={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>{latest.description}</Typography>
          ) : (
            <Typography color="textSecondary">They removed the description.</Typography>
          )}
        </TheirVersion>
      )}
    </ConflictAlert>
  )
}
