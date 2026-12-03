import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import Catalog from './Catalog'

export default function Home() {
  const { profile } = useAuth()

  // Still loading auth / profile
  if (!profile) {
    return (
      <main className="mx-auto max-w-md p-6">
        <p className="text-sm text-slate-500">جارٍ التحميل…</p>
      </main>
    )
  }

  if (profile.role === 'admin') {
    return <Navigate to="/admin/portfolios" replace />
  }

  return <Catalog />
}