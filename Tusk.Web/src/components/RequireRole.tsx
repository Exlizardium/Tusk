import { Button, Typography } from '@mui/material'
import { Link, Outlet } from 'react-router'
import { hasRole, useCurrentUser } from '../api/auth'
import type { RoleType } from '../api/enums'
import Loading from './Loading'

interface RequireRoleProps {
  minimum: RoleType
}

function RequireRole({ minimum }: RequireRoleProps) {
  const user = useCurrentUser()

  if (!user) return <Loading />
  if (hasRole(user, minimum)) return <Outlet />

  return (
    <>
      <Typography variant="h4" gutterBottom>
        You can't open this page
      </Typography>
      <Typography sx={{ mb: 2 }}>
        Your account doesn't have access to it. If your role changed recently, log out and back in.
      </Typography>
      <Button component={Link} to="/projects" variant="contained">
        Go to projects
      </Button>
    </>
  )
}

export default RequireRole
