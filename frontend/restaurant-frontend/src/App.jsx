import { lazy, Suspense } from 'react'
import { MotionConfig } from 'motion/react'
import { BrowserRouter, Route, Routes } from 'react-router'

import { RequireAuth } from './components/auth/RequireAuth.jsx'
import { AdminGuard } from './components/admin/AdminGuard.jsx'
import { AdminLayout } from './components/admin/AdminLayout.jsx'
import { Intro } from './components/intro/Intro.jsx'
import { AppShell } from './components/layout/AppShell.jsx'
import Account from './pages/Account.jsx'
import Cart from './pages/Cart.jsx'
import Checkout from './pages/Checkout.jsx'
import Home from './pages/Home.jsx'
import Login from './pages/Login.jsx'
import Menu from './pages/Menu.jsx'
import NotFound from './pages/NotFound.jsx'
import Order from './pages/Order.jsx'
import Orders from './pages/Orders.jsx'
import Register from './pages/Register.jsx'

const Reservations = lazy(() => import('./pages/Reservations.jsx'))
const MyReservations = lazy(() => import('./pages/Reservations.jsx').then((page) => ({ default: page.MyReservations })))
const AdminReservations = lazy(() => import('./pages/AdminReservations.jsx'))
const AdminTables = lazy(() => import('./pages/AdminTables.jsx'))
const AdminSettings = lazy(() => import('./pages/AdminSettings.jsx'))
const KitchenBoard = lazy(() => import('./pages/KitchenBoard.jsx'))
const AdminMenu = lazy(() => import('./pages/AdminMenu.jsx'))
const AdminMenuItem = lazy(() => import('./pages/AdminMenuItem.jsx'))
const AdminOrders = lazy(() => import('./pages/AdminOrders.jsx'))
const AdminDashboard = lazy(() => import('./pages/AdminDashboard.jsx'))
const AdminStaff = lazy(() => import('./pages/AdminStaff.jsx'))
const AdminReports = lazy(() => import('./pages/AdminReports.jsx'))
const ForgotPassword = lazy(() => import('./pages/ForgotPassword.jsx'))
const ResetPassword = lazy(() => import('./pages/ResetPassword.jsx'))
const VerifyEmail = lazy(() => import('./pages/VerifyEmail.jsx'))

function PageLoading({ customer = false }) {
  return (
    <div role="status" className={`min-h-svh px-gutter ${customer ? '' : 'pt-nav'} pb-section`}>
      <span className="sr-only">Loading page</span>
      <div className="mx-auto max-w-3xl pt-12">
        <div className="skeleton h-10 w-2/3" />
        <div className="skeleton mt-8 h-24 w-full" />
      </div>
    </div>
  )
}

export default function App() {
  return (
    // reducedMotion="user": motion-driven movement is dropped for people who ask for less.
    <MotionConfig reducedMotion="user">
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<Home />} />
          <Route path="menu" element={<Menu />} />
          <Route path="cart" element={<Cart />} />
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
          <Route path="forgot-password" element={<Suspense fallback={<PageLoading customer />}><ForgotPassword /></Suspense>} />
          <Route path="reset-password" element={<Suspense fallback={<PageLoading customer />}><ResetPassword /></Suspense>} />
          <Route path="verify-email" element={<Suspense fallback={<PageLoading customer />}><VerifyEmail /></Suspense>} />
          <Route element={<RequireAuth />}>
            <Route path="account" element={<Account />} />
            <Route path="checkout" element={<Checkout />} />
            <Route path="orders" element={<Orders />} />
            <Route path="orders/:id" element={<Order />} />
            <Route path="reservations/new" element={<Suspense fallback={<PageLoading customer />}><Reservations /></Suspense>} />
            <Route path="reservations" element={<Suspense fallback={<PageLoading customer />}><MyReservations /></Suspense>} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route element={<AdminGuard />}>
          <Route path="admin" element={<AdminLayout />}>
            <Route index element={<Suspense fallback={<PageLoading />}><AdminDashboard /></Suspense>} />
            <Route path="kitchen" element={<Suspense fallback={<PageLoading />}><KitchenBoard /></Suspense>} />
            <Route path="orders" element={<Suspense fallback={<PageLoading />}><AdminOrders /></Suspense>} />
            <Route path="staff" element={<Suspense fallback={<PageLoading />}><AdminStaff /></Suspense>} />
            <Route path="menu" element={<Suspense fallback={<PageLoading />}><AdminMenu /></Suspense>} />
            <Route path="menu/new" element={<Suspense fallback={<PageLoading />}><AdminMenuItem /></Suspense>} />
            <Route path="menu/:id/edit" element={<Suspense fallback={<PageLoading />}><AdminMenuItem /></Suspense>} />
            <Route path="reports" element={<Suspense fallback={<PageLoading />}><AdminReports /></Suspense>} />
            <Route path="reservations" element={<Suspense fallback={<PageLoading />}><AdminReservations /></Suspense>} />
            <Route path="tables" element={<Suspense fallback={<PageLoading />}><AdminTables /></Suspense>} />
            <Route path="settings" element={<Suspense fallback={<PageLoading />}><AdminSettings /></Suspense>} />
          </Route>
        </Route>
      </Routes>
      <Intro />
    </BrowserRouter>
    </MotionConfig>
  )
}
