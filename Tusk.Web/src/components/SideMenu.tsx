import { Divider, Drawer, IconButton, List, ListItemButton, ListItemIcon, ListItemText } from '@mui/material'
import { useState } from 'react'
import { NavLink, useLocation } from 'react-router'
import type { CaveIconName } from '../caveIcons'
import CaveIcon from './CaveIcon'

interface SideMenuProps {
  pages: { to: string; label: string; icon: CaveIconName }[]
  userName?: string
  onLogOut: () => void
}

const linkSx = { '&.active': { bgcolor: 'action.selected' } }
const iconSx = { color: 'inherit', minWidth: 40 }

function SideMenu({ pages, userName, onLogOut }: SideMenuProps) {
  const { key: currentPage } = useLocation()
  const [openedOn, setOpenedOn] = useState<string | null>(null)
  const close = () => setOpenedOn(null)

  if (openedOn !== null && openedOn !== currentPage) close()

  return (
    <>
      <IconButton color="inherit" edge="start" aria-label="Open menu" onClick={() => setOpenedOn(currentPage)}>
        <CaveIcon name="menu" />
      </IconButton>
      <Drawer open={openedOn === currentPage} onClose={close}>
        <List component="nav" aria-label="Menu" sx={{ width: 260 }} onClick={close}>
          {pages.map(({ to, label, icon }) => (
            <ListItemButton key={to} component={NavLink} to={to} sx={linkSx}>
              <ListItemIcon sx={iconSx}>
                <CaveIcon name={icon} />
              </ListItemIcon>
              <ListItemText primary={label} />
            </ListItemButton>
          ))}
          <Divider sx={{ my: 1 }} />
          <ListItemButton component={NavLink} to="/profile" title="Your profile" sx={linkSx}>
            <ListItemIcon sx={iconSx}>
              <CaveIcon name="person" />
            </ListItemIcon>
            <ListItemText primary={userName} slotProps={{ primary: { noWrap: true } }} />
          </ListItemButton>
          <ListItemButton component="button" onClick={onLogOut} sx={{ width: '100%' }}>
            <ListItemIcon sx={iconSx}>
              <CaveIcon name="leave" />
            </ListItemIcon>
            <ListItemText primary="Log out" />
          </ListItemButton>
        </List>
      </Drawer>
    </>
  )
}

export default SideMenu
