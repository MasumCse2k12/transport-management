import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, X } from 'lucide-react'
import { api } from '../../lib/api'
import { VEHICLE_TYPES, type Driver, type Vehicle, type VehicleStatus, type VehicleType } from '../../lib/types'
import { Button, Card, ErrorBox, Field, Input, Select, Spinner, cx } from '../../components/ui'

export default function FleetPage() {
  const [tab, setTab] = useState<'vehicles' | 'drivers'>('vehicles')
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Fleet</h1>
      <div className="inline-flex rounded-xl bg-slate-200 p-1">
        {(['vehicles', 'drivers'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={cx('rounded-lg px-4 py-2 text-sm font-semibold capitalize', tab === t ? 'bg-white shadow' : 'text-slate-600')}>{t}</button>
        ))}
      </div>
      {tab === 'vehicles' ? <Vehicles /> : <Drivers />}
    </div>
  )
}

function Vehicles() {
  const qc = useQueryClient()
  const [adding, setAdding] = useState(false)
  const { data, isLoading } = useQuery({ queryKey: ['admin-vehicles'], queryFn: () => api.get<Vehicle[]>('/api/admin/vehicles') })
  const setStatus = useMutation({
    mutationFn: ({ id, status }: { id: number; status: VehicleStatus }) => api.patch(`/api/admin/vehicles/${id}/status`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-vehicles'] }),
  })
  if (isLoading) return <Spinner />
  return (
    <div className="space-y-3">
      <Button onClick={() => setAdding(!adding)} variant={adding ? 'outline' : 'primary'}>{adding ? <><X className="size-4" /> Close</> : <><Plus className="size-4" /> Add vehicle</>}</Button>
      {adding && <VehicleForm onDone={() => { setAdding(false); qc.invalidateQueries({ queryKey: ['admin-vehicles'] }) }} />}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {data?.map((v) => (
          <Card key={v.id} className="space-y-1">
            <div className="font-mono font-semibold">{v.registrationNo}</div>
            <div className="text-sm text-slate-600">{v.model} · {v.labelEn}</div>
            <div className="text-sm text-slate-500">{v.capacityKg} kg{v.bedLengthFt ? ` · ${v.bedLengthFt} ft` : ''}{v.covered ? ' · covered' : ''}</div>
            <Select value={v.status} onChange={(e) => setStatus.mutate({ id: v.id, status: e.target.value as VehicleStatus })} className="mt-2">
              <option value="AVAILABLE">Available</option>
              <option value="MAINTENANCE">Maintenance</option>
              <option value="INACTIVE">Inactive</option>
            </Select>
          </Card>
        ))}
      </div>
    </div>
  )
}

function VehicleForm({ onDone }: { onDone: () => void }) {
  const [f, setF] = useState({ registrationNo: '', vehicleType: 'MINI_PICKUP' as VehicleType, model: '', capacityKg: '1000', bedLengthFt: '', covered: false })
  const save = useMutation({
    mutationFn: () => api.post('/api/admin/vehicles', { ...f, capacityKg: Number(f.capacityKg), bedLengthFt: f.bedLengthFt ? Number(f.bedLengthFt) : null }),
    onSuccess: onDone,
  })
  const submit = (e: FormEvent) => { e.preventDefault(); save.mutate() }
  return (
    <Card>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-3">
        <Field label="Registration no."><Input required value={f.registrationNo} onChange={(e) => setF({ ...f, registrationNo: e.target.value })} /></Field>
        <Field label="Type">
          <Select value={f.vehicleType} onChange={(e) => setF({ ...f, vehicleType: e.target.value as VehicleType })}>
            {VEHICLE_TYPES.map((t) => <option key={t}>{t}</option>)}
          </Select>
        </Field>
        <Field label="Model"><Input required value={f.model} onChange={(e) => setF({ ...f, model: e.target.value })} placeholder="Foton Aumark" /></Field>
        <Field label="Capacity (kg)"><Input required type="number" value={f.capacityKg} onChange={(e) => setF({ ...f, capacityKg: e.target.value })} /></Field>
        <Field label="Bed length (ft)"><Input type="number" step="0.5" value={f.bedLengthFt} onChange={(e) => setF({ ...f, bedLengthFt: e.target.value })} /></Field>
        <label className="flex items-center gap-2 pt-6"><input type="checkbox" className="size-5" checked={f.covered} onChange={(e) => setF({ ...f, covered: e.target.checked })} /> Covered</label>
        <div className="sm:col-span-3 space-y-2"><ErrorBox error={save.error} /><Button type="submit" loading={save.isPending}>Save vehicle</Button></div>
      </form>
    </Card>
  )
}

function Drivers() {
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({ queryKey: ['drivers'], queryFn: () => api.get<Driver[]>('/api/admin/drivers') })
  const [f, setF] = useState({ fullName: '', phone: '', licenseNo: '', nidNo: '' })
  const add = useMutation({
    mutationFn: () => api.post('/api/admin/drivers', f),
    onSuccess: () => { setF({ fullName: '', phone: '', licenseNo: '', nidNo: '' }); qc.invalidateQueries({ queryKey: ['drivers'] }) },
  })
  const toggle = useMutation({
    mutationFn: (d: Driver) => api.patch(`/api/admin/drivers/${d.id}/active`, { active: !d.active }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['drivers'] }),
  })
  if (isLoading) return <Spinner />
  return (
    <div className="space-y-3">
      <Card>
        <form onSubmit={(e) => { e.preventDefault(); add.mutate() }} className="grid gap-3 sm:grid-cols-4">
          <Field label="Name"><Input required value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} /></Field>
          <Field label="Phone"><Input required inputMode="numeric" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
          <Field label="License no."><Input required value={f.licenseNo} onChange={(e) => setF({ ...f, licenseNo: e.target.value })} /></Field>
          <Field label="NID (optional)"><Input value={f.nidNo} onChange={(e) => setF({ ...f, nidNo: e.target.value })} /></Field>
          <div className="sm:col-span-4 space-y-2"><ErrorBox error={add.error} /><Button type="submit" loading={add.isPending}><Plus className="size-4" /> Add driver</Button></div>
        </form>
      </Card>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {data?.map((d) => (
          <Card key={d.id} className={cx('space-y-1', !d.active && 'opacity-60')}>
            <div className="font-semibold">{d.fullName}</div>
            <a href={`tel:${d.phone}`} className="text-sm text-brand-600">{d.phone}</a>
            <div className="text-sm text-slate-500">License {d.licenseNo}</div>
            <Button variant="outline" className="mt-2 w-full" onClick={() => toggle.mutate(d)}>{d.active ? 'Deactivate' : 'Activate'}</Button>
          </Card>
        ))}
      </div>
    </div>
  )
}
