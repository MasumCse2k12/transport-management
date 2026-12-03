import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api'
import { dateTime, taka } from '../../lib/format'
import type { Payment } from '../../lib/types'
import { Button, Card, ErrorBox, Spinner } from '../../components/ui'

/** Queue of customer-submitted bKash/Nagad TrxIDs. Owner checks the bKash app, then verifies or rejects. */
export default function PaymentsPage() {
  const qc = useQueryClient()
  const { data, isLoading, error } = useQuery({ queryKey: ['pending-payments'], queryFn: () => api.get<Payment[]>('/api/admin/payments/pending') })
  const review = useMutation({
    mutationFn: ({ id, approve }: { id: number; approve: boolean }) => api.post(`/api/admin/payments/${id}/review`, { approve }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['pending-payments'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }) },
  })

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Payments to verify</h1>
      <p className="text-sm text-slate-500">Match each TrxID against your bKash / Nagad app before verifying.</p>
      <ErrorBox error={error ?? review.error} />
      {isLoading ? <Spinner /> : data?.length === 0 ? <Card className="text-center text-slate-500">All caught up 🎉</Card> : (
        <div className="grid gap-3 md:grid-cols-2">
          {data?.map((p) => (
            <Card key={p.id} className="space-y-2">
              <div className="flex items-center justify-between">
                <b>{p.method}</b>
                <span className="text-xl font-bold">{taka(p.amount)}</span>
              </div>
              <div className="font-mono text-lg">{p.transactionId}</div>
              <div className="text-sm text-slate-500">From {p.senderNumber} · {dateTime(p.createdAt)} · booking #{p.bookingId}</div>
              <div className="flex gap-2 pt-2">
                <Button className="flex-1" onClick={() => review.mutate({ id: p.id, approve: true })}>Verify</Button>
                <Button className="flex-1" variant="danger" onClick={() => review.mutate({ id: p.id, approve: false })}>Reject</Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
