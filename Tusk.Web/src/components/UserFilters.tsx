import { Box, MenuItem, TextField } from '@mui/material'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { roleLabels, roleValues } from '../api/enums'
import { readUserFilters, withUserFilter } from '../userFilters'

const TYPING_PAUSE = 300

function UserFilters() {
  const [search, setSearch] = useSearchParams()
  const { role } = readUserFilters(search)

  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, mb: 2 }}>
      <SearchField />
      <TextField
        select
        size="small"
        label="Role"
        value={role === undefined ? '' : String(role)}
        onChange={(event) => setSearch(withUserFilter(search, 'role', event.target.value))}
        slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
        sx={{ minWidth: 140 }}
      >
        <MenuItem value="">All</MenuItem>
        {roleValues.map((value) => (
          <MenuItem key={value} value={String(value)}>
            {roleLabels[value]}
          </MenuItem>
        ))}
      </TextField>
    </Box>
  )
}

function SearchField() {
  const [search, setSearch] = useSearchParams()
  const inAddress = readUserFilters(search).search
  const [text, setText] = useState(inAddress)
  const [lastInAddress, setLastInAddress] = useState(inAddress)
  const [lastWritten, setLastWritten] = useState(inAddress)

  if (inAddress !== lastInAddress) {
    setLastInAddress(inAddress)
    if (inAddress !== lastWritten) {
      setLastWritten(inAddress)
      setText(inAddress)
    }
  }

  useEffect(() => {
    const wanted = text.trim()
    if (wanted === inAddress.trim()) return
    const timer = setTimeout(() => {
      setLastWritten(wanted)
      setSearch(withUserFilter(search, 'search', wanted), { replace: true })
    }, TYPING_PAUSE)
    return () => clearTimeout(timer)
  }, [text, inAddress, search, setSearch])

  return (
    <TextField
      type="search"
      size="small"
      label="Name or email"
      value={text}
      onChange={(event) => setText(event.target.value)}
      sx={{ width: 260 }}
    />
  )
}

export default UserFilters
