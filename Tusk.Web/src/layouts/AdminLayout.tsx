import { Tab, Tabs } from '@mui/material'
import { Link, Outlet, useLocation } from 'react-router'

function AdminLayout() {
  const { pathname } = useLocation()

  return (
    <>
      <Tabs
        aria-label="Admin pages"
        value={pathname.startsWith('/admin/users') ? '/admin/users' : '/admin/projects'}
        sx={{ mb: 3, borderBottom: 1, borderColor: 'divider' }}
      >
        <Tab component={Link} label="Projects" value="/admin/projects" to="/admin/projects" />
        <Tab component={Link} label="Users" value="/admin/users" to="/admin/users" />
      </Tabs>
      <Outlet />
    </>
  )
}

export default AdminLayout
