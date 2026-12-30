import { Box } from '@mui/material'
import type { LabelColor } from '../api/enums'
import type { LabelDto } from '../api/types'

export function LabelChip({ name, color }: { name: string; color: LabelColor }) {
  return (
    <Box
      component="span"
      title={name}
      sx={{
        display: 'inline-block',
        verticalAlign: 'middle',
        maxWidth: '100%',
        px: 1,
        borderRadius: '7px 10px 6px 11px',
        bgcolor: `label.${color}`,
        color: 'common.white',
        typography: 'caption',
        fontWeight: 500,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
      }}
    >
      {name}
    </Box>
  )
}

export function LabelChips({ labels }: { labels: LabelDto[] }) {
  return (
    <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, minWidth: 0 }}>
      {labels.map((label) => (
        <LabelChip key={label.id} name={label.name} color={label.color} />
      ))}
    </Box>
  )
}
