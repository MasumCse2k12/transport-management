import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Phone } from 'lucide-react'
import { api } from '../../lib/api'
import { dateTime, taka } from '../../lib/format'
import type { BookingDetail, Driver, Payment, Vehicle } from '../../lib/types'
import { Button, Card, ErrorBox, Field, Input, Select, Spinner, StatusBadge } from '../../components/ui'

export default function BookingDetailPage() {
  const { id } = useParams()
  const qc = useQueryClient()
  const key = ['booking', id]
  const { data: b, isLoading, error } = useQuery({ queryKey: key, queryFn: () => api.get<BookingDetail>(`/api/admin/bookings/${id}`) })

  const action = useMutation({
    mutationFn: ({ path, body }: { path: string; body?: unknown }) => api.post<BookingDetail>(`/api/admin/bookings/${id}/${path}`, body),
    onSuccess: (d) => { qc.setQueryData(key, d); qc.invalidateQueries({ queryKey: ['bookings'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }) },
  })

  if (isLoading) return <Spinner />
  if (error || !b) return <ErrorBox error={error} />
  const s = b.summary
  const can = (x: string) => b.allowedNext.includes(x as never)

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <Link to="/admin/bookings" className="inline-flex items-center gap-1 text-sm text-slate-500"><ArrowLeft className="size-4" /> Bookings</Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-mono text-2xl font-bold">{s.bookingCode}</h1>
        <StatusBadge status={s.status} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="space-y-2 text-sm">
          <Row k="Customer" v={<>{s.customerName} · <a className="inline-flex items-center gap-1 text-brand-600" href={`tel:${s.customerPhone}`}><Phone className="size-3" />{s.customerPhone}</a></>} />
          <Row k="Pickup" v={s.pickupAddress} />
          <Row k="Drop" v={s.dropAddress} />
          <Row k="When" v={`${dateTime(s.scheduledAt)} → ${dateTime(b.estimatedEndAt)}`} />
          <Row k="Type" v={s.vehicleType} />
          <Row k="Distance / loaders" v={`${b.estimatedKm} km · ${b.labourCount}`} />
          {b.goodsDescription && <Row k="Goods" v={b.goodsDescription} />}
          {b.customerNote && <Row k="Note" v={b.customerNote} />}
          {b.cancelReason && <Row k="Cancel reason" v={b.cancelReason} />}
          <Row k="Vehicle / driver" v={s.vehicleRegistration ? `${s.vehicleRegistration} · ${b.driverName} (${b.driverPhone})` : '—'} />
          <Row k="Fare" v={<>{taka(s.estimatedFare)} est.{s.finalFare != null && <> · <b>{taka(s.finalFare)} final</b></>}</>} />
          <Row k="Paid (verified)" v={<b className="text-emerald-600">{taka(b.paidAmount)}</b>} />
        </Card>

        <Card className="space-y-4">
          <h2 className="font-semibold">Actions</h2>
          <ErrorBox error={action.error} />
          {can('CONFIRMED') && s.status === 'PENDING' && <ConfirmBox estimated={s.estimatedFare} busy={action.isPending} onConfirm={(finalFare) => action.mutate({ path: 'confirm', body: { finalFare } })} />}
          {can('ASSIGNED') && <AssignBox type={s.vehicleType} busy={action.isPending} onAssign={(vehicleId, driverId) => action.mutate({ path: 'assign', body: { vehicleId, driverId } })} />}
          <div className="flex flex-wrap gap-2">
            {can('IN_PROGRESS') && <Button loading={action.isPending} onClick={() => action.mutate({ path: 'start' })}>Start trip</Button>}
            {s.status === 'ASSIGNED' && <Button variant="outline" onClick={() => action.mutate({ path: 'unassign' })}>Un-assign</Button>}
            {can('COMPLETED') && <CompleteBox estimated={s.finalFare ?? s.estimatedFare} onComplete={(finalFare) => action.mutate({ path: 'complete', body: { finalFare } })} />}
            {can('CANCELLED') && (
              <Button variant="danger" onClick={() => {
                const reason = prompt('Cancel reason?')
                if (reason) action.mutate({ path: 'cancel', body: { reason } })
              }}>Cancel booking</Button>
            )}
          </div>
          {b.allowedNext.length === 0 && <p className="text-sm text-slate-500">No further actions — booking is {s.status.toLowerCase()}.</p>}
        </Card>
      </div>

      <PaymentsCard bookingId={b.summary.id} payments={b.payments} onChange={() => qc.invalidateQueries({ queryKey: key })} />

      <Card>
        <h2 className="mb-3 font-semibold">History</h2>
        <ul className="space-y-2 text-sm">
          {b.history.map((h, i) => (
            <li key={i} className="flex flex-wrap justify-between gap-2 border-b border-slate-100 pb-2">
              <span><b>{h.fromStatus ?? '∅'} → {h.toStatus}</b>{h.note && <span className="text-slate-500"> · {h.note}</span>}</span>
              <span className="text-slate-500">{h.changedBy} · {dateTime(h.changedAt)}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}

const Row = ({ k, v }: { k: string; v: ReactNode }) => (
  <div className="grid grid-cols-[120px_1fr] gap-2"><span className="text-slate-500">{k}</span><span>{v}</span></div>
)

function ConfirmBox({ estimated, busy, onConfirm }: { estimated: number; busy: boolean; onConfirm: (f: number) => void }) {
  const [fare, setFare] = useState(String(estimated))
  return (
    <div className="flex items-end gap-2">
      <Field label="Agreed fare (৳)" className="flex-1"><Input type="number" value={fare} onChange={(e) => setFare(e.target.value)} /></Field>
      <Button loading={busy} onClick={() => onConfirm(Number(fare))}>Confirm</Button>
    </div>
  )
}

function AssignBox({ type, busy, onAssign }: { type: string; busy: boolean; onAssign: (v: number, d: number) => void }) {
  const vehicles = useQuery({ queryKey: ['admin-vehicles'], queryFn: () => api.get<Vehicle[]>('/api/admin/vehicles') })
  const drivers = useQuery({ queryKey: ['drivers'], queryFn: () => api.get<Driver[]>('/api/admin/drivers') })
  const [v, setV] = useState('')
  const [d, setD] = useState('')
  const available = (vehicles.data ?? []).filter((x) => x.status === 'AVAILABLE')
    .sort((a, b) => Number(b.vehicleType === type) - Number(a.vehicleType === type))
  return (
    <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <Field label="Vehicle">
        <Select value={v} onChange={(e) => setV(e.target.value)}>
          <option value="">Select…</option>
          {available.map((x) => <option key={x.id} value={x.id}>{x.registrationNo} ({x.vehicleType === type ? '✓ ' : ''}{x.model})</option>)}
        </Select>
      </Field>
      <Field label="Driver">
        <Select value={d} onChange={(e) => setD(e.target.value)}>
          <option value="">Select…</option>
          {drivers.data?.filter((x) => x.active).map((x) => <option key={x.id} value={x.id}>{x.fullName}</option>)}
        </Select>
      </Field>
      <Button loading={busy} disabled={!v || !d} onClick={() => onAssign(Number(v), Number(d))}>Assign</Button>
    </div>
  )
}

function CompleteBox({ estimated, onComplete }: { estimated: number; onComplete: (f: number) => void }) {
  return (
    <Button variant="accent" onClick={() => {
      const f = prompt('Final fare (৳)', String(estimated))
      if (f) onComplete(Number(f))
    }}>Complete trip</Button>
  )
}

function PaymentsCard({ bookingId, payments, onChange }: { bookingId: number; payments: Payment[]; onChange: () => void }) {
  const [cash, setCash] = useState('')
  const addCash = useMutation({
    mutationFn: () => api.post(`/api/admin/bookings/${bookingId}/payments/cash`, { amount: Number(cash) }),
    onSuccess: () => { setCash(''); onChange() },
  })
  const review = useMutation({
    mutationFn: ({ pid, approve }: { pid: number; approve: boolean }) => api.post(`/api/admin/payments/${pid}/review`, { approve }),
    onSuccess: onChange,
  })
  return (
    <Card>
      <h2 className="mb-3 font-semibold">Payments</h2>
      <ErrorBox error={addCash.error ?? review.error} />
      <ul className="mb-4 space-y-2 text-sm">
        {payments.length === 0 && <li className="text-slate-500">No payments yet.</li>}
        {payments.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2">
            <span><b>{p.method}</b> {taka(p.amount)} {p.transactionId && <span className="font-mono">· {p.transactionId}</span>} {p.senderNumber && `· from ${p.senderNumber}`}</span>
            {p.status === 'PENDING' ? (
              <span className="flex gap-2">
                <Button className="min-h-9 py-1" onClick={() => review.mutate({ pid: p.id, approve: true })}>Verify</Button>
                <Button className="min-h-9 py-1" variant="danger" onClick={() => review.mutate({ pid: p.id, approve: false })}>Reject</Button>
              </span>
            ) : <span className={p.status === 'VERIFIED' ? 'text-emerald-600' : 'text-red-600'}>{p.status}</span>}
          </li>
        ))}
      </ul>
      <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); addCash.mutate() }}>
        <Field label="Record cash received (৳)" className="flex-1"><Input required type="number" min="1" value={cash} onChange={(e) => setCash(e.target.value)} /></Field>
        <Button type="submit" variant="outline" loading={addCash.isPending}>Add</Button>
      </form>
    </Card>
  )
}
