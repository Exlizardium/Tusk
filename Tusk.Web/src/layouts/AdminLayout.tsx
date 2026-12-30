import { Tab, Tabs } from '@mui/material'
import { Link, Outlet, useLocation } from 'react-router'

const otherPages = ['/admin/labels', '/admin/users', '/admin/uploads']

function AdminLayout() {
  const { pathname } = useLocation()

  return (
    <>
      <Tabs
        aria-label="Admin pages"
        value={otherPages.find((page) => pathname.startsWith(page)) ?? '/admin/projects'}
        variant="scrollable"
        scrollButtons={false}
        sx={{ mb: 3, borderBottom: 1, borderColor: 'divider' }}
      >
        <Tab component={Link} label="Projects" value="/admin/projects" to="/admin/projects" />
        <Tab component={Link} label="Labels" value="/admin/labels" to="/admin/labels" />
        <Tab component={Link} label="Users" value="/admin/users" to="/admin/users" />
        <Tab component={Link} label="Uploads" value="/admin/uploads" to="/admin/uploads" />
      </Tabs>
      <Outlet />
    </>
  )
}

export default AdminLayout
