import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { Truck } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { Button, Card, ErrorBox, Field, Input } from '../../components/ui'

export default function LoginPage() {
  const { login, isAuthenticated } = useAuth()
  const nav = useNavigate()
  const loc = useLocation()
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<unknown>(null)
  const [loading, setLoading] = useState(false)

  if (isAuthenticated) return <Navigate to="/admin" replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      await login(phone, password)
      nav((loc.state as { from?: string })?.from ?? '/admin', { replace: true })
    } catch (err) {
      setError(err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="grid min-h-dvh place-items-center bg-brand-900 px-4">
      <Card className="w-full max-w-sm">
        <div className="mb-6 flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-xl bg-accent-500 text-white"><Truck /></span>
          <div><div className="text-lg font-bold">অয়ন ট্রান্সপোর্ট</div><div className="text-sm text-slate-500">Admin login</div></div>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Mobile number"><Input required inputMode="numeric" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="username" /></Field>
          <Field label="Password"><Input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" /></Field>
          <ErrorBox error={error} />
          <Button type="submit" className="w-full" loading={loading}>Login</Button>
        </form>
      </Card>
    </div>
  )
}
