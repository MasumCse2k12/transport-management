export type VehicleType = 'MINI_PICKUP' | 'SMALL_PICKUP' | 'MEDIUM_PICKUP'
export const VEHICLE_TYPES: VehicleType[] = ['MINI_PICKUP', 'SMALL_PICKUP', 'MEDIUM_PICKUP']

export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'
export const BOOKING_STATUSES: BookingStatus[] = ['PENDING', 'CONFIRMED', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']

export type VehicleStatus = 'AVAILABLE' | 'MAINTENANCE' | 'INACTIVE'
export type PaymentMethod = 'CASH' | 'BKASH' | 'NAGAD'
export type PaymentStatus = 'PENDING' | 'VERIFIED' | 'REJECTED'

export interface Vehicle {
  id: number
  registrationNo: string
  vehicleType: VehicleType
  labelEn: string
  labelBn: string
  model: string
  capacityKg: number
  bedLengthFt: number | null
  covered: boolean
  imageUrl: string | null
  status: VehicleStatus
}

export interface PricingRule {
  vehicleType: VehicleType
  labelEn: string
  labelBn: string
  baseFare: number
  perKmRate: number
  perHourWait: number
  minimumFare: number
  labourCharge: number
}

export interface FareBreakdown {
  baseFare: number
  distanceCharge: number
  labourCharge: number
  minimumFare: number
  total: number
  estimatedHours: number
}

export interface BookingCreated {
  bookingCode: string
  status: BookingStatus
  estimatedFare: number
  scheduledAt: string
  bkashNumber: string
}

export interface HistoryItem {
  fromStatus: BookingStatus | null
  toStatus: BookingStatus
  note: string | null
  changedBy: string
  changedAt: string
}

export interface Payment {
  id: number
  bookingId: number
  method: PaymentMethod
  amount: number
  transactionId: string | null
  senderNumber: string | null
  status: PaymentStatus
  verifiedBy: string | null
  verifiedAt: string | null
  createdAt: string
}

export interface Tracking {
  bookingCode: string
  status: BookingStatus
  vehicleType: VehicleType
  pickupAddress: string
  dropAddress: string
  scheduledAt: string
  estimatedFare: number
  finalFare: number | null
  paidAmount: number
  vehicleRegistration: string | null
  driverName: string | null
  driverPhone: string | null
  history: HistoryItem[]
  payments: Payment[]
}

export interface BookingSummary {
  id: number
  bookingCode: string
  status: BookingStatus
  customerName: string
  customerPhone: string
  vehicleType: VehicleType
  vehicleRegistration: string | null
  pickupAddress: string
  dropAddress: string
  scheduledAt: string
  estimatedFare: number
  finalFare: number | null
}

export interface BookingDetail {
  summary: BookingSummary
  goodsDescription: string | null
  estimatedKm: number
  labourCount: number
  estimatedEndAt: string
  customerNote: string | null
  cancelReason: string | null
  vehicleId: number | null
  driverId: number | null
  driverName: string | null
  driverPhone: string | null
  paidAmount: number
  allowedNext: BookingStatus[]
  history: HistoryItem[]
  payments: Payment[]
  createdAt: string
}

export interface Page<T> {
  content: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export interface Driver {
  id: number
  fullName: string
  phone: string
  licenseNo: string
  nidNo: string | null
  active: boolean
}

export interface DashboardStats {
  todayBookings: number
  pendingBookings: number
  activeTrips: number
  completedThisMonth: number
  revenueThisMonth: number
  upcoming: {
    bookingCode: string
    customerName: string
    customerPhone: string
    vehicleType: VehicleType
    vehicleRegistration: string | null
    status: BookingStatus
    scheduledAt: string
  }[]
}

export interface TokenResponse {
  accessToken: string
  expiresAt: string
  fullName: string
  role: string
}
