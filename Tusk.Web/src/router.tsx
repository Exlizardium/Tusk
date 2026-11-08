import { createBrowserRouter, redirect } from 'react-router'
import AppLayout from './layouts/AppLayout'
import AuthLayout from './layouts/AuthLayout'
import AdminProjectsPage from './pages/AdminProjectsPage'
import AdminUsersPage from './pages/AdminUsersPage'
import AssignedTicketsPage from './pages/AssignedTicketsPage'
import CreateTicketPage from './pages/CreateTicketPage'
import ErrorPage from './pages/ErrorPage'
import LoginPage from './pages/LoginPage'
import MyTicketsPage from './pages/MyTicketsPage'
import NotFoundPage from './pages/NotFoundPage'
import ProjectsPage from './pages/ProjectsPage'
import QueuePage from './pages/QueuePage'
import RegisterPage from './pages/RegisterPage'
import TicketDetailPage from './pages/TicketDetailPage'
import TicketListPage from './pages/TicketListPage'

export const router = createBrowserRouter([
  {
    ErrorBoundary: ErrorPage,
    children: [
      {
        Component: AuthLayout,
        children: [
          { path: 'login', Component: LoginPage },
          { path: 'register', Component: RegisterPage },
        ],
      },
      {
        Component: AppLayout,
        children: [
          { index: true, loader: () => redirect('/projects') },
          { path: 'projects', Component: ProjectsPage },
          { path: 'projects/:projectId/tickets', Component: TicketListPage },
          { path: 'projects/:projectId/tickets/new', Component: CreateTicketPage },
          { path: 'projects/:projectId/tickets/:ticketId', Component: TicketDetailPage },
          { path: 'my-tickets', Component: MyTicketsPage },
          { path: 'assigned-tickets', Component: AssignedTicketsPage },
          { path: 'queue', Component: QueuePage },
          {
            path: 'admin',
            children: [
              { index: true, loader: () => redirect('/admin/projects') },
              { path: 'projects', Component: AdminProjectsPage },
              { path: 'users', Component: AdminUsersPage },
            ],
          },
          { path: '*', Component: NotFoundPage },
        ],
      },
    ],
  },
])
