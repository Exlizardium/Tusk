import { Box, MenuItem, TextField } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { ticketPriorityLabels, ticketPriorityValues, ticketStatusLabels, ticketStatusValues } from '../api/enums'
import { assignableUsersQuery } from '../api/users'
import { NOT_CLOSED, UNASSIGNED, readTicketFilters, withFilter, type TicketFilterValues } from '../ticketFilters'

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
      {'assignedTo' in defaults && <AssigneeFilter defaults={defaults} />}
    </Box>
  )
}

function AssigneeFilter({ defaults }: TicketFiltersProps) {
  const [search] = useSearchParams()
  const people = useQuery(assignableUsersQuery())
  const selected = readTicketFilters(search, defaults).assignedTo
  const names = (people.data ?? []).map(({ fullName }) => fullName)
  const isShared = (name: string) => names.indexOf(name) !== names.lastIndexOf(name)
  const options = [
    { value: UNASSIGNED, label: 'Unassigned' },
    ...(people.data ?? []).map(({ id, fullName, email }) => ({
      value: id,
      label: isShared(fullName) ? `${fullName} (${email})` : fullName,
    })),
  ]
  if (selected && !options.some(({ value }) => value === selected)) {
    options.push({ value: selected, label: people.isPending ? 'Loading…' : 'Unknown person' })
  }

  return <FilterSelect name="assignedTo" label="Assigned to" options={options} defaults={defaults} />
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
      sx={{ minWidth: 140, maxWidth: 240 }}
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
