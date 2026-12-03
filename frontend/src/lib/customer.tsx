import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

/** OTP-verified customer session (JWT whose subject is the phone number). */
export interface CustomerSession {
  token: string
  phone: string
  expiresAt: string
}

const KEY = 'ayon.customer'
export const CUSTOMER_LOGOUT_EVENT = 'ayon:customer-logout'

export const customerStore = {
  get(): CustomerSession | null {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as CustomerSession | null
      return s && new Date(s.expiresAt).getTime() > Date.now() ? s : null
    } catch {
      return null
    }
  },
  set: (s: CustomerSession) => localStorage.setItem(KEY, JSON.stringify(s)),
  clear: () => {
    localStorage.removeItem(KEY)
    window.dispatchEvent(new Event(CUSTOMER_LOGOUT_EVENT))
  },
}

const Ctx = createContext<{ session: CustomerSession | null; signIn: (s: CustomerSession) => void; signOut: () => void } | null>(null)

export function CustomerProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState(customerStore.get)
  useEffect(() => {
    // api.ts clears the session on a 401 (expired token) → reflect it in the UI
    const onLogout = () => setSession(null)
    window.addEventListener(CUSTOMER_LOGOUT_EVENT, onLogout)
    return () => window.removeEventListener(CUSTOMER_LOGOUT_EVENT, onLogout)
  }, [])
  const signIn = (s: CustomerSession) => { customerStore.set(s); setSession(s) }
  const signOut = () => customerStore.clear()
  return <Ctx.Provider value={{ session, signIn, signOut }}>{children}</Ctx.Provider>
}

export function useCustomer() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useCustomer outside provider')
  return ctx
}
