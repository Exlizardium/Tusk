import { Box, Paper, Typography } from '@mui/material'
import { Link, Outlet } from 'react-router'

function AuthLayout() {
  return (
    <Box
      component="main"
      sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2 }}
    >
      <Paper sx={{ p: 4, width: '100%', maxWidth: 400 }}>
        <Typography
          variant="h5"
          component={Link}
          to="/"
          sx={{ display: 'block', mb: 3, color: 'inherit', textDecoration: 'none' }}
        >
          Tusk
        </Typography>
        <Outlet />
      </Paper>
    </Box>
  )
}

export default AuthLayout
