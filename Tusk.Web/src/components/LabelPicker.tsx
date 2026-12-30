import { Alert, Box, Button, Checkbox, Menu, MenuItem, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { errorMessage } from '../api/ApiError'
import { labelsQuery } from '../api/labels'
import { useToggleLabel } from '../api/tickets'
import type { TicketDto } from '../api/types'
import { LabelChip, LabelChips } from './LabelChips'

function LabelPicker({ ticket, canManage }: { ticket: TicketDto; canManage: boolean }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const labels = useQuery(labelsQuery)
  const { mutate, error } = useToggleLabel(ticket)
  const isOn = (labelId: number) => ticket.labels.some(({ id }) => id === labelId)
  const problem = error ?? (labels.data ? null : labels.error)

  return (
    <>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1 }}>
        {ticket.labels.length > 0 ? <LabelChips labels={ticket.labels} /> : 'None'}
        {canManage && (
          <Button
            size="small"
            aria-label="Edit labels"
            aria-haspopup="menu"
            aria-expanded={anchor !== null}
            onClick={(event) => setAnchor(event.currentTarget)}
            sx={{ minWidth: 0, ml: -0.5 }}
          >
            Edit
          </Button>
        )}
      </Box>
      {problem && (
        <Alert severity="error" sx={{ mt: 1 }}>
          {errorMessage(problem)}
        </Alert>
      )}
      <Menu
        open={canManage && anchor !== null}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        slotProps={{ list: { 'aria-label': 'Labels', dense: true }, paper: { sx: { maxHeight: 360, maxWidth: 300 } } }}
      >
        {(labels.data ?? []).map((label) => (
          <MenuItem
            key={label.id}
            role="menuitemcheckbox"
            aria-checked={isOn(label.id)}
            onClick={() => mutate({ labelId: label.id, isOn: !isOn(label.id) })}
          >
            <Checkbox component="span" size="small" checked={isOn(label.id)} tabIndex={-1} disableRipple sx={{ p: 0, mr: 1 }} />
            <LabelChip name={label.name} color={label.color} />
          </MenuItem>
        ))}
        {!labels.data?.length && (
          <MenuItem disabled>
            <Typography variant="body2" sx={{ whiteSpace: 'normal' }}>
              {labels.isPending ? 'Loading…' : 'There are no labels yet. An admin can add them.'}
            </Typography>
          </MenuItem>
        )}
      </Menu>
    </>
  )
}

export default LabelPicker
