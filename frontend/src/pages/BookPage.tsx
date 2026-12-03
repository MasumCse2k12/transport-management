import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useMutation, useQuery } from '@tanstack/react-query'
import { CheckCircle2, Copy } from 'lucide-react'
import { api, ApiError } from '../lib/api'
import { useI18n } from '../lib/i18n'
import { defaultPickupInput, localInputToIso, taka } from '../lib/format'
import { useDebounced } from '../lib/useDebounced'
import { useCustomer } from '../lib/customer'
import PhoneVerify from '../components/PhoneVerify'
import { VEHICLE_TYPES, type BookingCreated, type FareBreakdown, type PricingRule, type VehicleType } from '../lib/types'
import { Button, Card, ErrorBox, Field, Input, Select, Textarea } from '../components/ui'

export default function BookPage() {
  const { t, lang } = useI18n()
  const [params] = useSearchParams()
  const initialType = (params.get('type') as VehicleType) ?? 'MINI_PICKUP'

  const [form, setForm] = useState({
    customerName: '', vehicleType: VEHICLE_TYPES.includes(initialType) ? initialType : 'MINI_PICKUP',
    pickupAddress: '', dropAddress: '', goodsDescription: '', scheduledAt: defaultPickupInput(),
    estimatedKm: '10', labourCount: '0', note: '',
  })
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value })

  const { session } = useCustomer()
  const pricing = useQuery({ queryKey: ['pricing'], queryFn: () => api.get<PricingRule[]>('/api/public/pricing') })

  // Live fare estimate (debounced so typing the distance doesn't spam the API)
  const estInput = useDebounced({ vehicleType: form.vehicleType, distanceKm: Number(form.estimatedKm), labourCount: Number(form.labourCount) })
  const estimate = useQuery({
    queryKey: ['estimate', estInput],
    queryFn: () => api.post<FareBreakdown>('/api/public/fare-estimate', estInput),
    enabled: estInput.distanceKm >= 0.5,
  })

  const create = useMutation({
    mutationFn: () => api.post<BookingCreated>('/api/customer/bookings', {
      ...form,
      scheduledAt: localInputToIso(form.scheduledAt),
      estimatedKm: Number(form.estimatedKm),
      labourCount: Number(form.labourCount),
    }),
  })
  const fe = create.error instanceof ApiError ? create.error.fieldErrors : {}

  const submit = (e: FormEvent) => {
    e.preventDefault()
    create.mutate()
  }

  if (create.data) return <Success data={create.data} />

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold text-brand-700 sm:text-3xl">{t('bookTitle')}</h1>
      <div className="mb-6 lg:max-w-[calc(100%-364px)]"><PhoneVerify /></div>
      <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card className="grid gap-4 sm:grid-cols-2">
          <Field label={t('yourName')} error={fe.customerName} className="sm:col-span-2">
            <Input required value={form.customerName} onChange={set('customerName')} autoComplete="name" />
          </Field>
          <Field label={t('vehicleType')} className="sm:col-span-2">
            <Select value={form.vehicleType} onChange={set('vehicleType')}>
              {pricing.data?.map((p) => (
                <option key={p.vehicleType} value={p.vehicleType}>{lang === 'bn' ? p.labelBn : p.labelEn}</option>
              ))}
            </Select>
          </Field>
          <Field label={t('pickup')} error={fe.pickupAddress} className="sm:col-span-2">
            <Input required value={form.pickupAddress} onChange={set('pickupAddress')} />
          </Field>
          <Field label={t('drop')} error={fe.dropAddress} className="sm:col-span-2">
            <Input required value={form.dropAddress} onChange={set('dropAddress')} />
          </Field>
          <Field label={t('when')} error={fe.scheduledAt}>
            <Input required type="datetime-local" value={form.scheduledAt} onChange={set('scheduledAt')} />
          </Field>
          <Field label={t('distance')} error={fe.estimatedKm}>
            <Input required type="number" min="0.5" max="1000" step="0.5" inputMode="decimal" value={form.estimatedKm} onChange={set('estimatedKm')} />
          </Field>
          <Field label={t('labour')}>
            <Select value={form.labourCount} onChange={set('labourCount')}>
              {[0, 1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
            </Select>
          </Field>
          <Field label={t('goods')}>
            <Input value={form.goodsDescription} onChange={set('goodsDescription')} placeholder={lang === 'bn' ? 'যেমন: আসবাবপত্র, ধান, সিমেন্ট' : 'e.g. furniture, rice, cement'} />
          </Field>
          <Field label={t('note')} className="sm:col-span-2">
            <Textarea value={form.note} onChange={set('note')} />
          </Field>
        </Card>

        {/* Fare summary — sticky on desktop, inline on mobile */}
        <div className="lg:sticky lg:top-24 lg:self-start">
          <Card className="space-y-3">
            <h2 className="text-lg font-semibold">{t('estimate')}</h2>
            {estimate.data ? (
              <>
                <div className="text-4xl font-bold text-accent-500">{taka(estimate.data.total, lang)}</div>
                <dl className="space-y-1 text-sm text-slate-600">
                  <Row k="Base" v={taka(estimate.data.baseFare, lang)} />
                  <Row k={`${form.estimatedKm} km`} v={taka(estimate.data.distanceCharge, lang)} />
                  {estimate.data.labourCharge > 0 && <Row k={t('labour')} v={taka(estimate.data.labourCharge, lang)} />}
                  <Row k={t('minFare')} v={taka(estimate.data.minimumFare, lang)} />
                  <Row k={t('estHours')} v={`${estimate.data.estimatedHours} ${t('hours')}`} />
                </dl>
              </>
            ) : <div className="text-slate-400">—</div>}
            <p className="text-xs text-slate-500">{t('fareNote')}</p>
            <ErrorBox error={create.error} />
            {!session && <p className="text-sm font-medium text-amber-700">{t('verifyDesc')}</p>}
            <Button type="submit" variant="accent" className="w-full text-lg" loading={create.isPending} disabled={!session}>
              {create.isPending ? t('submitting') : t('submit')}
            </Button>
          </Card>
        </div>
      </form>
    </div>
  )
}

const Row = ({ k, v }: { k: string; v: string }) => (
  <div className="flex justify-between"><dt>{k}</dt><dd className="font-medium text-slate-800">{v}</dd></div>
)

function Success({ data }: { data: BookingCreated }) {
  const { t, lang } = useI18n()
  return (
    <div className="mx-auto max-w-lg px-4 py-12">
      <Card className="text-center">
        <CheckCircle2 className="mx-auto size-16 text-emerald-500" />
        <h1 className="mt-3 text-2xl font-bold">{t('successTitle')}</h1>
        <p className="mt-4 text-slate-600">{t('yourCode')}</p>
        <button onClick={() => navigator.clipboard?.writeText(data.bookingCode)} className="mx-auto mt-1 flex items-center gap-2 rounded-xl bg-brand-50 px-5 py-3 font-mono text-3xl font-bold tracking-wider text-brand-700">
          {data.bookingCode} <Copy className="size-5" />
        </button>
        <p className="mt-3 text-sm text-slate-600">{t('saveCode')}</p>
        <div className="mt-4 text-2xl font-bold text-accent-500">{taka(data.estimatedFare, lang)}</div>
        <div className="mt-4 rounded-xl bg-pink-50 p-3 text-sm">
          {t('advanceHint')} <b className="text-pink-700">{data.bkashNumber}</b>
        </div>
        <Link to={`/track?code=${data.bookingCode}`} className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-brand-600 px-6 font-semibold text-white">
          {t('navTrack')}
        </Link>
      </Card>
    </div>
  )
}
