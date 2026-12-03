import { NavLink, Outlet } from 'react-router'
import { BadgeDollarSign, ClipboardList, LayoutDashboard, LogOut, Tags, Truck } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { cx } from '../../components/ui'

const nav = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/bookings', label: 'Bookings', icon: ClipboardList },
  { to: '/admin/payments', label: 'Payments', icon: BadgeDollarSign },
  { to: '/admin/fleet', label: 'Fleet', icon: Truck },
  { to: '/admin/pricing', label: 'Pricing', icon: Tags },
]

export default function AdminLayout() {
  const { name, logout } = useAuth()
  return (
    <div className="min-h-dvh md:flex">
      {/* Sidebar (tablet/desktop) */}
      <aside className="hidden w-60 shrink-0 flex-col bg-brand-900 text-brand-100 md:flex">
        <div className="px-5 py-5 text-lg font-bold text-white">অয়ন ট্রান্সপোর্ট<div className="text-xs font-normal text-brand-100/70">Admin</div></div>
        <nav className="flex-1 space-y-1 px-3">
          {nav.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => cx('flex items-center gap-3 rounded-lg px-3 py-2.5 font-medium hover:bg-white/10', isActive && 'bg-white/15 text-white')}>
              <Icon className="size-5" /> {label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-white/10 p-4 text-sm">
          <div className="mb-2">{name}</div>
          <button onClick={logout} className="flex items-center gap-2 hover:text-white"><LogOut className="size-4" /> Logout</button>
        </div>
      </aside>

      {/* Top bar (mobile) */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between bg-brand-900 px-4 text-white md:hidden">
        <span className="font-bold">অয়ন ট্রান্সপোর্ট · Admin</span>
        <button onClick={logout} aria-label="Logout"><LogOut className="size-5" /></button>
      </header>

      <main className="flex-1 px-4 pb-24 pt-4 md:px-8 md:pb-8 md:pt-8">
        <Outlet />
      </main>

      {/* Bottom tab bar (mobile) */}
      <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-slate-200 bg-white md:hidden">
        {nav.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => cx('flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium', isActive ? 'text-brand-600' : 'text-slate-500')}>
            <Icon className="size-5" /> {label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
