import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api'
import type { PricingRule } from '../../lib/types'
import { Button, Card, ErrorBox, Field, Input, Spinner } from '../../components/ui'

const FIELDS: { key: keyof PricingRule; label: string }[] = [
  { key: 'baseFare', label: 'Base fare' },
  { key: 'perKmRate', label: 'Per km' },
  { key: 'minimumFare', label: 'Minimum fare' },
  { key: 'labourCharge', label: 'Per loader' },
  { key: 'perHourWait', label: 'Waiting / hour' },
]

export default function PricingPage() {
  const { data, isLoading } = useQuery({ queryKey: ['pricing'], queryFn: () => api.get<PricingRule[]>('/api/public/pricing') })
  if (isLoading) return <Spinner />
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Pricing (৳)</h1>
      <p className="text-sm text-slate-500">Fare = max(minimum, base + km × per-km + loaders × per-loader), rounded up to ৳10.</p>
      <div className="grid gap-4 lg:grid-cols-3">
        {data?.map((r) => <RuleCard key={r.vehicleType} rule={r} />)}
      </div>
    </div>
  )
}

function RuleCard({ rule }: { rule: PricingRule }) {
  const qc = useQueryClient()
  const [f, setF] = useState(() => Object.fromEntries(FIELDS.map(({ key }) => [key, String(rule[key])])) as Record<string, string>)
  const save = useMutation({
    mutationFn: () => api.put(`/api/admin/pricing/${rule.vehicleType}`, Object.fromEntries(Object.entries(f).map(([k, v]) => [k, Number(v)]))),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['pricing'] }),
  })
  return (
    <Card className="space-y-3">
      <h2 className="font-semibold">{rule.labelEn}<div className="text-sm font-normal text-slate-500">{rule.labelBn}</div></h2>
      <div className="grid grid-cols-2 gap-3">
        {FIELDS.map(({ key, label }) => (
          <Field key={key} label={label}><Input type="number" min="0" value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} /></Field>
        ))}
      </div>
      <ErrorBox error={save.error} />
      {save.isSuccess && <div className="text-sm text-emerald-600">Saved ✓</div>}
      <Button loading={save.isPending} onClick={() => save.mutate()} className="w-full">Save</Button>
    </Card>
  )
}
