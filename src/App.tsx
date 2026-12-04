import { Navigate, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from './components/ProtectedRoute'
import Login from './pages/Login'
import Signup from './pages/Signup'
import CompleteProfile from './pages/CompleteProfile'
import Home from './pages/Home'
import AdminPortfolios from './pages/admin/AdminPortfolios'
import PortfolioForm from './pages/admin/PortfolioForm'
import AdminContacts from './pages/admin/AdminContacts'
import AdminLayout from './pages/admin/AdminLayout'
import ImportContacts from './pages/admin/ImportContacts'
import PortfolioDetail from './pages/PortfolioDetail'
import OrderCreate from './pages/OrderCreate'
import OrderDetail from './pages/OrderDetail'
import MyPortfolios from './pages/MyPortfolios'
import AdminOrders from './pages/admin/AdminOrders'
import WholesalerLayout from './components/WholesalerLayout'
import MyOrders from './pages/MyOrders'
import ContactDetail from './pages/ContactDetail'
import Profile from './pages/Profile'
import Help from './pages/Help'
import AdminSubscriptions from './pages/admin/AdminSubscriptions'
import AdminWholesalers from './pages/admin/AdminWholesalers'
import AdminWholesalerDetail from './pages/admin/AdminWholesalerDetail'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />

      <Route element={<ProtectedRoute allowIncomplete />}>
        <Route path="/complete-profile" element={<CompleteProfile />} />
      </Route>

            <Route element={<ProtectedRoute />}>
        <Route element={<WholesalerLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/portfolios/:id" element={<PortfolioDetail />} />
          <Route path="/portfolios/:id/order" element={<OrderCreate />} />
          <Route path="/orders" element={<MyOrders />} />
          <Route path="/orders/:id" element={<OrderDetail />} />
          <Route path="/my" element={<MyPortfolios />} />
                    <Route path="/my/contacts/:id" element={<ContactDetail />} />
          <Route path="/profile" element={<Profile />} />
<Route path="/help" element={<Help />} />
        </Route>
      </Route>

            <Route element={<ProtectedRoute role="admin" />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin" element={<Navigate to="/admin/portfolios" replace />} />
          <Route path="/admin/portfolios" element={<AdminPortfolios />} />
          <Route path="/admin/portfolios/new" element={<PortfolioForm />} />
          <Route path="/admin/portfolios/:id" element={<PortfolioForm />} />
          <Route path="/admin/portfolios/:id/contacts" element={<AdminContacts />} />
          <Route path="/admin/portfolios/:id/import" element={<ImportContacts />} />
          <Route path="/admin/orders" element={<AdminOrders />} />
          <Route path="/admin/subscriptions" element={<AdminSubscriptions />} />
                    <Route path="/admin/wholesalers" element={<AdminWholesalers />} />
                              <Route path="/admin/wholesalers/:id" element={<AdminWholesalerDetail />} />
                  
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    
  )
}