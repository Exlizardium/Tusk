import AccountCircleIcon from '@mui/icons-material/AccountCircle'
import { AppBar, Box, Button, Toolbar, Typography, useMediaQuery, useTheme } from '@mui/material'
import { Link, NavLink, Outlet, useNavigate } from 'react-router'
import { hasRole, useCurrentUser, useLogout } from '../api/auth'
import { RoleType } from '../api/enums'
import ErrorAlert from '../components/ErrorAlert'
import SideMenu from '../components/SideMenu'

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
  const isNarrow = useMediaQuery(useTheme().breakpoints.down('md'))
  const pages = navItems.filter((item) => hasRole(user, item.minimum))
  const logOut = () => logout.mutate(undefined, { onSuccess: () => navigate('/login', { replace: true }) })

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100dvh' }}>
      <AppBar position="static">
        <Toolbar sx={{ gap: 1 }}>
          {isNarrow && <SideMenu pages={pages} userName={user?.fullName} onLogOut={logOut} />}
          <Typography
            variant="h6"
            component={Link}
            to="/"
            sx={{ color: 'inherit', textDecoration: 'none', mr: 2 }}
          >
            Tusk
          </Typography>
          {!isNarrow && (
            <>
              {pages.map((item) => (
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
                <Box component="span" sx={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {user?.fullName}
                </Box>
              </Button>
              <Button color="inherit" loading={logout.isPending} onClick={logOut} sx={{ flexShrink: 0 }}>
                Log out
              </Button>
            </>
          )}
        </Toolbar>
      </AppBar>
      {logout.isError && <ErrorAlert error={logout.error} />}
      <Outlet />
    </Box>
  )
}

export default AppLayout
