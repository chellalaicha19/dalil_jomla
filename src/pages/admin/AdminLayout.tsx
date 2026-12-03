import { LogOut, Plus, Store } from 'lucide-react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'

const NAV_LINKS = [
  { to: '/admin/portfolios', label: 'الحقائب' },
  { to: '/admin/orders', label: 'الطلبات' },
]

export default function AdminLayout() {
  const navigate = useNavigate()

  async function logout() {
    await supabase.auth.signOut()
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
              onClick={() => void logout()}
              aria-label="تسجيل الخروج"
              className="grid size-10 place-items-center rounded-xl bg-navy text-white"
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </div>

        <nav className="mx-auto flex max-w-5xl gap-2 px-4 pb-3">
          {NAV_LINKS.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                `rounded-xl px-4 py-1.5 text-sm font-semibold ${
                  isActive ? 'bg-navy text-white' : 'bg-soft text-navy'
                }`
              }
            >
              {l.label}
            </NavLink>
          ))}
        </nav>
      </header>

      <main>
        <Outlet />
      </main>
    </div>
  )
}