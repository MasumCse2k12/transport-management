import { useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { useMutation, useQuery } from '@tanstack/react-query'
import { ChevronRight, Phone } from 'lucide-react'
import { api } from '../lib/api'
import { useCustomer } from '../lib/customer'
import { useI18n } from '../lib/i18n'
import { dateTime, taka } from '../lib/format'
import type { BookingSummary, Payment, PaymentMethod, Tracking } from '../lib/types'
import { Button, Card, ErrorBox, Field, Input, Select, StatusBadge } from '../components/ui'
import PhoneVerify from '../components/PhoneVerify'

export default function TrackPage() {
  const { t, st, lang } = useI18n()
  const { session } = useCustomer()
  const [params] = useSearchParams()
  const [code, setCode] = useState(params.get('code') ?? '')

  const mine = useQuery({
    queryKey: ['my-bookings', session?.phone],
    queryFn: () => api.get<BookingSummary[]>('/api/customer/bookings'),
    enabled: !!session,
  })
  const track = useMutation({ mutationFn: (c: string) => api.post<Tracking>('/api/customer/bookings/track', { bookingCode: c }) })
  const cancel = useMutation({
    mutationFn: (c: string) => api.post<void>('/api/customer/bookings/cancel', { bookingCode: c }),
    onSuccess: (_, c) => { track.mutate(c); mine.refetch() },
  })
  const b = track.data

  // Opened from the booking success screen (?code=...) → track it as soon as the phone is verified
  useEffect(() => {
    if (session && code && !track.data && !track.isPending) track.mutate(code)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session])

  const search = (e: FormEvent) => { e.preventDefault(); track.mutate(code) }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <h1 className="text-2xl font-bold text-brand-700 sm:text-3xl">{t('trackTitle')}</h1>
      <PhoneVerify />

      {session && (
        <>
          <Card>
            <form onSubmit={search} className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <Field label={t('bookingCode')} className="flex-1">
                <Input required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="AYN-XXXXXX" className="font-mono uppercase" />
              </Field>
              <Button type="submit" loading={track.isPending}>{t('track')}</Button>
            </form>
            {track.error && <div className="mt-4"><ErrorBox error={t('notFound')} /></div>}

            <h2 className="mb-2 mt-6 font-semibold">{t('myBookings')}</h2>
            {mine.data?.length === 0 && <p className="text-sm text-slate-500">{t('noBookings')}</p>}
            <ul className="divide-y divide-slate-100">
              {mine.data?.map((m) => (
                <li key={m.id}>
                  <button className="flex w-full items-center justify-between gap-2 py-3 text-left" onClick={() => { setCode(m.bookingCode); track.mutate(m.bookingCode) }}>
                    <span>
                      <span className="font-mono font-semibold">{m.bookingCode}</span>
                      <span className="block text-sm text-slate-500">{dateTime(m.scheduledAt, lang)} · {m.dropAddress}</span>
                    </span>
                    <span className="flex items-center gap-2"><StatusBadge status={m.status} label={st(m.status)} /><ChevronRight className="size-4 text-slate-400" /></span>
                  </button>
                </li>
              ))}
            </ul>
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
                <ErrorBox error={cancel.error} />
                {(b.status === 'PENDING' || b.status === 'CONFIRMED') && (
                  <Button variant="danger" loading={cancel.isPending} onClick={() => confirm(t('cancelConfirm')) && cancel.mutate(b.bookingCode)}>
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

              {b.status !== 'CANCELLED' && (
                <PaymentForm code={b.bookingCode} phone={session.phone} payments={b.payments} onDone={() => track.mutate(b.bookingCode)} />
              )}
            </>
          )}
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
    mutationFn: () => api.post<Payment>('/api/customer/payments', { ...f, bookingCode: code, amount: Number(f.amount) }),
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
        <div className="space-y-2 sm:col-span-2">
          <ErrorBox error={submit.error} />
          {submit.isSuccess && <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{t('paymentSent')}</div>}
          <Button type="submit" loading={submit.isPending} className="w-full sm:w-auto">{t('send')}</Button>
        </div>
      </form>
    </Card>
  )
}
