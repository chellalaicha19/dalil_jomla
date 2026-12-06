import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { LoadingScreen } from './LoadingScreen'
import { ErrorState } from './ErrorState'

type Props = { role?: 'admin'; allowIncomplete?: boolean }

export function ProtectedRoute({ role, allowIncomplete }: Props) {
  const { session, profile, profileFailed, refreshProfile, loading } = useAuth()
  const location = useLocation()

  if (loading) return <LoadingScreen fullScreen />

  if (!session) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }
  if (profileFailed) {
    return (
      <ErrorState
        message="تعذّر تحميل حسابك. تحقق من الاتصال وحاول مرة أخرى."
        onRetry={() => void refreshProfile()}
      />
    )
  }

  const incomplete = !profile?.phone || !profile?.wilaya
  if (incomplete && !allowIncomplete) {
    return <Navigate to="/complete-profile" replace />
  }

  if (role === 'admin' && profile?.role !== 'admin') {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}