import { createContext, useContext, useState, type ReactNode } from 'react'
import type { BookingStatus } from './types'

const dict = {
  bn: {
    navHome: 'হোম', navBook: 'বুকিং করুন', navTrack: 'বুকিং ট্র্যাক', navFleet: 'আমাদের গাড়ি',
    heroTitle: 'ছোট-মাঝারি পিকআপ ভাড়া পাওয়া যায়',
    heroSub: 'নড়াইল ও আশেপাশের এলাকায় মালামাল পরিবহনে নির্ভরযোগ্য, সাশ্রয়ী পিকআপ সার্ভিস। অনলাইনে ভাড়া দেখুন, বুক করুন।',
    bookNow: 'এখনই বুক করুন', callNow: 'কল করুন', whatsapp: 'হোয়াটসঅ্যাপ',
    whyUs: 'কেন আমরা', why1: 'সাশ্রয়ী ভাড়া', why1d: 'অনলাইনে আগেই ভাড়ার হিসাব দেখুন — কোনো লুকানো খরচ নেই।',
    why2: 'অভিজ্ঞ ড্রাইভার', why2d: 'দক্ষ ও বিশ্বস্ত চালক, নিরাপদে মাল পৌঁছে দেয়।',
    why3: 'বিকাশ পেমেন্ট', why3d: 'বিকাশ / নগদ অথবা নগদ টাকায় পরিশোধ করুন।',
    fleet: 'আমাদের গাড়িসমূহ', capacity: 'ধারণক্ষমতা', kg: 'কেজি', ft: 'ফুট', from: 'শুরু',
    perKm: 'প্রতি কিমি', minFare: 'সর্বনিম্ন ভাড়া',
    bookTitle: 'পিকআপ বুকিং', yourName: 'আপনার নাম', phone: 'মোবাইল নম্বর', vehicleType: 'গাড়ির ধরন',
    pickup: 'কোথা থেকে (মাল ওঠানো)', drop: 'কোথায় (মাল নামানো)', goods: 'কী মালামাল? (ঐচ্ছিক)',
    when: 'তারিখ ও সময়', distance: 'আনুমানিক দূরত্ব (কিমি)', labour: 'লেবার / সহকারী সংখ্যা',
    note: 'অতিরিক্ত তথ্য (ঐচ্ছিক)', estimate: 'আনুমানিক ভাড়া', submit: 'বুকিং নিশ্চিত করুন',
    submitting: 'পাঠানো হচ্ছে...', estHours: 'আনুমানিক সময়', hours: 'ঘণ্টা',
    fareNote: 'চূড়ান্ত ভাড়া রাস্তা ও মালের ধরন অনুযায়ী মালিক নিশ্চিত করবেন।',
    successTitle: 'বুকিং অনুরোধ পাঠানো হয়েছে!', yourCode: 'আপনার বুকিং কোড',
    saveCode: 'কোডটি সংরক্ষণ করুন — এটি দিয়ে বুকিং ট্র্যাক করতে পারবেন। শীঘ্রই আমরা কল করে কনফার্ম করব।',
    advanceHint: 'অগ্রিম দিতে চাইলে বিকাশে "Send Money" করুন:',
    trackTitle: 'বুকিং ট্র্যাক করুন', bookingCode: 'বুকিং কোড', track: 'খুঁজুন',
    status: 'অবস্থা', driver: 'ড্রাইভার', vehicle: 'গাড়ি', paid: 'পরিশোধিত', fare: 'ভাড়া',
    timeline: 'টাইমলাইন', payBkash: 'বিকাশ / নগদ পেমেন্ট জমা দিন', method: 'মাধ্যম', amount: 'টাকার পরিমাণ',
    trxId: 'ট্রানজেকশন আইডি (TrxID)', sender: 'যে নম্বর থেকে পাঠিয়েছেন', send: 'জমা দিন',
    paymentSent: 'পেমেন্ট তথ্য জমা হয়েছে। যাচাইয়ের পর আপডেট হবে।', cancelBooking: 'বুকিং বাতিল করুন',
    cancelConfirm: 'আপনি কি নিশ্চিত যে বুকিংটি বাতিল করতে চান?',
    verifyTitle: 'মোবাইল নম্বর যাচাই করুন', verifyDesc: 'বুকিং ও ট্র্যাক করতে আপনার মোবাইল নম্বর যাচাই করুন।',
    sendCode: 'কোড পাঠান', otpCode: 'OTP কোড', verify: 'যাচাই করুন', change: 'পরিবর্তন',
    otpHintBypass: 'আপনার মোবাইল নম্বরের শেষ {n} সংখ্যা লিখুন', otpHintSms: 'আপনার মোবাইলে পাঠানো {n} সংখ্যার কোড লিখুন',
    codeExpiresIn: 'কোডের মেয়াদ শেষ হবে', codeExpired: 'কোডের মেয়াদ শেষ।', resend: 'আবার কোড পাঠান',
    verifiedAs: 'যাচাইকৃত নম্বর', myBookings: 'আমার বুকিংসমূহ', noBookings: 'এখনো কোনো বুকিং নেই।',
    contact: 'যোগাযোগ', owner: 'স্বত্বাধিকারী', address: 'ঠিকানা', notFound: 'বুকিং পাওয়া যায়নি',
    st: { PENDING: 'অপেক্ষমাণ', CONFIRMED: 'কনফার্মড', ASSIGNED: 'গাড়ি নির্ধারিত', IN_PROGRESS: 'চলমান', COMPLETED: 'সম্পন্ন', CANCELLED: 'বাতিল' },
  },
  en: {
    navHome: 'Home', navBook: 'Book now', navTrack: 'Track booking', navFleet: 'Our fleet',
    heroTitle: 'Small & medium pickups for rent',
    heroSub: 'Reliable, affordable pickup trucks for moving goods in and around Narail. See the fare online and book in a minute.',
    bookNow: 'Book now', callNow: 'Call', whatsapp: 'WhatsApp',
    whyUs: 'Why choose us', why1: 'Fair pricing', why1d: 'See the estimated fare upfront — no hidden charges.',
    why2: 'Experienced drivers', why2d: 'Skilled, trusted drivers who deliver your goods safely.',
    why3: 'bKash payment', why3d: 'Pay with bKash / Nagad or cash on delivery.',
    fleet: 'Our fleet', capacity: 'Capacity', kg: 'kg', ft: 'ft', from: 'from',
    perKm: 'per km', minFare: 'Minimum fare',
    bookTitle: 'Book a pickup', yourName: 'Your name', phone: 'Mobile number', vehicleType: 'Vehicle type',
    pickup: 'Pickup location', drop: 'Drop location', goods: 'What goods? (optional)',
    when: 'Date & time', distance: 'Approx. distance (km)', labour: 'Number of loaders',
    note: 'Additional notes (optional)', estimate: 'Estimated fare', submit: 'Confirm booking',
    submitting: 'Sending...', estHours: 'Est. duration', hours: 'hours',
    fareNote: 'The owner will confirm the final fare based on road and load.',
    successTitle: 'Booking request sent!', yourCode: 'Your booking code',
    saveCode: 'Save this code to track your booking. We will call you shortly to confirm.',
    advanceHint: 'To pay an advance, use bKash "Send Money" to:',
    trackTitle: 'Track your booking', bookingCode: 'Booking code', track: 'Search',
    status: 'Status', driver: 'Driver', vehicle: 'Vehicle', paid: 'Paid', fare: 'Fare',
    timeline: 'Timeline', payBkash: 'Submit bKash / Nagad payment', method: 'Method', amount: 'Amount',
    trxId: 'Transaction ID (TrxID)', sender: 'Sender number', send: 'Submit',
    paymentSent: 'Payment submitted. It will update once verified.', cancelBooking: 'Cancel booking',
    cancelConfirm: 'Are you sure you want to cancel this booking?',
    verifyTitle: 'Verify your mobile number', verifyDesc: 'Verify your mobile number to book and track.',
    sendCode: 'Send code', otpCode: 'OTP code', verify: 'Verify', change: 'Change',
    otpHintBypass: 'Enter the last {n} digits of your mobile number', otpHintSms: 'Enter the {n}-digit code sent to your phone',
    codeExpiresIn: 'Code expires in', codeExpired: 'Code expired.', resend: 'Resend code',
    verifiedAs: 'Verified number', myBookings: 'My bookings', noBookings: 'No bookings yet.',
    contact: 'Contact', owner: 'Proprietor', address: 'Address', notFound: 'Booking not found',
    st: { PENDING: 'Pending', CONFIRMED: 'Confirmed', ASSIGNED: 'Vehicle assigned', IN_PROGRESS: 'On the way', COMPLETED: 'Completed', CANCELLED: 'Cancelled' },
  },
}

export type Lang = keyof typeof dict
type Dict = (typeof dict)['bn']
type Key = Exclude<keyof Dict, 'st'>

const I18nCtx = createContext<{ lang: Lang; setLang: (l: Lang) => void; t: (k: Key) => string; st: (s: BookingStatus) => string } | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => (localStorage.getItem('ayon.lang') as Lang) ?? 'bn')
  const setLang = (l: Lang) => {
    localStorage.setItem('ayon.lang', l)
    document.documentElement.lang = l
    setLangState(l)
  }
  const t = (k: Key) => dict[lang][k]
  const st = (s: BookingStatus) => dict[lang].st[s]
  return <I18nCtx.Provider value={{ lang, setLang, t, st }}>{children}</I18nCtx.Provider>
}

export function useI18n() {
  const ctx = useContext(I18nCtx)
  if (!ctx) throw new Error('useI18n outside provider')
  return ctx
}
