import { useMutation, useQuery } from '@tanstack/react-query'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import ErrorAlert from '../components/ErrorAlert'
import Loading from '../components/Loading'
import { renderWithQueryClient } from '../test/render'
import { API, server } from '../test/server'
import { ApiError } from './ApiError'
import { api } from './client'
import { shouldRetryQuery } from './queryClient'

describe('shouldRetryQuery', () => {
  it.each([
    [0, true],
    [500, true],
    [503, true],
    [400, false],
    [401, false],
    [403, false],
    [404, false],
    [409, false],
    [423, false],
  ])('first failure with status %i → retry: %s', (status, expected) => {
    expect(shouldRetryQuery(0, new ApiError(status, 'x'))).toBe(expected)
  })

  it('retries at most once', () => {
    expect(shouldRetryQuery(1, new ApiError(503, 'x'))).toBe(false)
  })

  it('does not retry errors that are not ApiErrors', () => {
    expect(shouldRetryQuery(0, new TypeError('bug in a component'))).toBe(false)
  })
})

function ProjectCount() {
  const query = useQuery({
    queryKey: ['projects'],
    queryFn: ({ signal }) => api.get<{ totalCount: number }>('/api/projects', { signal }),
  })
  if (query.isPending) return <Loading />
  if (query.isError) return <ErrorAlert error={query.error} onRetry={() => query.refetch()} />
  return <p>{query.data.totalCount} projects</p>
}

function countRequests(responses: Array<() => Response>) {
  let calls = 0
  server.use(
    http.get(`${API}/api/projects`, () => {
      const respond = responses[Math.min(calls, responses.length - 1)]
      calls += 1
      return respond()
    }),
  )
  return () => calls
}

describe('queries through the API client', () => {
  it('shows a loading state, then the data', async () => {
    countRequests([() => HttpResponse.json({ totalCount: 3 })])

    renderWithQueryClient(<ProjectCount />)

    expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeInTheDocument()
    expect(await screen.findByText('3 projects')).toBeInTheDocument()
  })

  it('shows a 403 immediately without retrying', async () => {
    const calls = countRequests([() => new HttpResponse(null, { status: 403 })])

    renderWithQueryClient(<ProjectCount />)

    expect(await screen.findByRole('alert')).toHaveTextContent("You don't have permission to do that.")
    expect(calls()).toBe(1)
  })

  it('retries a 503 once and shows the data if the retry succeeds', async () => {
    const calls = countRequests([
      () => new HttpResponse(null, { status: 503 }),
      () => HttpResponse.json({ totalCount: 5 }),
    ])

    renderWithQueryClient(<ProjectCount />)

    expect(await screen.findByText('5 projects')).toBeInTheDocument()
    expect(calls()).toBe(2)
  })

  it('shows the error after one failed retry, and "Try again" refetches', async () => {
    const calls = countRequests([
      () => HttpResponse.error(),
      () => HttpResponse.error(),
      () => HttpResponse.json({ totalCount: 1 }),
    ])

    renderWithQueryClient(<ProjectCount />)

    expect(await screen.findByRole('alert')).toHaveTextContent("Can't reach the server")
    expect(calls()).toBe(2)

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByText('1 projects')).toBeInTheDocument()
    expect(calls()).toBe(3)
  })
})

describe('mutations', () => {
  function CreateProject() {
    const mutation = useMutation({ mutationFn: () => api.post('/api/projects', { name: 'x' }) })
    return (
      <>
        <button onClick={() => mutation.mutate()}>Create</button>
        {mutation.isError && <ErrorAlert error={mutation.error} />}
      </>
    )
  }

  it('are never retried, even on a 503', async () => {
    let calls = 0
    server.use(
      http.post(`${API}/api/projects`, () => {
        calls += 1
        return new HttpResponse(null, { status: 503 })
      }),
    )

    renderWithQueryClient(<CreateProject />)
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('The request failed (503).')
    await waitFor(() => expect(calls).toBe(1))
  })
})

describe('ErrorAlert', () => {
  it('shows a generic message for errors that are not ApiErrors', () => {
    renderWithQueryClient(<ErrorAlert error={new TypeError('x is undefined')} />)

    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong. Please try again.')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
