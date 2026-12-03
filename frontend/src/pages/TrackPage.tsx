import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { useMutation } from '@tanstack/react-query'
import { Phone } from 'lucide-react'
import { api } from '../lib/api'
import { useI18n } from '../lib/i18n'
import { dateTime, taka } from '../lib/format'
import type { Payment, PaymentMethod, Tracking } from '../lib/types'
import { Button, Card, ErrorBox, Field, Input, Select, StatusBadge } from '../components/ui'

export default function TrackPage() {
  const { t, st, lang } = useI18n()
  const [params] = useSearchParams()
  const [code, setCode] = useState(params.get('code') ?? '')
  const [phone, setPhone] = useState('')

  const track = useMutation({ mutationFn: () => api.post<Tracking>('/api/public/bookings/track', { bookingCode: code, phone }) })
  const cancel = useMutation({
    mutationFn: () => api.post<void>('/api/public/bookings/cancel', { bookingCode: code, phone }),
    onSuccess: () => track.mutate(),
  })
  const b = track.data

  const search = (e: FormEvent) => { e.preventDefault(); track.mutate() }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <h1 className="text-2xl font-bold text-brand-700 sm:text-3xl">{t('trackTitle')}</h1>
      <Card>
        <form onSubmit={search} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <Field label={t('bookingCode')}>
            <Input required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="AYN-XXXXXX" className="font-mono uppercase" />
          </Field>
          <Field label={t('phone')}>
            <Input required inputMode="numeric" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01XXXXXXXXX" />
          </Field>
          <Button type="submit" loading={track.isPending}>{t('track')}</Button>
        </form>
        {track.error && <div className="mt-4"><ErrorBox error={t('notFound')} /></div>}
      </Card>

      {b && (
        <>
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xl font-bold">{b.bookingCode}</span>
              <StatusBadge status={b.status} label={st(b.status)} />
            </div>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <Info k={t('pickup')} v={b.pickupAddress} />
              <Info k={t('drop')} v={b.dropAddress} />
              <Info k={t('when')} v={dateTime(b.scheduledAt, lang)} />
              <Info k={t('fare')} v={taka(b.finalFare ?? b.estimatedFare, lang)} />
              <Info k={t('paid')} v={taka(b.paidAmount, lang)} />
              {b.vehicleRegistration && <Info k={t('vehicle')} v={b.vehicleRegistration} />}
            </dl>
            {b.driverName && (
              <a href={`tel:${b.driverPhone}`} className="flex items-center justify-between rounded-xl bg-indigo-50 p-3">
                <span><span className="text-sm text-slate-500">{t('driver')}</span><br /><b>{b.driverName}</b></span>
                <span className="flex items-center gap-2 font-semibold text-indigo-700"><Phone className="size-4" />{b.driverPhone}</span>
              </a>
            )}
            {(b.status === 'PENDING' || b.status === 'CONFIRMED') && (
              <Button variant="danger" loading={cancel.isPending} onClick={() => confirm(t('cancelConfirm')) && cancel.mutate()}>
                {t('cancelBooking')}
              </Button>
            )}
          </Card>

          <Card>
            <h2 className="mb-3 font-semibold">{t('timeline')}</h2>
            <ol className="relative space-y-4 border-l-2 border-brand-100 pl-5">
              {b.history.map((h, i) => (
                <li key={i} className="relative">
                  <span className="absolute -left-[27px] top-1 size-3 rounded-full bg-brand-500 ring-4 ring-white" />
                  <div className="font-medium">{st(h.toStatus)}</div>
                  <div className="text-xs text-slate-500">{dateTime(h.changedAt, lang)}{h.note ? ` · ${h.note}` : ''}</div>
                </li>
              ))}
            </ol>
          </Card>

          {b.status !== 'CANCELLED' && <PaymentForm code={b.bookingCode} phone={phone} payments={b.payments} onDone={() => track.mutate()} />}
        </>
      )}
    </div>
  )
}

const Info = ({ k, v }: { k: string; v: string }) => (
  <div><dt className="text-slate-500">{k}</dt><dd className="font-medium">{v}</dd></div>
)

function PaymentForm({ code, phone, payments, onDone }: { code: string; phone: string; payments: Payment[]; onDone: () => void }) {
  const { t, lang } = useI18n()
  const [f, setF] = useState({ method: 'BKASH' as PaymentMethod, amount: '', transactionId: '', senderNumber: phone })
  const submit = useMutation({
    mutationFn: () => api.post<Payment>('/api/public/payments', { ...f, bookingCode: code, phone, amount: Number(f.amount) }),
    onSuccess: () => { setF({ ...f, amount: '', transactionId: '' }); onDone() },
  })
  return (
    <Card>
      <h2 className="mb-3 font-semibold">{t('payBkash')}</h2>
      {payments.length > 0 && (
        <ul className="mb-4 space-y-1 text-sm">
          {payments.map((p) => (
            <li key={p.id} className="flex justify-between rounded-lg bg-slate-50 px-3 py-2">
              <span>{p.method} {p.transactionId && <span className="font-mono">· {p.transactionId}</span>}</span>
              <span>{taka(p.amount, lang)} · <b>{p.status}</b></span>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={(e) => { e.preventDefault(); submit.mutate() }} className="grid gap-3 sm:grid-cols-2">
        <Field label={t('method')}>
          <Select value={f.method} onChange={(e) => setF({ ...f, method: e.target.value as PaymentMethod })}>
            <option value="BKASH">bKash</option>
            <option value="NAGAD">Nagad</option>
          </Select>
        </Field>
        <Field label={t('amount')}>
          <Input required type="number" min="1" inputMode="numeric" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
        </Field>
        <Field label={t('trxId')}>
          <Input required value={f.transactionId} onChange={(e) => setF({ ...f, transactionId: e.target.value.toUpperCase() })} className="font-mono" />
        </Field>
        <Field label={t('sender')}>
          <Input required inputMode="numeric" value={f.senderNumber} onChange={(e) => setF({ ...f, senderNumber: e.target.value })} />
        </Field>
        <div className="sm:col-span-2 space-y-2">
          <ErrorBox error={submit.error} />
          {submit.isSuccess && <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{t('paymentSent')}</div>}
          <Button type="submit" loading={submit.isPending} className="w-full sm:w-auto">{t('send')}</Button>
        </div>
      </form>
    </Card>
  )
}
