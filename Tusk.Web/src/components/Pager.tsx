import { Pagination, PaginationItem } from '@mui/material'
import { Link, Navigate, useSearchParams } from 'react-router'
import { pageSearch, readPage } from '../paging'

interface PagerProps {
  totalPages: number
}

function Pager({ totalPages }: PagerProps) {
  const [search] = useSearchParams()
  const page = readPage(search)

  if (page > Math.max(totalPages, 1)) {
    return <Navigate to={{ search: pageSearch(search, Math.max(totalPages, 1)) }} replace />
  }
  if (totalPages <= 1) return null

  return (
    <Pagination
      count={totalPages}
      page={page}
      sx={{ mt: 2, '& ul': { justifyContent: 'center' } }}
      renderItem={(item) => (
        <PaginationItem component={Link} to={{ search: pageSearch(search, item.page ?? 1) }} {...item} />
      )}
    />
  )
}

export default Pager
