import { Box, CircularProgress } from '@mui/material'

function Loading() {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
      <CircularProgress aria-label="Loading" />
    </Box>
  )
}

export default Loading
