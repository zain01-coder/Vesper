import { MotionConfig } from 'motion/react'
import { BrowserRouter, Route, Routes } from 'react-router'

import { RequireAuth } from './components/auth/RequireAuth.jsx'
import { AdminGuard } from './components/admin/AdminGuard.jsx'
import { AdminLayout } from './components/admin/AdminLayout.jsx'
import { Intro } from './components/intro/Intro.jsx'
import { AppShell } from './components/layout/AppShell.jsx'
import Account from './pages/Account.jsx'
import AdminMenu from './pages/AdminMenu.jsx'
import AdminMenuItem from './pages/AdminMenuItem.jsx'
import AdminReports from './pages/AdminReports.jsx'
import Cart from './pages/Cart.jsx'
import Checkout from './pages/Checkout.jsx'
import Home from './pages/Home.jsx'
import Login from './pages/Login.jsx'
import Menu from './pages/Menu.jsx'
import NotFound from './pages/NotFound.jsx'
import Order from './pages/Order.jsx'
import Orders from './pages/Orders.jsx'
import Register from './pages/Register.jsx'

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
          <Route element={<RequireAuth />}>
            <Route path="account" element={<Account />} />
            <Route path="checkout" element={<Checkout />} />
            <Route path="orders" element={<Orders />} />
            <Route path="orders/:id" element={<Order />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route element={<AdminGuard />}>
          <Route path="admin" element={<AdminLayout />}>
            <Route path="menu" element={<AdminMenu />} />
            <Route path="menu/new" element={<AdminMenuItem />} />
            <Route path="menu/:id/edit" element={<AdminMenuItem />} />
            <Route path="reports" element={<AdminReports />} />
          </Route>
        </Route>
      </Routes>
      <Intro />
    </BrowserRouter>
    </MotionConfig>
  )
}
