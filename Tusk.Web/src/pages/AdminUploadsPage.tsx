import {
  Box,
  Button,
  LinearProgress,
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
import type { UploadUsageDto } from '../api/types'
import { uploadUsageQuery, useDoubleUploadLimit } from '../api/uploadUsage'
import ErrorAlert from '../components/ErrorAlert'
import Loading from '../components/Loading'
import { formatDateTime, formatFileSize } from '../format'

const wideOnlySx = { display: { xs: 'none', md: 'table-cell' } }
const phoneOnlySx = { display: { xs: 'block', md: 'none' } }

function AdminUploadsPage() {
  const { data, error, refetch } = useQuery(uploadUsageQuery)
  const doubleLimit = useDoubleUploadLimit()

  return (
    <>
      <Typography variant="h4" component="h1" gutterBottom>
        Upload limits
      </Typography>
      <Typography color="textSecondary" sx={{ mb: 3 }}>
        Everyone can upload 200 MB in 24 hours. People who have used up their limit, or almost, show up here. You can
        double someone's limit for the next 24 hours.
      </Typography>
      {doubleLimit.error && (
        <Box sx={{ mb: 2 }}>
          <ErrorAlert error={doubleLimit.error} />
        </Box>
      )}
      {!data && !error && <Loading />}
      {!data && error && <ErrorAlert error={error} onRetry={() => refetch()} />}
      {data?.length === 0 && <Typography>Nobody has reached their limit.</Typography>}
      {data && data.length > 0 && (
        <UsageTable
          people={data}
          savingId={doubleLimit.isPending ? doubleLimit.variables : undefined}
          onDouble={(userId) => doubleLimit.mutate(userId)}
        />
      )}
    </>
  )
}

interface UsageTableProps {
  people: UploadUsageDto[]
  savingId?: string
  onDouble: (userId: string) => void
}

function UsageTable({ people, savingId, onDouble }: UsageTableProps) {
  return (
    <TableContainer component={Paper}>
      <Table sx={{ tableLayout: 'fixed' }}>
        <TableHead>
          <TableRow>
            <TableCell>Name</TableCell>
            <TableCell sx={wideOnlySx}>Email</TableCell>
            <TableCell>Used in 24 hours</TableCell>
            <TableCell sx={{ width: { xs: 120, sm: 200 } }}>Limit</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {people.map((person) => (
            <TableRow key={person.userId}>
              <TableCell>
                <Typography variant="body2" noWrap title={person.fullName}>
                  {person.fullName}
                </Typography>
                <Typography variant="caption" color="textSecondary" noWrap title={person.email} sx={phoneOnlySx}>
                  {person.email}
                </Typography>
              </TableCell>
              <TableCell sx={wideOnlySx}>
                <Typography variant="body2" noWrap title={person.email}>
                  {person.email}
                </Typography>
              </TableCell>
              <TableCell>
                <Usage person={person} />
              </TableCell>
              <TableCell>
                {person.doubledUntil ? (
                  <Typography variant="body2">Doubled until {formatDateTime(person.doubledUntil)}</Typography>
                ) : (
                  <Button
                    size="small"
                    variant="outlined"
                    aria-label={`Double the limit of ${person.fullName}`}
                    loading={savingId === person.userId}
                    disabled={savingId !== undefined}
                    onClick={() => onDouble(person.userId)}
                  >
                    Double
                  </Button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  )
}

function Usage({ person: { fullName, usedBytes, limitBytes } }: { person: UploadUsageDto }) {
  const percent = Math.min(100, (usedBytes / limitBytes) * 100)

  return (
    <>
      <Typography variant="body2">
        {formatFileSize(usedBytes)} of {formatFileSize(limitBytes)}
      </Typography>
      <LinearProgress
        variant="determinate"
        value={percent}
        color={percent > 90 ? 'warning' : 'primary'}
        aria-label={`Used by ${fullName}`}
        sx={{ mt: 0.5, maxWidth: 200 }}
      />
    </>
  )
}

export default AdminUploadsPage
