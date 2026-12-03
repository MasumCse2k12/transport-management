import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router'
import { Menu, MapPin, MessageCircle, Phone, Truck, X } from 'lucide-react'
import { useI18n } from '../lib/i18n'
import { BUSINESS, waLink } from '../lib/format'
import { cx } from './ui'

export default function PublicLayout() {
  const { t, lang, setLang } = useI18n()
  const [open, setOpen] = useState(false)
  const links = [
    { to: '/', label: t('navHome') },
    { to: '/book', label: t('navBook') },
    { to: '/track', label: t('navTrack') },
  ]
  const name = lang === 'bn' ? BUSINESS.nameBn : BUSINESS.nameEn

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b border-brand-700 bg-brand-700 text-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-2 text-xl font-bold" onClick={() => setOpen(false)}>
            <span className="grid size-9 place-items-center rounded-lg bg-accent-500"><Truck className="size-5" /></span>
            {name}
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} end className={({ isActive }) => cx('rounded-lg px-3 py-2 font-medium hover:bg-white/10', isActive && 'bg-white/15')}>
                {l.label}
              </NavLink>
            ))}
            <LangToggle lang={lang} setLang={setLang} />
          </nav>

          <div className="flex items-center gap-2 md:hidden">
            <LangToggle lang={lang} setLang={setLang} />
            <button aria-label="Menu" className="rounded-lg p-2 hover:bg-white/10" onClick={() => setOpen(!open)}>
              {open ? <X /> : <Menu />}
            </button>
          </div>
        </div>
        {open && (
          <nav className="border-t border-white/10 px-4 pb-3 md:hidden">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} end onClick={() => setOpen(false)} className={({ isActive }) => cx('block rounded-lg px-3 py-3 font-medium', isActive && 'bg-white/15')}>
                {l.label}
              </NavLink>
            ))}
          </nav>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="bg-brand-900 pb-24 text-brand-100 md:pb-0">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 sm:grid-cols-3">
          <div>
            <div className="text-xl font-bold text-white">{name}</div>
            <div className="mt-1 text-sm">{lang === 'bn' ? BUSINESS.ownerBn : BUSINESS.ownerEn} — {t('owner')}</div>
          </div>
          <div className="space-y-2 text-sm">
            <a className="flex items-center gap-2 hover:text-white" href={waLink(BUSINESS.whatsapp)}><MessageCircle className="size-4" /> {BUSINESS.whatsapp} (WhatsApp)</a>
            <a className="flex items-center gap-2 hover:text-white" href={`tel:${BUSINESS.bkash}`}><Phone className="size-4" /> {BUSINESS.bkash} (bKash)</a>
          </div>
          <div className="flex items-start gap-2 text-sm">
            <MapPin className="mt-0.5 size-4 shrink-0" /> {lang === 'bn' ? BUSINESS.addressBn : BUSINESS.addressEn}
          </div>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-xs">© {new Date().getFullYear()} {name} · <Link to="/admin" className="hover:text-white">Admin</Link></div>
      </footer>

      {/* Sticky call / WhatsApp bar on mobile — the main conversion path for rural customers */}
      <div className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-2 gap-2 border-t border-slate-200 bg-white p-2 md:hidden">
        <a href={`tel:${BUSINESS.whatsapp}`} className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand-600 font-semibold text-white">
          <Phone className="size-5" /> {t('callNow')}
        </a>
        <a href={waLink(BUSINESS.whatsapp)} className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#25D366] font-semibold text-white">
          <MessageCircle className="size-5" /> {t('whatsapp')}
        </a>
      </div>
    </div>
  )
}

function LangToggle({ lang, setLang }: { lang: 'bn' | 'en'; setLang: (l: 'bn' | 'en') => void }) {
  return (
    <button onClick={() => setLang(lang === 'bn' ? 'en' : 'bn')} className="rounded-lg border border-white/30 px-2.5 py-1 text-sm font-semibold hover:bg-white/10">
      {lang === 'bn' ? 'EN' : 'বাংলা'}
    </button>
  )
}
