import { AppBar, Box, Button, Container, Toolbar, Typography } from '@mui/material'
import { Link, NavLink, Outlet } from 'react-router'

const navItems = [
  { to: '/projects', label: 'Projects' },
  { to: '/my-tickets', label: 'My tickets' },
  { to: '/assigned-tickets', label: 'Assigned' },
  { to: '/queue', label: 'Queue' },
  { to: '/admin', label: 'Admin' },
]

const navButtonSx = {
  '&.active': { bgcolor: 'rgba(255, 255, 255, 0.15)' },
}

function AppLayout() {
  return (
    <>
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
          {navItems.map((item) => (
            <Button key={item.to} component={NavLink} to={item.to} color="inherit" sx={navButtonSx}>
              {item.label}
            </Button>
          ))}
          <Box sx={{ flexGrow: 1 }} />
          <Button component={NavLink} to="/login" color="inherit" sx={navButtonSx}>
            Log in
          </Button>
        </Toolbar>
      </AppBar>
      <Container component="main" sx={{ py: 3 }}>
        <Outlet />
      </Container>
    </>
  )
}

export default AppLayout
