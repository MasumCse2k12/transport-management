import { useEffect, useState, type FormEvent } from 'react'
import { BadgeCheck, ShieldCheck } from 'lucide-react'
import { api } from '../lib/api'
import { useCustomer, type CustomerSession } from '../lib/customer'
import { useI18n } from '../lib/i18n'
import { Button, Card, ErrorBox, Field, Input } from './ui'

interface OtpSent { bypass: boolean; codeLength: number; expiresInSeconds: number }

/**
 * Two-step phone verification. While the backend runs in OTP BYPASS mode (no SMS gateway yet)
 * the code is the last N digits of the phone number, and the hint tells the customer so.
 */
export default function PhoneVerify() {
  const { t } = useI18n()
  const { session, signIn, signOut } = useCustomer()
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState<OtpSent | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [secondsLeft, setSecondsLeft] = useState(0)

  // Countdown for the code's validity (OTP_CODE_TTL on the backend)
  useEffect(() => {
    if (!sent) return
    setSecondsLeft(sent.expiresInSeconds)
    const id = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000)
    return () => clearInterval(id)
  }, [sent])

  if (session) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm">
        <span className="flex items-center gap-2 text-emerald-800">
          <BadgeCheck className="size-5" /> {t('verifiedAs')}: <b className="font-mono">{session.phone}</b>
        </span>
        <button type="button" onClick={signOut} className="font-semibold text-brand-600">{t('change')}</button>
      </div>
    )
  }

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setError(null)
    try { await fn() } catch (e) { setError(e) } finally { setBusy(false) }
  }
  const sendCode = () => run(async () => { setSent(await api.post<OtpSent>('/api/public/otp/request', { phone })); setCode('') })
  const requestCode = (e: FormEvent) => { e.preventDefault(); sendCode() }
  const mmss = `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}`
  const verify = (e: FormEvent) => {
    e.preventDefault()
    run(async () => signIn(await api.post<CustomerSession>('/api/public/otp/verify', { phone, code })))
  }
  const hint = sent && (sent.bypass ? t('otpHintBypass') : t('otpHintSms')).replace('{n}', String(sent.codeLength))

  return (
    <Card className="space-y-3 border-brand-100 bg-brand-50/50">
      <div className="flex items-start gap-3">
        <ShieldCheck className="mt-0.5 size-6 shrink-0 text-brand-600" />
        <div>
          <h2 className="font-semibold">{t('verifyTitle')}</h2>
          <p className="text-sm text-slate-600">{t('verifyDesc')}</p>
        </div>
      </div>

      {!sent ? (
        <form onSubmit={requestCode} className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <Field label={t('phone')} className="flex-1">
            <Input required inputMode="numeric" pattern="01[3-9][0-9]{8}" placeholder="01XXXXXXXXX" autoComplete="tel"
                   value={phone} onChange={(e) => setPhone(e.target.value.trim())} />
          </Field>
          <Button type="submit" loading={busy}>{t('sendCode')}</Button>
        </form>
      ) : (
        <form onSubmit={verify} className="space-y-2">
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">{hint}</p>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <Field label={`${t('otpCode')} · ${phone}`} className="flex-1">
              <Input required autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={sent.codeLength}
                     pattern={`[0-9]{${sent.codeLength}}`} className="text-center font-mono text-xl tracking-[0.5em]"
                     value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
            </Field>
            <Button type="submit" loading={busy} disabled={secondsLeft === 0}>{t('verify')}</Button>
          </div>
          <div className="flex items-center justify-between text-sm">
            {secondsLeft > 0
              ? <span className="text-slate-500">{t('codeExpiresIn')} <b className="font-mono">{mmss}</b></span>
              : <span className="flex items-center gap-3"><span className="text-red-600">{t('codeExpired')}</span>
                  <button type="button" className="font-semibold text-brand-600" onClick={sendCode}>{t('resend')}</button></span>}
            <button type="button" className="text-brand-600" onClick={() => { setSent(null); setError(null) }}>{t('change')}</button>
          </div>
        </form>
      )}
      <ErrorBox error={error} />
    </Card>
  )
}
