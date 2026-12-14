import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { Icons } from '../Icons'

const navItems = [
  { to: '/mi-cuenta', label: 'Inicio', icon: 'Dashboard', end: true },
  { to: '/mi-cuenta/prestamos', label: 'Mis Préstamos', icon: 'DollarSign' },
  { to: '/mi-cuenta/aportaciones', label: 'Aportaciones', icon: 'Calendar' },
  { to: '/mi-cuenta/ahorro-kids', label: 'Ahorro Kids', icon: 'Baby' },
]

export default function ClienteLayout() {
  const { usuario, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => { logout(); navigate('/login') }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--gray-50)' }}>
      <header style={{ background: 'var(--primary)', height: '64px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 24px', position: 'sticky', top: 0, zIndex: 100 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: '36px', height: '36px', background: 'var(--accent)', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Icons.Bank size={20} color="white" />
          </div>
          <div>
            <div style={{ color: 'white', fontWeight: '700', fontSize: '15px' }}>WIÑAY WANKA</div>
            <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: '11px' }}>Banca de socios</div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div style={{ textAlign: 'right' }}>
            <div style={{ color: 'white', fontSize: '13px', fontWeight: '600' }}>Hola, {usuario?.nombre}</div>
            <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: '11px' }}>Socio activo</div>
          </div>
          <button onClick={handleLogout} style={{ padding: '7px 14px', background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '8px', color: 'white', fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Icons.LogOut size={16} color="white" />
            Salir
          </button>
        </div>
      </header>

      <nav style={{ background: 'var(--primary-dark)', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
        <div style={{ maxWidth: '1100px', margin: '0 auto', display: 'flex', padding: '0 24px' }}>
          {navItems.map(({ to, label, icon, end }) => {
            const IconComponent = Icons[icon]
            return (
              <NavLink key={to} to={to} end={end} style={({ isActive }) => ({
                display: 'flex', alignItems: 'center', gap: '7px', padding: '12px 16px', fontSize: '13px', fontWeight: '500',
                color: isActive ? 'white' : 'rgba(255,255,255,0.6)',
                borderBottom: isActive ? '2px solid var(--accent)' : '2px solid transparent',
                textDecoration: 'none', transition: 'all 0.15s',
              })}>
                <IconComponent size={16} color={isActive ? 'white' : 'rgba(255,255,255,0.6)'} />
                {label}
              </NavLink>
            )
          })}
        </div>
      </nav>

      <main style={{ maxWidth: '1100px', margin: '0 auto', padding: '28px 24px' }}>
        <Outlet />
      </main>

      <footer style={{ textAlign: 'center', padding: '24px', color: 'var(--gray-400)', fontSize: '12px', borderTop: '1px solid var(--gray-200)', marginTop: '40px' }}>
        © 2026 WIÑAY WANKA · Universidad Tecnológica del Perú · Todos los derechos reservados
      </footer>
    </div>
  )
}
