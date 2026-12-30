import { Box, Paper } from '@mui/material'
import { Outlet } from 'react-router'
import HomeLink from '../components/HomeLink'

function AuthLayout() {
  return (
    <Box
      component="main"
      sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2 }}
    >
      <Paper sx={{ p: 4, width: '100%', maxWidth: 400 }}>
        <Box sx={{ display: 'flex', justifyContent: 'center', mb: 3 }}>
          <HomeLink logoSize={64} fontSize={40} />
        </Box>
        <Outlet />
      </Paper>
    </Box>
  )
}

export default AuthLayout
