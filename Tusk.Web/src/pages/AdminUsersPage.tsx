import {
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
import { useSearchParams } from 'react-router'
import type { UserWithRoleDto } from '../api/types'
import { usersQuery } from '../api/users'
import ErrorAlert from '../components/ErrorAlert'
import Loading from '../components/Loading'
import Pager from '../components/Pager'
import UserFilters from '../components/UserFilters'
import UserRoleSelect from '../components/UserRoleSelect'
import { readPage } from '../paging'
import { readUserFilters } from '../userFilters'

const wideOnlySx = { display: { xs: 'none', sm: 'table-cell' } }
const phoneOnlySx = { display: { xs: 'block', sm: 'none' } }

function AdminUsersPage() {
  const [search] = useSearchParams()
  const { data, error, refetch, isPlaceholderData } = useQuery(
    usersQuery({ ...readUserFilters(search), page: readPage(search) }),
  )

  return (
    <>
      <Typography variant="h4" component="h1" gutterBottom>
        Manage users
      </Typography>
      <Typography color="textSecondary" sx={{ mb: 3 }}>
        A new role fully applies once that person logs in again.
      </Typography>
      <UserFilters />
      {!data && !error && <Loading />}
      {!data && error && <ErrorAlert error={error} onRetry={() => refetch()} />}
      {data?.totalCount === 0 && <Typography>Nobody found.</Typography>}
      {data && data.items.length > 0 && <UserTable users={data.items} dimmed={isPlaceholderData} />}
      {data && <Pager totalPages={data.totalPages} />}
    </>
  )
}

function UserTable({ users, dimmed }: { users: UserWithRoleDto[]; dimmed: boolean }) {
  return (
    <TableContainer component={Paper} sx={{ opacity: dimmed ? 0.6 : 1 }}>
      <Table sx={{ tableLayout: 'fixed' }}>
        <TableHead>
          <TableRow>
            <TableCell>Name</TableCell>
            <TableCell sx={wideOnlySx}>Email</TableCell>
            <TableCell sx={{ width: 150 }}>Role</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {users.map((user) => (
            <TableRow key={user.id}>
              <TableCell>
                <Typography variant="body2" noWrap title={user.fullName}>
                  {user.fullName}
                </Typography>
                <Typography variant="caption" color="textSecondary" noWrap title={user.email} sx={phoneOnlySx}>
                  {user.email}
                </Typography>
              </TableCell>
              <TableCell sx={wideOnlySx}>
                <Typography variant="body2" noWrap title={user.email}>
                  {user.email}
                </Typography>
              </TableCell>
              <TableCell sx={{ py: 1 }}>
                <UserRoleSelect user={user} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  )
}

export default AdminUsersPage
