import type { QueryClient } from '@tanstack/react-query'
import { redirect, type LoaderFunctionArgs } from 'react-router'
import { isUnauthorized } from './api/ApiError'
import { currentUserQuery } from './api/auth'
import type { UserWithRoleDto } from './api/types'
import { loginPath, readReturnTo } from './returnTo'

async function loadCurrentUser(queryClient: QueryClient): Promise<UserWithRoleDto | null> {
  try {
    return await queryClient.ensureQueryData(currentUserQuery)
  } catch (error) {
    if (isUnauthorized(error)) return null
    throw error
  }
}

export function requireLogin(queryClient: QueryClient) {
  return async ({ request }: LoaderFunctionArgs) => {
    if (await loadCurrentUser(queryClient)) return null
    const { pathname, search } = new URL(request.url)
    return redirect(loginPath(pathname + search))
  }
}

export function requireLoggedOut(queryClient: QueryClient) {
  return async ({ request }: LoaderFunctionArgs) => {
    if (!(await loadCurrentUser(queryClient))) return null
    return redirect(readReturnTo(new URL(request.url).searchParams))
  }
}
