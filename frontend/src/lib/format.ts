const DHAKA = 'Asia/Dhaka'

export const BUSINESS = {
  nameBn: 'অয়ন ট্রান্সপোর্ট',
  nameEn: 'Ayon Transport',
  ownerBn: 'রাজু অধিকারী',
  ownerEn: 'Raju Adhikari',
  whatsapp: import.meta.env.VITE_BUSINESS_WHATSAPP || '01949308449',
  bkash: import.meta.env.VITE_BUSINESS_BKASH || '01730038838',
  addressBn: 'মালিয়াট বাজার, তুলারামপুর, নড়াইল সদর, নড়াইল',
  addressEn: 'Maliat Bazar, Tularampur, Narail Sadar, Narail',
}

export const waLink = (phone: string, text = '') =>
  `https://wa.me/88${phone}${text ? `?text=${encodeURIComponent(text)}` : ''}`

export function taka(n: number | null | undefined, lang: 'bn' | 'en' = 'en') {
  if (n === null || n === undefined) return '—'
  return new Intl.NumberFormat(lang === 'bn' ? 'bn-BD' : 'en-IN', {
    style: 'currency',
    currency: 'BDT',
    maximumFractionDigits: 0,
  }).format(n)
}

export function dateTime(iso: string, lang: 'bn' | 'en' = 'en') {
  return new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-GB', {
    timeZone: DHAKA,
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso))
}

/** value for <input type="datetime-local"> → ISO instant (browser's local time = Dhaka for our users) */
export const localInputToIso = (v: string) => new Date(v).toISOString()

export function defaultPickupInput() {
  const d = new Date(Date.now() + 3 * 3600_000)
  d.setMinutes(0, 0, 0)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`
}
