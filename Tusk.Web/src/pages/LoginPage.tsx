import { Link as MuiLink, Typography } from '@mui/material'
import { Link } from 'react-router'

function LoginPage() {
  return (
    <>
      <Typography variant="h6" gutterBottom>
        Log in
      </Typography>
      <Typography variant="body2">
        No account?{' '}
        <MuiLink component={Link} to="/register">
          Register
        </MuiLink>
      </Typography>
    </>
  )
}

export default LoginPage
