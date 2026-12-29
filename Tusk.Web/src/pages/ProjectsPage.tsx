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
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { projectsQuery } from '../api/projects'
import type { ProjectDto } from '../api/types'
import ErrorAlert from '../components/ErrorAlert'
import Loading from '../components/Loading'
import Pager from '../components/Pager'
import { formatDate } from '../format'
import { readPage } from '../paging'

const descriptionSx = { display: { xs: 'none', sm: 'table-cell' } }

const ticketsPath = (project: ProjectDto) => `/projects/${project.id}/tickets`

function ProjectsPage() {
  const [search] = useSearchParams()
  const { data, error, refetch, isPlaceholderData } = useQuery(projectsQuery(readPage(search)))

  return (
    <>
      <Typography variant="h4" component="h1" gutterBottom>
        Projects
      </Typography>
      {!data && !error && <Loading />}
      {!data && error && <ErrorAlert error={error} onRetry={() => refetch()} />}
      {data?.totalCount === 0 && <Typography>There are no projects yet.</Typography>}
      {data && data.items.length > 0 && <ProjectTable projects={data.items} dimmed={isPlaceholderData} />}
      {data && <Pager totalPages={data.totalPages} />}
    </>
  )
}

function ProjectTable({ projects, dimmed }: { projects: ProjectDto[]; dimmed: boolean }) {
  const navigate = useNavigate()

  return (
    <TableContainer component={Paper} sx={{ opacity: dimmed ? 0.6 : 1 }}>
      <Table sx={{ tableLayout: 'fixed' }}>
        <TableHead>
          <TableRow>
            <TableCell sx={{ width: { sm: '30%' } }}>Name</TableCell>
            <TableCell sx={descriptionSx}>Description</TableCell>
            <TableCell sx={{ width: 140 }}>Created</TableCell>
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
              <TableCell sx={descriptionSx}>
                <Typography variant="body2" noWrap title={project.description ?? undefined}>
                  {project.description}
                </Typography>
              </TableCell>
              <TableCell>{formatDate(project.createdAt)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  )
}

export default ProjectsPage
