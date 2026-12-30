import { AppBar, Box, Button, Toolbar, useMediaQuery, useTheme } from '@mui/material'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router'
import { hasRole, useCurrentUser, useLogout } from '../api/auth'
import { RoleType } from '../api/enums'
import type { CaveIconName } from '../caveIcons'
import CaveIcon from '../components/CaveIcon'
import ErrorAlert from '../components/ErrorAlert'
import HomeLink from '../components/HomeLink'
import SideMenu from '../components/SideMenu'
import { startLiveUpdates } from '../live'

interface NavItem {
  to: string
  label: string
  icon: CaveIconName
  minimum: RoleType
}

const navItems: NavItem[] = [
  { to: '/projects', label: 'Projects', icon: 'cave', minimum: RoleType.Customer },
  { to: '/my-tickets', label: 'My tickets', icon: 'tablet', minimum: RoleType.Customer },
  { to: '/assigned-tickets', label: 'Assigned', icon: 'hand', minimum: RoleType.Agent },
  { to: '/queue', label: 'Queue', icon: 'stones', minimum: RoleType.Agent },
  { to: '/admin', label: 'Admin', icon: 'chief', minimum: RoleType.Admin },
]

const navButtonSx = {
  px: 1.25,
  '&.active': { bgcolor: 'bar.active' },
}

const pageButtonSx = {
  ...navButtonSx,
  '& .MuiButton-startIcon': { display: { xs: 'none', lg: 'inherit' } },
}

function AppLayout() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const user = useCurrentUser()
  const logout = useLogout()
  const isNarrow = useMediaQuery(useTheme().breakpoints.down('md'))
  const pages = navItems.filter((item) => hasRole(user, item.minimum))
  const logOut = () => logout.mutate(undefined, { onSuccess: () => navigate('/login', { replace: true }) })

  useEffect(() => startLiveUpdates(queryClient), [queryClient])

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100dvh' }}>
      <AppBar position="static">
        <Toolbar sx={{ gap: 1 }}>
          {isNarrow && <SideMenu pages={pages} userName={user?.fullName} onLogOut={logOut} />}
          <Box sx={{ mr: 2 }}>
            <HomeLink logoSize={36} fontSize={24} />
          </Box>
          {!isNarrow && (
            <>
              {pages.map((item) => (
                <Button
                  key={item.to}
                  component={NavLink}
                  to={item.to}
                  color="inherit"
                  startIcon={<CaveIcon name={item.icon} />}
                  sx={pageButtonSx}
                >
                  {item.label}
                </Button>
              ))}
              <Box sx={{ flexGrow: 1 }} />
              <Button
                component={NavLink}
                to="/profile"
                color="inherit"
                title="Your profile"
                startIcon={<CaveIcon name="person" />}
                sx={navButtonSx}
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
