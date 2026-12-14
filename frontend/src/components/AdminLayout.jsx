import { NavLink, useNavigate, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useNotificaciones } from '../context/NotificationContext'
import Icons from './Icons'
import ChatbotWidget from './ChatbotWidget'

const NAV = [
  { to: '/admin',              label: 'Dashboard',       icon: 'Dashboard', end: true },
  { to: '/admin/socios',       label: 'Socios',          icon: 'Users' },
  { to: '/admin/cuentas',      label: 'Cuentas',         icon: 'Bank' },
  { to: '/admin/prestamos',    label: 'Préstamos',       icon: 'DollarSign' },
  { to: '/admin/solicitudes',  label: 'Solicitudes',     icon: 'Clipboard' },
  { to: '/admin/aportaciones', label: 'Aportaciones',    icon: 'Calendar' },
  { to: '/admin/ahorro-kids',  label: 'Ahorro Kids',     icon: 'Baby' },
  { to: '/admin/tarjetas',     label: 'Tarjetas',        icon: 'CreditCard' },
  { to: '/admin/transferencias',label: 'Transferencias', icon: 'RefreshCw' },
  { to: '/admin/caja-chica',   label: 'Caja Chica',      icon: 'Wallet' },
  { to: '/admin/reportes',     label: 'Reportes',        icon: 'BarChart' },
  { to: '/admin/notificaciones', label: 'Notificaciones', icon: 'Bell' },
  { to: '/admin/auditoria',    label: 'Auditoría',       icon: 'FileSearch' },
  { to: '/admin/usuarios',     label: 'Usuarios',        icon: 'Lock' },
]

export default function AdminLayout({ titulo, subtitulo, children }) {
  const { usuario, logout } = useAuth()
  const navigate = useNavigate()
  const { noLeidas } = useNotificaciones()

  const handleLogout = () => { logout(); navigate('/login') }
  const initials = usuario ? `${usuario.nombre?.[0] || ''}${usuario.apellido?.[0] || ''}`.toUpperCase() : 'U'

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden', background: 'var(--bg)' }}>
      {/* Sidebar */}
      <aside style={{
        width: 'var(--sidebar-width)', background: 'var(--primary)', display: 'flex',
        flexDirection: 'column', flexShrink: 0, overflowY: 'auto',
        borderRight: '1px solid rgba(255,255,255,0.05)'
      }}>
        {/* Logo */}
        <div style={{ padding: '28px 24px 20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              width: 36, height: 36, background: 'var(--accent)', borderRadius: 10,
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, flexShrink: 0
            }}>
              <Icons.Bank size={20} color="#fff" />
            </div>
            <div>
              <div style={{ color: '#fff', fontWeight: 800, fontSize: 15, letterSpacing: '-0.3px' }}>WIÑAY WANKA</div>
              <div style={{ color: 'var(--accent-light)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1.5px' }}>Sistema Financiero</div>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: '0 12px' }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase', letterSpacing: '1.2px', padding: '8px 12px 6px' }}>Menú principal</div>
          {NAV.map(({ to, label, icon, end }) => {
            const IconComponent = Icons[icon]
            return (
              <NavLink key={to} to={to} end={end} style={({ isActive }) => ({
                display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px',
                borderRadius: 8, marginBottom: 2, textDecoration: 'none', fontSize: 13, fontWeight: 500,
                color: isActive ? '#fff' : 'rgba(255,255,255,0.6)',
                background: isActive ? 'var(--accent)' : 'transparent',
                boxShadow: isActive ? '0 4px 12px rgba(5,150,105,0.3)' : 'none',
                transition: 'all 0.15s'
              })}>
                <span style={{ width: 20, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <IconComponent size={18} />
                </span>
                {label}
              </NavLink>
            )
          })}
        </nav>

        {/* Footer */}
        <div style={{ padding: '16px', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', background: 'rgba(255,255,255,0.04)', borderRadius: 10, marginBottom: 10 }}>
            <div style={{
              width: 36, height: 36, borderRadius: 10, background: 'var(--accent)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontWeight: 800, color: '#fff', fontSize: 13, flexShrink: 0
            }}>{initials}</div>
            <div style={{ minWidth: 0 }}>
              <div style={{ color: '#fff', fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{usuario?.nombre} {usuario?.apellido}</div>
              <div style={{ color: 'var(--accent-light)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase' }}>{usuario?.rol}</div>
            </div>
          </div>
          <button onClick={handleLogout} style={{
            width: '100%', padding: '9px', background: 'rgba(255,255,255,0.07)',
            border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8,
            color: 'rgba(255,255,255,0.7)', fontSize: 13, cursor: 'pointer', fontWeight: 600,
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8
          }}>
            <Icons.LogOut size={16} />
            Cerrar sesión
          </button>
        </div>
      </aside>

      {/* Main */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {/* Topbar */}
        <header style={{
          height: 64, background: '#fff', borderBottom: '1px solid var(--border)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '0 32px', flexShrink: 0
        }}>
          <div>
            {titulo && <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--primary)', letterSpacing: '-0.3px' }}>{titulo}</div>}
            {subtitulo && <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{subtitulo}</div>}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {/* Notificaciones */}
            <button
              onClick={() => navigate('/admin/notificaciones')}
              style={{ position: 'relative', padding: 8, borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              <Icons.Bell size={18} color="var(--text-secondary)" />
              {noLeidas > 0 && (
                <span style={{
                  position: 'absolute', top: 2, right: 2, width: 16, height: 16,
                  background: 'var(--danger)', borderRadius: '50%', fontSize: 10,
                  color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700
                }}>{noLeidas > 9 ? '9+' : noLeidas}</span>
              )}
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '5px 10px', background: '#ecfdf5', borderRadius: 20 }}>
              <div style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--accent)' }} />
              <span style={{ fontSize: 12, color: 'var(--accent)', fontWeight: 600 }}>Sistema activo</span>
            </div>
          </div>
        </header>

        {/* Content */}
        <main style={{ flex: 1, overflowY: 'auto', padding: 32 }}>
          {children ?? <Outlet />}
        </main>
      </div>

      {/* Asistente financiero */}
      <ChatbotWidget />
    </div>
  )
}
