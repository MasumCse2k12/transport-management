import { customerStore } from './customer'

const TOKEN_KEY = 'ayon.token'
/** From ayon_transport.env (VITE_API_BASE_URL). Empty → same origin. */
const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '')

export class ApiError extends Error {
  status: number
  fieldErrors: Record<string, string>
  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message)
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  const token = tokenStore.get()
  if (token && path.startsWith('/api/admin')) headers.Authorization = `Bearer ${token}`
  const customer = customerStore.get()
  if (customer && path.startsWith('/api/customer')) headers.Authorization = `Bearer ${customer.token}`

  const res = await fetch(API_BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })

  if (res.status === 401 && path.startsWith('/api/admin')) {
    tokenStore.clear()
    window.location.assign('/admin/login')
  }
  if (res.status === 401 && path.startsWith('/api/customer')) {
    customerStore.clear()   // session expired → UI asks for the OTP again
  }
  if (!res.ok) {
    // Backend returns RFC 9457 ProblemDetail
    const problem = await res.json().catch(() => ({}))
    throw new ApiError(res.status, problem.detail ?? `Request failed (${res.status})`, problem.errors ?? {})
  }
  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  put: <T>(path: string, body: unknown) => request<T>('PUT', path, body),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
}

export function qs(params: Record<string, string | number | undefined | null>) {
  const s = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') s.set(k, String(v))
  })
  const str = s.toString()
  return str ? `?${str}` : ''
}
