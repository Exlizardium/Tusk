import { Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { projectsQuery } from '../api/projects'
import ErrorAlert from '../components/ErrorAlert'
import Loading from '../components/Loading'
import Pager from '../components/Pager'
import ProjectTable from '../components/ProjectTable'
import { readPage } from '../paging'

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

export default ProjectsPage
