import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import Catalog from './Catalog'
import { LoadingScreen } from '../components/LoadingScreen'

export default function Home() {
  const { profile } = useAuth()

  // Still loading auth / profile
  if (!profile) return <LoadingScreen />

  if (profile.role === 'admin') {
    return <Navigate to="/admin/portfolios" replace />
  }

  return <Catalog />
}