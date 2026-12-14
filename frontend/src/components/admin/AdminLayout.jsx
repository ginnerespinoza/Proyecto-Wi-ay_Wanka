import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { Icons } from '../Icons'

const navItems = [
  { to: '/admin', label: 'Dashboard', icon: 'Dashboard', end: true },
  { to: '/admin/socios', label: 'Socios', icon: 'Users' },
  { to: '/admin/prestamos', label: 'Préstamos', icon: 'DollarSign' },
  { to: '/admin/aportaciones', label: 'Aportaciones', icon: 'Calendar' },
  { to: '/admin/ahorro-kids', label: 'Ahorro Kids', icon: 'Baby' },
  { to: '/admin/caja-chica', label: 'Caja Chica', icon: 'Wallet' },
  { to: '/admin/reportes', label: 'Reportes', icon: 'TrendingUp' },
  { to: '/admin/usuarios', label: 'Usuarios', icon: 'Shield' },
]

export default function AdminLayout() {
  const { usuario, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => { logout(); navigate('/login') }

  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      <aside style={{ width: 'var(--sidebar-width)', background: 'var(--primary)', display: 'flex', flexDirection: 'column', position: 'fixed', top: 0, left: 0, height: '100vh', zIndex: 100 }}>
        <div style={{ padding: '20px 20px 16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
            <div style={{ width: '36px', height: '36px', background: 'var(--accent)', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Icons.Bank size={20} color="white" />
            </div>
            <div>
              <div style={{ color: 'white', fontWeight: '700', fontSize: '15px', letterSpacing: '-0.2px' }}>WIÑAY WANKA</div>
              <div style={{ color: 'rgba(255,255,255,0.55)', fontSize: '11px' }}>Panel Administrativo</div>
            </div>
          </div>
        </div>

        <div style={{ padding: '0 12px', flex: 1, overflowY: 'auto' }}>
          <div style={{ fontSize: '11px', fontWeight: '600', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', letterSpacing: '0.8px', padding: '8px 8px 6px' }}>Menú principal</div>
          {navItems.map(({ to, label, icon, end }) => {
            const IconComponent = Icons[icon]
            return (
              <NavLink key={to} to={to} end={end} style={({ isActive }) => ({
                display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', borderRadius: '8px', marginBottom: '2px',
                color: isActive ? 'white' : 'rgba(255,255,255,0.65)',
                background: isActive ? 'rgba(255,255,255,0.12)' : 'transparent',
                fontWeight: isActive ? '600' : '400', fontSize: '14px', transition: 'all 0.15s',
                textDecoration: 'none',
              })}>
                <div style={{ width: '20px', display: 'flex', justifyContent: 'center' }}>
                  <IconComponent size={18} color={isActive ? 'white' : 'rgba(255,255,255,0.65)'} />
                </div>
                {label}
              </NavLink>
            )
          })}
        </div>

        <div style={{ padding: '16px 20px', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
            <div style={{ width: '34px', height: '34px', background: 'rgba(255,255,255,0.15)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Icons.User size={18} color="rgba(255,255,255,0.8)" />
            </div>
            <div>
              <div style={{ color: 'white', fontSize: '13px', fontWeight: '600' }}>{usuario?.nombre}</div>
              <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: '11px' }}>Administrador</div>
            </div>
          </div>
          <button onClick={handleLogout} style={{ width: '100%', padding: '9px', background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '8px', color: 'rgba(255,255,255,0.8)', fontSize: '13px', cursor: 'pointer', transition: 'all 0.15s', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
            onMouseEnter={(e) => e.target.style.background = 'rgba(255,255,255,0.18)'}
            onMouseLeave={(e) => e.target.style.background = 'rgba(255,255,255,0.1)'}>
            <Icons.LogOut size={16} color="rgba(255,255,255,0.8)" />
            Cerrar sesión
          </button>
        </div>
      </aside>

      <main style={{ marginLeft: 'var(--sidebar-width)', flex: 1, minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
        <header style={{ height: 'var(--header-height)', background: 'var(--white)', borderBottom: '1px solid var(--gray-200)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 28px', position: 'sticky', top: 0, zIndex: 50 }}>
          <div style={{ fontSize: '13px', color: 'var(--gray-500)' }}>Sistema Integral Financiero · Panel de Control</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 12px', background: 'var(--success-bg)', borderRadius: '20px' }}>
            <div style={{ width: '7px', height: '7px', borderRadius: '50%', background: 'var(--success)' }} />
            <span style={{ fontSize: '12px', color: 'var(--success)', fontWeight: '500' }}>Sistema activo</span>
          </div>
        </header>
        <div style={{ padding: '28px', flex: 1 }}>
          <Outlet />
        </div>
      </main>
    </div>
  )
}
