import { Link as MuiLink, Typography } from '@mui/material'
import { Link } from 'react-router'

function RegisterPage() {
  return (
    <>
      <Typography variant="h6" gutterBottom>
        Register
      </Typography>
      <Typography variant="body2">
        Already have an account?{' '}
        <MuiLink component={Link} to="/login">
          Log in
        </MuiLink>
      </Typography>
    </>
  )
}

export default RegisterPage
