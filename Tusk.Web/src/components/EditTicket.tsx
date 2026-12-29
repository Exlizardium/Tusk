import { Box, Typography } from '@mui/material'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { ApiError } from '../api/ApiError'
import { ticketQuery, useUpdateTicketContent } from '../api/tickets'
import type { TicketDto } from '../api/types'
import { normalizeMarkdown } from '../markdown'
import { contentOf, isSameContent, mergeTicketEdit, type ConflictField, type TicketContent } from '../mergeTicketEdit'
import TicketForm from './TicketForm'

interface Conflict {
  latest: TicketDto
  fields: ConflictField[]
}

const isTicket = (body: unknown): body is TicketDto =>
  typeof body === 'object' && body !== null && 'version' in body && 'attachments' in body

function EditTicket({ ticket, onDone }: { ticket: TicketDto; onDone: () => void }) {
  const queryClient = useQueryClient()
  const query = ticketQuery(String(ticket.projectId), String(ticket.id))
  const updateContent = useUpdateTicketContent(String(ticket.projectId), String(ticket.id))
  const [base, setBase] = useState(() => contentOf(ticket))
  const [conflict, setConflict] = useState<Conflict>()

  const save = async (mine: TicketContent, latest: TicketDto): Promise<void> => {
    const { merged, conflicts } = mergeTicketEdit(base, mine, contentOf(latest))

    if (conflicts.length > 0) {
      setBase({ ...base, ...Object.fromEntries(conflicts.map((field) => [field, latest[field]])) })
      setConflict({ latest, fields: conflicts })
      return
    }

    if (!isSameContent(merged, contentOf(latest))) {
      try {
        await updateContent.mutateAsync({ ...merged, version: latest.version })
      } catch (error) {
        if (!(error instanceof ApiError) || error.status !== 409) throw error
        const newer = isTicket(error.body) ? error.body : await queryClient.fetchQuery({ ...query, staleTime: 0 })
        if (newer.version <= latest.version) throw error
        queryClient.setQueryData(query.queryKey, newer)
        return save(mine, newer)
      }
    }
    onDone()
  }

  return (
    <Box>
      <Typography variant="h5" component="h1" sx={{ mb: 2 }}>
        Edit ticket
      </Typography>
      <TicketForm
        defaultValues={{
          title: ticket.title,
          description: normalizeMarkdown(ticket.description ?? ''),
          priority: ticket.priority,
        }}
        attachments={ticket.attachments}
        descriptionRows={8}
        submitLabel={conflict ? 'Keep mine' : 'Save'}
        conflict={conflict}
        onCancel={onDone}
        onSubmit={({ title, description }, attachmentIds) => {
          const isUnchanged = description === normalizeMarkdown(base.description ?? '')
          const mine = { title, description: isUnchanged ? base.description : description || null, attachmentIds }
          return save(mine, conflict?.latest ?? ticket)
        }}
      />
    </Box>
  )
}

export default EditTicket
