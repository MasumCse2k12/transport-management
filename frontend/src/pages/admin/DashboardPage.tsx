import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api'
import { dateTime, taka } from '../../lib/format'
import type { DashboardStats } from '../../lib/types'
import { Card, ErrorBox, Spinner, StatusBadge } from '../../components/ui'

export default function DashboardPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api.get<DashboardStats>('/api/admin/dashboard'),
    refetchInterval: 60_000,
  })
  if (isLoading) return <Spinner />
  if (error || !data) return <ErrorBox error={error} />

  const tiles = [
    { label: "Today's trips", value: data.todayBookings, to: '/admin/bookings' },
    { label: 'Pending requests', value: data.pendingBookings, to: '/admin/bookings?status=PENDING', highlight: data.pendingBookings > 0 },
    { label: 'Active trips', value: data.activeTrips, to: '/admin/bookings?status=IN_PROGRESS' },
    { label: 'Completed (month)', value: data.completedThisMonth, to: '/admin/bookings?status=COMPLETED' },
  ]

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Dashboard</h1>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {tiles.map((t) => (
          <Link key={t.label} to={t.to}>
            <Card className={t.highlight ? 'border-amber-300 bg-amber-50' : ''}>
              <div className="text-sm text-slate-500">{t.label}</div>
              <div className="mt-1 text-3xl font-bold">{t.value}</div>
            </Card>
          </Link>
        ))}
        <Card className="col-span-2 lg:col-span-1">
          <div className="text-sm text-slate-500">Revenue (month, verified)</div>
          <div className="mt-1 text-3xl font-bold text-emerald-600">{taka(data.revenueThisMonth)}</div>
        </Card>
      </div>

      <Card>
        <h2 className="mb-3 font-semibold">Upcoming trips</h2>
        {data.upcoming.length === 0 ? <p className="text-slate-500">No upcoming trips.</p> : (
          <ul className="divide-y divide-slate-100">
            {data.upcoming.map((u) => (
              <li key={u.bookingCode} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <div className="font-mono font-semibold">{u.bookingCode}</div>
                  <div className="text-sm text-slate-500">{u.customerName} · <a href={`tel:${u.customerPhone}`} className="text-brand-600">{u.customerPhone}</a></div>
                </div>
                <div className="text-right text-sm">
                  <StatusBadge status={u.status} />
                  <div className="mt-1 text-slate-500">{dateTime(u.scheduledAt)} · {u.vehicleRegistration ?? u.vehicleType}</div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
