import { Typography } from '@mui/material'
import { Link } from 'react-router'
import Logo from './Logo'

function HomeLink({ logoSize, fontSize }: { logoSize: number; fontSize: number }) {
  return (
    <Typography
      variant="h6"
      component={Link}
      to="/"
      sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize, color: 'inherit', textDecoration: 'none' }}
    >
      <Logo size={logoSize} />
      Tusk
    </Typography>
  )
}

export default HomeLink
