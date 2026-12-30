import {
  Link as MuiLink,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import type { ProjectDto } from '../api/types'
import { formatDate } from '../format'

interface ProjectTableProps {
  projects: ProjectDto[]
  dimmed: boolean
  rowActions?: (project: ProjectDto) => ReactNode
}

const wideOnlySx = { display: { xs: 'none', sm: 'table-cell' } }

const ticketsPath = (project: ProjectDto) => `/projects/${project.id}/tickets`

function ProjectTable({ projects, dimmed, rowActions }: ProjectTableProps) {
  const navigate = useNavigate()
  const createdSx = rowActions ? wideOnlySx : undefined

  return (
    <TableContainer component={Paper} sx={{ opacity: dimmed ? 0.6 : 1 }}>
      <Table sx={{ tableLayout: 'fixed' }}>
        <TableHead>
          <TableRow>
            <TableCell sx={{ width: { sm: '30%' } }}>Name</TableCell>
            <TableCell sx={wideOnlySx}>Description</TableCell>
            <TableCell sx={{ ...createdSx, width: 140 }}>Created</TableCell>
            {rowActions && <TableCell sx={{ width: 96 }} />}
          </TableRow>
        </TableHead>
        <TableBody>
          {projects.map((project) => (
            <TableRow
              key={project.id}
              hover
              onClick={() => navigate(ticketsPath(project))}
              sx={{ cursor: 'pointer' }}
            >
              <TableCell>
                <Typography variant="body2" noWrap title={project.name}>
                  <MuiLink
                    component={Link}
                    to={ticketsPath(project)}
                    underline="hover"
                    onClick={(event) => event.stopPropagation()}
                  >
                    {project.name}
                  </MuiLink>
                </Typography>
              </TableCell>
              <TableCell sx={wideOnlySx}>
                <Typography variant="body2" noWrap title={project.description ?? undefined}>
                  {project.description}
                </Typography>
              </TableCell>
              <TableCell sx={createdSx}>{formatDate(project.createdAt)}</TableCell>
              {rowActions && (
                <TableCell
                  onClick={(event) => event.stopPropagation()}
                  sx={{ py: 0, px: 1, whiteSpace: 'nowrap', cursor: 'default' }}
                >
                  {rowActions(project)}
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  )
}

export default ProjectTable
