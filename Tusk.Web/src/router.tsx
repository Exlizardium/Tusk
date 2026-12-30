import type { QueryClient } from '@tanstack/react-query'
import { Outlet, redirect, type RouteObject } from 'react-router'
import { RoleType } from './api/enums'
import Loading from './components/Loading'
import PageContainer from './components/PageContainer'
import RequireRole from './components/RequireRole'
import { requireLoggedOut, requireLogin } from './guards'
import AdminLayout from './layouts/AdminLayout'
import AppLayout from './layouts/AppLayout'
import AuthLayout from './layouts/AuthLayout'
import AdminLabelsPage from './pages/AdminLabelsPage'
import AdminProjectsPage from './pages/AdminProjectsPage'
import AdminUploadsPage from './pages/AdminUploadsPage'
import AdminUsersPage from './pages/AdminUsersPage'
import AssignedTicketsPage from './pages/AssignedTicketsPage'
import ConfirmEmailPage from './pages/ConfirmEmailPage'
import ConfirmNewEmailPage from './pages/ConfirmNewEmailPage'
import ErrorPage from './pages/ErrorPage'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import LoginPage from './pages/LoginPage'
import MyTicketsPage from './pages/MyTicketsPage'
import NotFoundPage from './pages/NotFoundPage'
import ProfilePage from './pages/ProfilePage'
import ProjectsPage from './pages/ProjectsPage'
import QueuePage from './pages/QueuePage'
import RegisterPage from './pages/RegisterPage'
import ResetPasswordPage from './pages/ResetPasswordPage'
import TicketListPage from './pages/TicketListPage'

const loadCreateTicketPage = async () => (await import('./pages/CreateTicketPage')).default

const loadTicketDetailPage = async () => (await import('./pages/TicketDetailPage')).default

export const createRoutes = (queryClient: QueryClient): RouteObject[] => [
  {
    ErrorBoundary: ErrorPage,
    HydrateFallback: Loading,
    children: [
      {
        Component: AuthLayout,
        loader: requireLoggedOut(queryClient),
        children: [
          { path: 'login', Component: LoginPage },
          { path: 'register', Component: RegisterPage },
          { path: 'forgot-password', Component: ForgotPasswordPage },
        ],
      },
      {
        Component: AuthLayout,
        children: [
          { path: 'confirm-email', Component: ConfirmEmailPage },
          { path: 'confirm-new-email', Component: ConfirmNewEmailPage },
          { path: 'reset-password', Component: ResetPasswordPage },
        ],
      },
      {
        Component: AppLayout,
        loader: requireLogin(queryClient),
        children: [
          { path: 'projects/:projectId/tickets/:ticketId', lazy: { Component: loadTicketDetailPage } },
          {
            element: (
              <PageContainer>
                <Outlet />
              </PageContainer>
            ),
            children: [
              { index: true, loader: () => redirect('/projects') },
              { path: 'projects', Component: ProjectsPage },
              { path: 'projects/:projectId/tickets', Component: TicketListPage },
              { path: 'projects/:projectId/tickets/new', lazy: { Component: loadCreateTicketPage } },
              { path: 'my-tickets', Component: MyTicketsPage },
              { path: 'profile', Component: ProfilePage },
              {
                element: <RequireRole minimum={RoleType.Agent} />,
                children: [
                  { path: 'assigned-tickets', Component: AssignedTicketsPage },
                  { path: 'queue', Component: QueuePage },
                ],
              },
              {
                path: 'admin',
                element: <RequireRole minimum={RoleType.Admin} />,
                children: [
                  { index: true, loader: () => redirect('/admin/projects') },
                  {
                    Component: AdminLayout,
                    children: [
                      { path: 'projects', Component: AdminProjectsPage },
                      { path: 'labels', Component: AdminLabelsPage },
                      { path: 'users', Component: AdminUsersPage },
                      { path: 'uploads', Component: AdminUploadsPage },
                    ],
                  },
                ],
              },
              { path: '*', Component: NotFoundPage },
            ],
          },
        ],
      },
    ],
  },
]
