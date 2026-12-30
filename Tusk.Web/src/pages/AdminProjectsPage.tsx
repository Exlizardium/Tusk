import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import { Box, Button, IconButton, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { projectsQuery } from '../api/projects'
import type { ProjectDto } from '../api/types'
import DeleteProjectDialog from '../components/DeleteProjectDialog'
import ErrorAlert from '../components/ErrorAlert'
import Loading from '../components/Loading'
import Pager from '../components/Pager'
import { EditProjectDialog, NewProjectDialog } from '../components/ProjectFormDialog'
import ProjectTable from '../components/ProjectTable'
import UnsavedChangesGuard from '../components/UnsavedChangesGuard'
import { readPage } from '../paging'

type OpenDialog = { action: 'create' } | { action: 'edit' | 'delete'; project: ProjectDto }

function AdminProjectsPage() {
  const [search] = useSearchParams()
  const { data, error, refetch, isPlaceholderData } = useQuery(projectsQuery(readPage(search)))
  const [dialog, setDialog] = useState<OpenDialog>()
  const closeDialog = () => setDialog(undefined)

  return (
    <UnsavedChangesGuard>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 2, mb: 2 }}>
        <Typography variant="h4" component="h1">
          Manage projects
        </Typography>
        <Button variant="contained" onClick={() => setDialog({ action: 'create' })}>
          New project
        </Button>
      </Box>
      {!data && !error && <Loading />}
      {!data && error && <ErrorAlert error={error} onRetry={() => refetch()} />}
      {data?.totalCount === 0 && <Typography>There are no projects yet.</Typography>}
      {data && data.items.length > 0 && (
        <ProjectTable
          projects={data.items}
          dimmed={isPlaceholderData}
          rowActions={(project) => (
            <>
              <IconButton
                size="small"
                aria-label={`Edit ${project.name}`}
                onClick={() => setDialog({ action: 'edit', project })}
              >
                <EditOutlinedIcon fontSize="small" />
              </IconButton>
              <IconButton
                size="small"
                aria-label={`Delete ${project.name}`}
                onClick={() => setDialog({ action: 'delete', project })}
              >
                <DeleteOutlinedIcon fontSize="small" />
              </IconButton>
            </>
          )}
        />
      )}
      {data && <Pager totalPages={data.totalPages} />}
      {dialog?.action === 'create' && <NewProjectDialog onClose={closeDialog} />}
      {dialog?.action === 'edit' && <EditProjectDialog project={dialog.project} onClose={closeDialog} />}
      {dialog?.action === 'delete' && <DeleteProjectDialog project={dialog.project} onClose={closeDialog} />}
    </UnsavedChangesGuard>
  )
}

export default AdminProjectsPage
