import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { BadgeCheck, MessageCircle, Phone, ShieldCheck, Truck, Wallet } from 'lucide-react'
import { api } from '../lib/api'
import { useI18n } from '../lib/i18n'
import { BUSINESS, taka, waLink } from '../lib/format'
import type { PricingRule, Vehicle } from '../lib/types'
import { Card, Spinner } from '../components/ui'

export default function HomePage() {
  const { t, lang } = useI18n()
  const vehicles = useQuery({ queryKey: ['public-vehicles'], queryFn: () => api.get<Vehicle[]>('/api/public/vehicles') })
  const pricing = useQuery({ queryKey: ['pricing'], queryFn: () => api.get<PricingRule[]>('/api/public/pricing') })
  const priceOf = (v: Vehicle) => pricing.data?.find((p) => p.vehicleType === v.vehicleType)

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-700 via-brand-600 to-brand-500 text-white">
        <div className="absolute -left-24 -top-24 size-72 rounded-full bg-leaf-400/30 blur-2xl" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-8 px-4 py-12 md:grid-cols-2 md:py-20">
          <div>
            <h1 className="text-3xl font-bold leading-tight sm:text-4xl md:text-5xl">{t('heroTitle')}</h1>
            <p className="mt-4 text-lg text-brand-50/90">{t('heroSub')}</p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link to="/book" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-accent-500 px-6 text-lg font-semibold hover:bg-accent-600">
                <Truck className="size-5" /> {t('bookNow')}
              </Link>
              <a href={`tel:${BUSINESS.whatsapp}`} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-white/15 px-6 text-lg font-semibold hover:bg-white/25">
                <Phone className="size-5" /> {BUSINESS.whatsapp}
              </a>
            </div>
          </div>
          <img src="/business-card.jpeg" alt={BUSINESS.nameEn} className="w-full rounded-2xl shadow-2xl ring-4 ring-white/20" />
        </div>
      </section>

      {/* Why us */}
      <section className="mx-auto max-w-6xl px-4 py-12">
        <h2 className="mb-6 text-2xl font-bold text-brand-700">{t('whyUs')}</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { icon: Wallet, title: t('why1'), d: t('why1d') },
            { icon: ShieldCheck, title: t('why2'), d: t('why2d') },
            { icon: BadgeCheck, title: t('why3'), d: t('why3d') },
          ].map(({ icon: Icon, title, d }) => (
            <Card key={title}>
              <Icon className="size-8 text-accent-500" />
              <h3 className="mt-3 text-lg font-semibold">{title}</h3>
              <p className="mt-1 text-slate-600">{d}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Fleet */}
      <section className="bg-white py-12">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="mb-6 text-2xl font-bold text-brand-700">{t('fleet')}</h2>
          {vehicles.isLoading ? <Spinner /> : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {vehicles.data?.map((v) => {
                const p = priceOf(v)
                return (
                  <Card key={v.id} className="flex flex-col">
                    <div className="grid h-36 place-items-center rounded-xl bg-brand-50">
                      {v.imageUrl ? <img src={v.imageUrl} alt={v.model} className="h-full w-full rounded-xl object-cover" /> : <Truck className="size-16 text-brand-500" />}
                    </div>
                    <h3 className="mt-3 text-lg font-semibold">{lang === 'bn' ? v.labelBn : v.labelEn}</h3>
                    <p className="text-sm text-slate-500">{v.model}</p>
                    <ul className="mt-2 space-y-1 text-sm text-slate-700">
                      <li>{t('capacity')}: {v.capacityKg.toLocaleString()} {t('kg')}{v.bedLengthFt ? ` · ${v.bedLengthFt} ${t('ft')}` : ''}</li>
                      {p && <li>{t('minFare')}: <b>{taka(p.minimumFare, lang)}</b> · {taka(p.perKmRate, lang)}/{t('perKm')}</li>}
                    </ul>
                    <Link to={`/book?type=${v.vehicleType}`} className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-brand-600 font-semibold text-white hover:bg-brand-700">
                      {t('bookNow')}
                    </Link>
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      </section>

      {/* Contact CTA */}
      <section className="mx-auto max-w-6xl px-4 py-12">
        <Card className="flex flex-col items-center gap-4 bg-brand-50 text-center sm:flex-row sm:justify-between sm:text-left">
          <div>
            <h2 className="text-xl font-bold text-brand-700">{t('contact')}</h2>
            <p className="text-slate-600">{lang === 'bn' ? BUSINESS.addressBn : BUSINESS.addressEn}</p>
          </div>
          <a href={waLink(BUSINESS.whatsapp, 'আসসালামু আলাইকুম, পিকআপ ভাড়া সম্পর্কে জানতে চাই।')} className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#25D366] px-6 font-semibold text-white">
            <MessageCircle className="size-5" /> {t('whatsapp')}
          </a>
        </Card>
      </section>
    </>
  )
}
