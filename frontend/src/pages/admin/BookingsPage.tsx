import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { api, qs } from '../../lib/api'
import { dateTime, taka } from '../../lib/format'
import { useDebounced } from '../../lib/useDebounced'
import { BOOKING_STATUSES, type BookingSummary, type Page } from '../../lib/types'
import { Button, Card, ErrorBox, Input, Select, Spinner, StatusBadge } from '../../components/ui'

export default function BookingsPage() {
  const [params, setParams] = useSearchParams()
  const status = params.get('status') ?? ''
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const dq = useDebounced(q)

  const { data, isLoading, error } = useQuery({
    queryKey: ['bookings', status, dq, page],
    queryFn: () => api.get<Page<BookingSummary>>(`/api/admin/bookings${qs({ status, q: dq, page, size: 20 })}`),
    placeholderData: keepPreviousData,
  })

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Bookings</h1>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input placeholder="Search code, phone or name" value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} />
        <Select className="sm:w-56" value={status} onChange={(e) => { setParams(e.target.value ? { status: e.target.value } : {}); setPage(0) }}>
          <option value="">All statuses</option>
          {BOOKING_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </Select>
      </div>

      <ErrorBox error={error} />
      {isLoading ? <Spinner /> : (
        <>
          {/* Mobile: cards */}
          <div className="space-y-3 md:hidden">
            {data?.content.map((b) => (
              <Link key={b.id} to={`/admin/bookings/${b.id}`} className="block">
                <Card className="p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold">{b.bookingCode}</span>
                    <StatusBadge status={b.status} />
                  </div>
                  <div className="mt-1 text-sm">{b.customerName} · {b.customerPhone}</div>
                  <div className="mt-1 truncate text-sm text-slate-500">{b.pickupAddress} → {b.dropAddress}</div>
                  <div className="mt-2 flex justify-between text-sm"><span>{dateTime(b.scheduledAt)}</span><b>{taka(b.finalFare ?? b.estimatedFare)}</b></div>
                </Card>
              </Link>
            ))}
          </div>

          {/* Desktop: table */}
          <Card className="hidden overflow-x-auto p-0 md:block">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-slate-500">
                <tr>{['Code', 'Customer', 'Route', 'When', 'Vehicle', 'Fare', 'Status'].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.content.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3"><Link to={`/admin/bookings/${b.id}`} className="font-mono font-semibold text-brand-600">{b.bookingCode}</Link></td>
                    <td className="px-4 py-3">{b.customerName}<div className="text-slate-500">{b.customerPhone}</div></td>
                    <td className="max-w-64 truncate px-4 py-3">{b.pickupAddress} → {b.dropAddress}</td>
                    <td className="whitespace-nowrap px-4 py-3">{dateTime(b.scheduledAt)}</td>
                    <td className="px-4 py-3">{b.vehicleRegistration ?? <span className="text-slate-400">{b.vehicleType}</span>}</td>
                    <td className="px-4 py-3 font-medium">{taka(b.finalFare ?? b.estimatedFare)}</td>
                    <td className="px-4 py-3"><StatusBadge status={b.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          {data && data.content.length === 0 && <p className="text-center text-slate-500">No bookings found.</p>}
          {data && data.totalPages > 1 && (
            <div className="flex items-center justify-center gap-3">
              <Button variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>Prev</Button>
              <span className="text-sm">{page + 1} / {data.totalPages}</span>
              <Button variant="outline" disabled={page + 1 >= data.totalPages} onClick={() => setPage(page + 1)}>Next</Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
