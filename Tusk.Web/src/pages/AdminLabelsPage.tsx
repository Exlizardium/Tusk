import {
  Box,
  Button,
  IconButton,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { labelsQuery } from '../api/labels'
import type { LabelListItemDto } from '../api/types'
import CaveIcon from '../components/CaveIcon'
import ErrorAlert from '../components/ErrorAlert'
import { LabelChip } from '../components/LabelChips'
import { DeleteLabelDialog, LabelFormDialog } from '../components/LabelDialogs'
import Loading from '../components/Loading'
import UnsavedChangesGuard from '../components/UnsavedChangesGuard'

type OpenDialog = { action: 'create' } | { action: 'edit' | 'delete'; label: LabelListItemDto }

function AdminLabelsPage() {
  const { data, error, refetch } = useQuery({ ...labelsQuery, staleTime: 0 })
  const [dialog, setDialog] = useState<OpenDialog>()
  const closeDialog = () => setDialog(undefined)

  return (
    <UnsavedChangesGuard>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 2, mb: 1 }}>
        <Typography variant="h4" component="h1">
          Manage labels
        </Typography>
        <Button variant="contained" onClick={() => setDialog({ action: 'create' })}>
          New label
        </Button>
      </Box>
      <Typography color="textSecondary" sx={{ mb: 3 }}>
        Agents and admins can put these on tickets in every project. Customers don&apos;t see them.
      </Typography>
      {!data && !error && <Loading />}
      {!data && error && <ErrorAlert error={error} onRetry={() => refetch()} />}
      {data?.length === 0 && <Typography>There are no labels yet.</Typography>}
      {data && data.length > 0 && (
        <TableContainer component={Paper} sx={{ maxWidth: 600 }}>
          <Table sx={{ tableLayout: 'fixed' }}>
            <TableHead>
              <TableRow>
                <TableCell>Label</TableCell>
                <TableCell sx={{ width: 100 }}>Tickets</TableCell>
                <TableCell sx={{ width: 96 }} />
              </TableRow>
            </TableHead>
            <TableBody>
              {data.map((label) => (
                <TableRow key={label.id}>
                  <TableCell>
                    <LabelChip name={label.name} color={label.color} />
                  </TableCell>
                  <TableCell>{label.ticketCount}</TableCell>
                  <TableCell sx={{ py: 0, px: 1, whiteSpace: 'nowrap' }}>
                    <IconButton
                      size="small"
                      aria-label={`Edit ${label.name}`}
                      onClick={() => setDialog({ action: 'edit', label })}
                    >
                      <CaveIcon name="stick" fontSize="small" />
                    </IconButton>
                    <IconButton
                      size="small"
                      aria-label={`Delete ${label.name}`}
                      onClick={() => setDialog({ action: 'delete', label })}
                    >
                      <CaveIcon name="cross" fontSize="small" />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {dialog?.action === 'create' && <LabelFormDialog onClose={closeDialog} />}
      {dialog?.action === 'edit' && <LabelFormDialog label={dialog.label} onClose={closeDialog} />}
      {dialog?.action === 'delete' && <DeleteLabelDialog label={dialog.label} onClose={closeDialog} />}
    </UnsavedChangesGuard>
  )
}

export default AdminLabelsPage
