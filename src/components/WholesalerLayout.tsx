import { LifeBuoy,LogOut, Package, Store, Truck, User } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import ConfirmDialog from './ConfirmDialog'
import { supabase } from '../lib/supabase'

type Tab = {
  to: string
  label: string
  icon: LucideIcon
  match: (path: string) => boolean
}

const TABS: Tab[] = [
  {
    to: '/',
    label: 'السوق',
    icon: Store,
    match: (p) => p === '/' || p.startsWith('/portfolios'),
  },
  { to: '/orders', label: 'طلباتي', icon: Truck, match: (p) => p.startsWith('/orders') },
  { to: '/my', label: 'حقائبي', icon: Package, match: (p) => p.startsWith('/my') },
  { to: '/help', label: 'المساعدة والدفع', icon: LifeBuoy, match: (p) => p.startsWith('/help') },
]

export default function WholesalerLayout() {
  const { pathname } = useLocation()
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
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <Link to="/" className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-xl bg-navy text-emerald-300">
              <Store className="size-5" />
            </span>
            <span>
              <span className="block font-bold leading-tight text-navy">دليل جملة</span>
              <span className="block text-xs font-semibold text-navy/60">
                سوق الجملة الجزائري
              </span>
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              to="/profile"
              aria-label="ملفي الشخصي"
              className={`grid size-11 place-items-center rounded-xl text-white ${
                pathname === '/profile' ? 'bg-brand' : 'bg-navy'
              }`}
            >
              <User className="size-5" />
            </Link>
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              aria-label="تسجيل الخروج"
              className="grid size-11 place-items-center rounded-xl bg-soft text-navy"
            >
              <LogOut className="size-5" />
            </button>
          </div>
        </div>

        <nav className="mx-auto flex max-w-3xl overflow-x-auto px-2" aria-label="التنقل الرئيسي">
          {TABS.map((t) => {
            const active = t.match(pathname)
            const Icon = t.icon
            return (
              <Link
                key={t.to}
                to={t.to}
                aria-current={active ? 'page' : undefined}
                className={`flex shrink-0 items-center gap-1.5 border-b-4 px-3 py-3 text-sm font-bold ${
                  active ? 'border-brand text-brand' : 'border-transparent text-navy/70'
                }`}
              >
                <Icon className="size-5" />
                {t.label}
              </Link>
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