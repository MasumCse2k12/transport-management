import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router'
import PublicLayout from './components/PublicLayout'
import { Spinner } from './components/ui'
import { RequireAuth } from './lib/auth'
import HomePage from './pages/HomePage'
import BookPage from './pages/BookPage'
import TrackPage from './pages/TrackPage'

// Admin bundle is code-split: customers on slow mobile data never download it.
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'))
const LoginPage = lazy(() => import('./pages/admin/LoginPage'))
const DashboardPage = lazy(() => import('./pages/admin/DashboardPage'))
const BookingsPage = lazy(() => import('./pages/admin/BookingsPage'))
const BookingDetailPage = lazy(() => import('./pages/admin/BookingDetailPage'))
const PaymentsPage = lazy(() => import('./pages/admin/PaymentsPage'))
const FleetPage = lazy(() => import('./pages/admin/FleetPage'))
const PricingPage = lazy(() => import('./pages/admin/PricingPage'))

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<Spinner />}>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route index element={<HomePage />} />
            <Route path="book" element={<BookPage />} />
            <Route path="track" element={<TrackPage />} />
          </Route>
          <Route path="admin/login" element={<LoginPage />} />
          <Route path="admin" element={<RequireAuth><AdminLayout /></RequireAuth>}>
            <Route index element={<DashboardPage />} />
            <Route path="bookings" element={<BookingsPage />} />
            <Route path="bookings/:id" element={<BookingDetailPage />} />
            <Route path="payments" element={<PaymentsPage />} />
            <Route path="fleet" element={<FleetPage />} />
            <Route path="pricing" element={<PricingPage />} />
          </Route>
          <Route path="*" element={<div className="p-10 text-center">404</div>} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
