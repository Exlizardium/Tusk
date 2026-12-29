import { MenuItem, Stack, TextField } from '@mui/material'
import { useSearchParams } from 'react-router'
import { ticketPriorityLabels, ticketPriorityValues, ticketStatusLabels, ticketStatusValues } from '../api/enums'
import { readTicketFilters, withFilter, type TicketFilterValues } from '../ticketFilters'

interface Option {
  value: number
  label: string
}

const statusOptions = ticketStatusValues.map((value) => ({ value, label: ticketStatusLabels[value] }))
const priorityOptions = ticketPriorityValues.map((value) => ({ value, label: ticketPriorityLabels[value] }))

function TicketFilters() {
  return (
    <Stack direction="row" spacing={2}>
      <FilterSelect name="status" label="Status" options={statusOptions} />
      <FilterSelect name="priority" label="Priority" options={priorityOptions} />
    </Stack>
  )
}

function FilterSelect({ name, label, options }: { name: keyof TicketFilterValues; label: string; options: Option[] }) {
  const [search, setSearch] = useSearchParams()

  return (
    <TextField
      select
      size="small"
      label={label}
      value={readTicketFilters(search)[name] ?? ''}
      onChange={(event) => setSearch(withFilter(search, name, event.target.value))}
      slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
      sx={{ minWidth: 140 }}
    >
      <MenuItem value="">All</MenuItem>
      {options.map((option) => (
        <MenuItem key={option.value} value={option.value}>
          {option.label}
        </MenuItem>
      ))}
    </TextField>
  )
}

export default TicketFilters
