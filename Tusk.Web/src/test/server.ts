import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'

export const API = 'http://api.test'

export const server = setupServer(http.get(`${API}/api/labels`, () => HttpResponse.json([])))
