import { CssBaseline, ThemeProvider, useMediaQuery } from '@mui/material'
import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react'
import { currentUserQuery } from '../api/auth'
import { ColorMode } from '../api/enums'
import { readDeviceAppearance, saveDeviceAppearance, toAppearance } from '../appearance'
import { createAppTheme } from '../theme'
import RoughStroke from './RoughStroke'

function AppTheme({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const subscribe = useCallback((onChange: () => void) => queryClient.getQueryCache().subscribe(onChange), [queryClient])
  const user = useSyncExternalStore(subscribe, () => queryClient.getQueryData(currentUserQuery.queryKey))
  const prefersDark = useMediaQuery('(prefers-color-scheme: dark)')
  const { colorTheme, colorMode } = user ? toAppearance(user) : readDeviceAppearance()
  const isDark = colorMode === ColorMode.Automatic ? prefersDark : colorMode === ColorMode.Dark
  const theme = useMemo(() => createAppTheme(colorTheme, isDark ? 'dark' : 'light'), [colorTheme, isDark])
  const isLoggedIn = user !== undefined

  useEffect(() => {
    if (isLoggedIn) saveDeviceAppearance({ colorTheme, colorMode })
  }, [isLoggedIn, colorTheme, colorMode])

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <RoughStroke />
      {children}
    </ThemeProvider>
  )
}

export default AppTheme
