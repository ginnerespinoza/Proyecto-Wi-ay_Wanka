import { useEffect, useState } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { NotificationProvider } from './context/NotificationContext'
import Login from './pages/Login'
import AdminDashboard from './pages/admin/Dashboard'
import Socios from './pages/admin/Socios'
import Cuentas from './pages/admin/Cuentas'
import Prestamos from './pages/admin/Prestamos'
import Solicitudes from './pages/admin/Solicitudes'
import Aportaciones from './pages/admin/Aportaciones'
import AhorroKids from './pages/admin/AhorroKids'
import Tarjetas from './pages/admin/Tarjetas'
import Transferencias from './pages/admin/Transferencias'
import CajaChica from './pages/admin/CajaChica'
import Reportes from './pages/admin/Reportes'
import Usuarios from './pages/admin/Usuarios'
import Notificaciones from './pages/admin/Notificaciones'
import Auditoria from './pages/admin/Auditoria'
import ClientPortal from './pages/client/ClientPortal'

function RutaProtegida({ children, soloAdmin }) {
  const { usuario, cargando } = useAuth()
  if (cargando) return <Spinner />
  if (!usuario) return <Navigate to="/login" replace />
  const esStaff = usuario.rol === 'administrador' || usuario.rol === 'operador'
  if (soloAdmin && !esStaff) return <Navigate to="/cliente" replace />
  return children
}

function RutaCliente({ children }) {
  const { usuario, cargando } = useAuth()
  if (cargando) return <Spinner />
  if (!usuario) return <Navigate to="/login" replace />
  if (usuario.rol === 'administrador' || usuario.rol === 'operador') return <Navigate to="/admin" replace />
  return children
}

function Spinner() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: 'var(--bg)' }}>
      <div style={{ width: 40, height: 40, border: '3px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}

function AvisoDePermisos() {
  const [visible, mostrar] = useState(false)
  useEffect(() => {
    const denegado = () => mostrar(true)
    window.addEventListener('ww-acceso-denegado', denegado)
    return () => window.removeEventListener('ww-acceso-denegado', denegado)
  }, [])
  return visible && <div role="alert">Acceso denegado para esta operación. <button onClick={() => mostrar(false)}>Cerrar</button></div>
}

export default function App() {
  const { usuario } = useAuth()
  const isStaff = usuario?.rol === 'administrador' || usuario?.rol === 'operador'

  return (
    <NotificationProvider>
      <AvisoDePermisos />
      <Routes>
        <Route path="/login" element={
          usuario ? <Navigate to={isStaff ? '/admin' : '/cliente'} replace /> : <Login />
        } />

        {/* Admin routes */}
        <Route path="/admin"               element={<RutaProtegida soloAdmin><AdminDashboard /></RutaProtegida>} />
        <Route path="/admin/socios"        element={<RutaProtegida soloAdmin><Socios /></RutaProtegida>} />
        <Route path="/admin/cuentas"       element={<RutaProtegida soloAdmin><Cuentas /></RutaProtegida>} />
        <Route path="/admin/prestamos"     element={<RutaProtegida soloAdmin><Prestamos /></RutaProtegida>} />
        <Route path="/admin/solicitudes"   element={<RutaProtegida soloAdmin><Solicitudes /></RutaProtegida>} />
        <Route path="/admin/aportaciones"  element={<RutaProtegida soloAdmin><Aportaciones /></RutaProtegida>} />
        <Route path="/admin/ahorro-kids"   element={<RutaProtegida soloAdmin><AhorroKids /></RutaProtegida>} />
        <Route path="/admin/tarjetas"      element={<RutaProtegida soloAdmin><Tarjetas /></RutaProtegida>} />
        <Route path="/admin/transferencias" element={<RutaProtegida soloAdmin><Transferencias /></RutaProtegida>} />
        <Route path="/admin/caja-chica"    element={<RutaProtegida soloAdmin><CajaChica /></RutaProtegida>} />
        <Route path="/admin/reportes"      element={<RutaProtegida soloAdmin><Reportes /></RutaProtegida>} />
        <Route path="/admin/notificaciones" element={<RutaProtegida soloAdmin><Notificaciones /></RutaProtegida>} />
        <Route path="/admin/auditoria"     element={<RutaProtegida soloAdmin><Auditoria /></RutaProtegida>} />
        <Route path="/admin/usuarios"      element={<RutaProtegida soloAdmin><Usuarios /></RutaProtegida>} />

        {/* Cliente */}
        <Route path="/cliente" element={<RutaCliente><ClientPortal /></RutaCliente>} />

        {/* Root redirect */}
        <Route path="/" element={
          <Navigate to={usuario ? (isStaff ? '/admin' : '/cliente') : '/login'} replace />
        } />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </NotificationProvider>
  )
}
