import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { LockScreen } from './LockScreen'

export function ProtectedRoute() {
  const { user, loading, isLocked } = useAuth()

  if (loading) return <LoadingSpinner className="min-h-screen" />
  if (!user) return <Navigate to="/login" replace />
  if (isLocked) return <LockScreen />

  return <Outlet />
}

export function PublicRoute() {
  const { user, loading } = useAuth()

  if (loading) return <LoadingSpinner className="min-h-screen" />
  if (user) return <Navigate to="/dashboard" replace />

  return <Outlet />
}
