import { Box, MenuItem, TextField } from '@mui/material'
import { useSearchParams } from 'react-router'
import { ticketPriorityLabels, ticketPriorityValues, ticketStatusLabels, ticketStatusValues } from '../api/enums'
import { NOT_CLOSED, readTicketFilters, withFilter, type TicketFilterValues } from '../ticketFilters'

interface Option {
  value: string
  label: string
}

const statusOptions = ticketStatusValues.map((value) => ({ value: String(value), label: ticketStatusLabels[value] }))
const queueStatusOptions = [{ value: NOT_CLOSED, label: 'Not closed' }, ...statusOptions]
const priorityOptions = ticketPriorityValues.map((value) => ({
  value: String(value),
  label: ticketPriorityLabels[value],
}))
const assignmentOptions = [{ value: 'true', label: 'Unassigned' }]

interface TicketFiltersProps {
  defaults: TicketFilterValues
}

function TicketFilters({ defaults }: TicketFiltersProps) {
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
      <FilterSelect
        name="status"
        label="Status"
        options={defaults.status === NOT_CLOSED ? queueStatusOptions : statusOptions}
        defaults={defaults}
      />
      <FilterSelect name="priority" label="Priority" options={priorityOptions} defaults={defaults} />
      {defaults.unassigned && (
        <FilterSelect name="unassigned" label="Assigned to" options={assignmentOptions} defaults={defaults} />
      )}
    </Box>
  )
}

interface FilterSelectProps {
  name: keyof TicketFilterValues
  label: string
  options: Option[]
  defaults: TicketFilterValues
}

function FilterSelect({ name, label, options, defaults }: FilterSelectProps) {
  const [search, setSearch] = useSearchParams()

  return (
    <TextField
      select
      size="small"
      label={label}
      value={String(readTicketFilters(search, defaults)[name] ?? '')}
      onChange={(event) => setSearch(withFilter(search, name, event.target.value, defaults))}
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
