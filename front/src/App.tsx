import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Login from './pages/Login'
import FamilyLogin from './pages/family/FamilyLogin'
import Dashboard from './pages/officer/Dashboard'
import CaseCreate from './pages/officer/CaseCreate'
import CaseDetail from './pages/officer/CaseDetail'
import Statistics from './pages/officer/Statistics'
import Profile from './pages/officer/Profile'
import DocumentsAdmin from './pages/officer/DocumentsAdmin'
import FamilyCase from './pages/family/FamilyCase'
import ProtectedRoute from './components/ProtectedRoute'
import FamilyProtectedRoute from './components/FamilyProtectedRoute'
import AppLayout from './components/AppLayout'

function OfficerRoute({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <AppLayout>{children}</AppLayout>
    </ProtectedRoute>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Публічні */}
        <Route path="/login" element={<Login />} />
        <Route path="/family/login" element={<FamilyLogin />} />

        {/* Офіцери — з AppLayout */}
        <Route path="/dashboard" element={<OfficerRoute><Dashboard /></OfficerRoute>} />
        <Route path="/cases/new" element={<OfficerRoute><CaseCreate /></OfficerRoute>} />
        <Route path="/cases/:id" element={<OfficerRoute><CaseDetail /></OfficerRoute>} />
        <Route path="/admin/statistics" element={<OfficerRoute><Statistics /></OfficerRoute>} />
        <Route path="/admin/documents" element={<OfficerRoute><DocumentsAdmin /></OfficerRoute>} />
        <Route path="/profile" element={<OfficerRoute><Profile /></OfficerRoute>} />

        {/* Родичі — без AppLayout */}
        <Route path="/family/case" element={
          <FamilyProtectedRoute><FamilyCase /></FamilyProtectedRoute>
        } />

        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
