import { Container } from '@mui/material'
import type { ReactNode } from 'react'

function PageContainer({ children }: { children: ReactNode }) {
  return (
    <Container component="main" sx={{ py: 3 }}>
      {children}
    </Container>
  )
}

export default PageContainer
