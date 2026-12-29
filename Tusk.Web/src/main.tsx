import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Box, CssBaseline, ThemeProvider, createTheme } from '@mui/material'
import '@fontsource/roboto/300.css'
import '@fontsource/roboto/400.css'
import '@fontsource/roboto/500.css'
import '@fontsource/roboto/700.css'
import { QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { RouterProvider } from 'react-router/dom'
import { createApp } from './app'

const theme = createTheme()
const { queryClient, router } = createApp()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <RouterProvider router={router} />
      </ThemeProvider>
      {import.meta.env.DEV && (
        <Box sx={{ position: 'fixed', top: 72, right: 4, zIndex: 'tooltip', transform: 'scale(0.6)' }}>
          <ReactQueryDevtools buttonPosition="relative" />
        </Box>
      )}
    </QueryClientProvider>
  </StrictMode>,
)
