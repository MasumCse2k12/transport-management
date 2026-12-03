import { createContext, useContext, useState, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { api, tokenStore } from './api'
import type { TokenResponse } from './types'

interface AuthState {
  name: string | null
  isAuthenticated: boolean
  login: (phone: string, password: string) => Promise<void>
  logout: () => void
}

const AuthCtx = createContext<AuthState | null>(null)

function tokenValid() {
  const t = tokenStore.get()
  if (!t) return false
  try {
    const payload = JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return payload.exp * 1000 > Date.now()
  } catch {
    return false
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authed, setAuthed] = useState(tokenValid)
  const [name, setName] = useState<string | null>(() => localStorage.getItem('ayon.name'))

  const login = async (phone: string, password: string) => {
    const res = await api.post<TokenResponse>('/api/auth/login', { phone, password })
    tokenStore.set(res.accessToken)
    localStorage.setItem('ayon.name', res.fullName)
    setName(res.fullName)
    setAuthed(true)
  }
  const logout = () => {
    tokenStore.clear()
    localStorage.removeItem('ayon.name')
    setAuthed(false)
  }
  return <AuthCtx.Provider value={{ name, isAuthenticated: authed, login, logout }}>{children}</AuthCtx.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthCtx)
  if (!ctx) throw new Error('useAuth outside provider')
  return ctx
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth()
  const loc = useLocation()
  if (!isAuthenticated) return <Navigate to="/admin/login" state={{ from: loc.pathname }} replace />
  return <>{children}</>
}
