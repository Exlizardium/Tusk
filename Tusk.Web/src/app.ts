import type { QueryClient } from '@tanstack/react-query'
import { createBrowserRouter, type RouteObject } from 'react-router'
import { currentUserQuery } from './api/auth'
import { createQueryClient } from './api/queryClient'
import { loginPath } from './returnTo'
import { createRoutes } from './router'

type AppRouter = ReturnType<typeof createBrowserRouter>

export function createApp(createRouter: (routes: RouteObject[]) => AppRouter = createBrowserRouter) {
  const queryClient: QueryClient = createQueryClient(handleUnauthorized)
  const router: AppRouter = createRouter(createRoutes(queryClient))

  function handleUnauthorized() {
    const wasLoggedIn = queryClient.getQueryData(currentUserQuery.queryKey) !== undefined
    if (!wasLoggedIn) return

    queryClient.removeQueries()
    const { pathname, search } = router.state.location
    void router.navigate(loginPath(pathname + search), { replace: true, state: { sessionExpired: true } })
  }

  return { queryClient, router }
}
