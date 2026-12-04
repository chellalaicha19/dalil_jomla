import { ClipboardList, Contact, LogOut, Package, Plus, Store, Users } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import ConfirmDialog from '../../components/ConfirmDialog'
import { supabase } from '../../lib/supabase'

const NAV_LINKS = [
  { to: '/admin/portfolios', label: 'الحقائب', icon: Package },
  { to: '/admin/orders', label: 'الطلبات', icon: ClipboardList },
  { to: '/admin/subscriptions', label: 'الاشتراكات', icon: Users },
  { to: '/admin/wholesalers', label: 'التجار', icon: Contact },
]

export default function AdminLayout() {
  const navigate = useNavigate()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)

  async function logout() {
    setLoggingOut(true)
    const { error } = await supabase.auth.signOut()
    if (error) {
      setLoggingOut(false)
      return
    }
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-screen bg-surface">
      <header className="sticky top-0 z-20 border-b border-navy/10 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <Link to="/admin/portfolios" className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-brand text-white">
              <Store className="size-5" />
            </span>
            <span>
              <span className="block font-bold leading-tight text-navy">دليل جملة</span>
              <span className="block text-xs font-semibold text-brand">لوحة الإدارة</span>
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <span className="hidden rounded-lg bg-soft px-3 py-1 text-xs font-semibold text-navy sm:inline">
              مدير المنصة (Admin)
            </span>
            <Link
              to="/admin/portfolios/new"
              className="flex items-center gap-1 rounded-xl bg-brand px-3 py-2 text-sm font-semibold text-white"
            >
              <Plus className="size-4" />
              حقيبة جديدة
            </Link>
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              aria-label="تسجيل الخروج"
              className="grid size-10 place-items-center rounded-xl bg-navy text-white"
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </div>

       <nav className="mx-auto flex max-w-5xl overflow-x-auto px-2" aria-label="التنقل الرئيسي">
  {NAV_LINKS.map((l) => {
    const Icon = l.icon
    return (
      <NavLink
        key={l.to}
        to={l.to}
        className={({ isActive }) =>
          `flex shrink-0 items-center gap-2 border-b-4 px-4 py-3 text-sm font-bold ${
            isActive ? 'border-brand text-brand' : 'border-transparent text-navy/70'
          }`
        }
      >
        <Icon className="size-5" />
        {l.label}
      </NavLink>
    )
  })}
</nav>
      </header>

      <main>
        <Outlet />
      </main>
            <ConfirmDialog
        open={confirmOpen}
        title="تسجيل الخروج"
        message="هل تريد فعلاً تسجيل الخروج من حسابك؟"
        confirmLabel="تأكيد الخروج"
        cancelLabel="إلغاء"
        busy={loggingOut}
        onConfirm={() => void logout()}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  )
}