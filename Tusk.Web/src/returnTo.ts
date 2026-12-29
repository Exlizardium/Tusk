const DEFAULT_PAGE = '/projects'

export function readReturnTo(search: URLSearchParams): string {
  const value = search.get('returnTo')
  if (!value?.startsWith('/')) return DEFAULT_PAGE

  const url = URL.parse(value, window.location.origin)
  if (url?.origin !== window.location.origin || url.pathname.startsWith('//')) return DEFAULT_PAGE

  return url.pathname + url.search + url.hash
}

export function loginPath(returnTo: string): string {
  return returnTo === DEFAULT_PAGE ? '/login' : `/login?${new URLSearchParams({ returnTo })}`
}
