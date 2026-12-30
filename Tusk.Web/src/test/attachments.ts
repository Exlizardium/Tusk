import { delay, http, HttpResponse } from 'msw'
import type { AttachmentDto } from '../api/types'
import { API, server } from './server'

export const attachment = (id: string, fileName = `${id}.txt`, contentType = 'text/plain'): AttachmentDto => ({
  id,
  fileName,
  contentType,
  size: 2048,
})

export function mockUploads(...results: (AttachmentDto | string)[]) {
  const calls = {
    uploads: 0,
    deleted: [] as string[],
    fileNames: [] as string[],
    holdUntil: undefined as Promise<void> | undefined,
  }
  server.use(
    http.post(`${API}/api/attachments`, async ({ request }) => {
      const file = (await request.formData()).get('file')
      calls.fileNames.push(file instanceof File ? file.name : 'not a file')
      const result = results[calls.uploads++]
      await (calls.holdUntil ?? delay(20))
      return typeof result === 'string'
        ? new HttpResponse(result, { status: 400, headers: { 'Content-Type': 'text/plain' } })
        : HttpResponse.json(result, { status: 201 })
    }),
    http.delete(`${API}/api/attachments/:id`, ({ params }) => {
      calls.deleted.push(String(params.id))
      return new HttpResponse(null, { status: 204 })
    }),
  )
  return calls
}
