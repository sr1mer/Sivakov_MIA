import { Navigate } from 'react-router-dom'
import { useFamilyStore } from '../store/familyStore'

export default function FamilyProtectedRoute({ children }: { children: React.ReactNode }) {
  const { accessToken } = useFamilyStore()
  if (!accessToken) return <Navigate to="/family/login" replace />
  return <>{children}</>
}
