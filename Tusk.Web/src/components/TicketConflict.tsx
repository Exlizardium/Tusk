import { Typography } from '@mui/material'
import type { TicketDto } from '../api/types'
import type { ConflictField } from '../mergeTicketEdit'
import ConflictAlert, { TheirVersion } from './ConflictAlert'
import FormattedText from './FormattedText'

function TicketConflict({ latest, fields }: { latest: TicketDto; fields: ConflictField[] }) {
  return (
    <ConflictAlert>
      {fields.includes('title') && (
        <TheirVersion label="Their title">
          <Typography sx={{ overflowWrap: 'anywhere' }}>{latest.title}</Typography>
        </TheirVersion>
      )}
      {fields.includes('description') && (
        <TheirVersion label="Their description">
          {latest.description ? (
            <FormattedText markdown={latest.description} />
          ) : (
            <Typography color="textSecondary">They removed the description.</Typography>
          )}
        </TheirVersion>
      )}
    </ConflictAlert>
  )
}

export default TicketConflict
