import AccountCircleIcon from '@mui/icons-material/AccountCircle'
import { AppBar, Box, Button, Toolbar, Typography } from '@mui/material'
import { Link, NavLink, Outlet, useNavigate } from 'react-router'
import { hasRole, useCurrentUser, useLogout } from '../api/auth'
import { RoleType } from '../api/enums'
import ErrorAlert from '../components/ErrorAlert'

const navItems = [
  { to: '/projects', label: 'Projects', minimum: RoleType.Customer },
  { to: '/my-tickets', label: 'My tickets', minimum: RoleType.Customer },
  { to: '/assigned-tickets', label: 'Assigned', minimum: RoleType.Agent },
  { to: '/queue', label: 'Queue', minimum: RoleType.Agent },
  { to: '/admin', label: 'Admin', minimum: RoleType.Admin },
]

const navButtonSx = {
  '&.active': { bgcolor: 'rgba(255, 255, 255, 0.15)' },
}

function AppLayout() {
  const navigate = useNavigate()
  const user = useCurrentUser()
  const logout = useLogout()

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100dvh' }}>
      <AppBar position="static">
        <Toolbar sx={{ gap: 1, flexWrap: 'wrap' }}>
          <Typography
            variant="h6"
            component={Link}
            to="/"
            sx={{ color: 'inherit', textDecoration: 'none', mr: 2 }}
          >
            Tusk
          </Typography>
          {navItems.filter((item) => hasRole(user, item.minimum)).map((item) => (
            <Button key={item.to} component={NavLink} to={item.to} color="inherit" sx={navButtonSx}>
              {item.label}
            </Button>
          ))}
          <Box sx={{ flexGrow: 1 }} />
          <Button
            component={NavLink}
            to="/profile"
            color="inherit"
            title="Your profile"
            startIcon={<AccountCircleIcon />}
            sx={{ ...navButtonSx, textTransform: 'none' }}
          >
            {user?.fullName}
          </Button>
          <Button
            color="inherit"
            loading={logout.isPending}
            onClick={() => logout.mutate(undefined, { onSuccess: () => navigate('/login', { replace: true }) })}
          >
            Log out
          </Button>
        </Toolbar>
      </AppBar>
      {logout.isError && <ErrorAlert error={logout.error} />}
      <Outlet />
    </Box>
  )
}

export default AppLayout
