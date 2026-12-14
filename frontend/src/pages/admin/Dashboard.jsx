import { useState, useEffect } from 'react'
import AdminLayout from '../../components/AdminLayout'
import { reportesApi, solicitudesApi } from '../../services/api'
import { useNavigate } from 'react-router-dom'
import { Icons } from '../../components/Icons'

const fmt = (n) => `S/ ${Number(n || 0).toLocaleString('es-PE', { minimumFractionDigits: 2 })}`

const KPI = ({ label, value, sub, IconComponent, color = 'var(--primary)', onClick }) => (
  <div onClick={onClick} style={{
    background: '#fff', borderRadius: 16, padding: '22px 24px', border: '1px solid var(--border)',
    boxShadow: 'var(--shadow-sm)', cursor: onClick ? 'pointer' : 'default',
    transition: 'all 0.2s'
  }}
    onMouseEnter={e => onClick && (e.currentTarget.style.transform = 'translateY(-3px)', e.currentTarget.style.boxShadow = 'var(--shadow-lg)')}
    onMouseLeave={e => onClick && (e.currentTarget.style.transform = '', e.currentTarget.style.boxShadow = 'var(--shadow-sm)')}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
      <div style={{ width: 40, height: 40, borderRadius: 10, background: `${color}15`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <IconComponent size={22} color={color} />
      </div>
      {sub && <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', background: 'var(--bg)', padding: '3px 8px', borderRadius: 6 }}>{sub}</span>}
    </div>
    <div style={{ fontSize: 28, fontWeight: 800, color, letterSpacing: '-0.5px', lineHeight: 1 }}>{value}</div>
    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginTop: 6 }}>{label}</div>
  </div>
)

export default function AdminDashboard() {
  const [stats, setStats] = useState(null)
  const [alertas, setAlertas] = useState([])
  const [solicitudes, setSolicitudes] = useState([])
  const [cargando, setCargando] = useState(true)
  const navigate = useNavigate()

  useEffect(() => {
    Promise.all([
      reportesApi.general(),
      reportesApi.alertas(),
      solicitudesApi.listar(),
    ]).then(([s, a, sol]) => {
      setStats(s.data)
      setAlertas((a.data || []).slice(0, 6))
      setSolicitudes((sol.data || []).filter(x => x.estado === 'PENDIENTE').slice(0, 5))
    }).finally(() => setCargando(false))
  }, [])

  if (cargando) return (
    <AdminLayout titulo="Dashboard" subtitulo="Cargando...">
      <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}>
        <div style={{ width: 40, height: 40, border: '3px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    </AdminLayout>
  )

  return (
    <AdminLayout titulo="Dashboard" subtitulo={`Resumen al ${new Date().toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}`}>

      {/* KPIs principales */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 20, marginBottom: 28 }}>
        <KPI IconComponent={Icons.Users} label="Socios Activos"       value={stats?.total_socios_activos ?? 0}                    onClick={() => navigate('/admin/socios')} />
        <KPI IconComponent={Icons.DollarSign} label="Préstamos Activos"    value={stats?.prestamos_activos ?? 0}     sub={fmt(stats?.monto_prestamos_activos)}  onClick={() => navigate('/admin/prestamos')} />
        <KPI IconComponent={Icons.Bank} label="Cuentas Ahorro"       value={fmt(stats?.total_cuentas_ahorro)}  color="var(--accent)"                      onClick={() => navigate('/admin/cuentas')} />
        <KPI IconComponent={Icons.Wallet} label="Cuentas Corriente"    value={fmt(stats?.total_cuentas_corriente)} color="var(--accent)"                    onClick={() => navigate('/admin/cuentas')} />
        <KPI IconComponent={Icons.Calendar} label={`Aportaciones ${new Date().getFullYear()}`} value={fmt(stats?.aportaciones_anio_actual)}                   onClick={() => navigate('/admin/aportaciones')} />
        <KPI IconComponent={Icons.Baby} label="Ahorro Kids"          value={fmt(stats?.total_ahorro_kids)}      color="#7c3aed"                           onClick={() => navigate('/admin/ahorro-kids')} />
        <KPI IconComponent={Icons.CreditCard} label="Tarjetas Activas"     value={stats?.tarjetas_activas ?? 0}                                                 onClick={() => navigate('/admin/tarjetas')} />
        <KPI IconComponent={Icons.Clipboard} label="Solicitudes Pendientes" value={stats?.solicitudes_pendientes ?? 0} color={stats?.solicitudes_pendientes > 0 ? 'var(--warning)' : 'var(--text-muted)'} onClick={() => navigate('/admin/solicitudes')} />
        <KPI IconComponent={Icons.Wallet} label="Saldo Caja Chica"     value={fmt(stats?.saldo_caja_chica)}       color={Number(stats?.saldo_caja_chica) >= 0 ? 'var(--accent)' : 'var(--danger)'} onClick={() => navigate('/admin/caja-chica')} />
        <KPI IconComponent={Icons.AlertTriangle} label="Cuotas Vencidas"      value={stats?.cuotas_vencidas ?? 0}        color={stats?.cuotas_vencidas > 0 ? 'var(--danger)' : 'var(--text-muted)'} onClick={() => navigate('/admin/reportes')} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 24 }}>
        {/* Alertas cuotas */}
        <div style={{ background: '#fff', borderRadius: 16, border: '1px solid var(--border)', overflow: 'hidden' }}>
          <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>⚠️ Alertas de Cuotas</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>Pendientes y vencidas</div>
            </div>
            <button className="btn btn-ghost" style={{ fontSize: 12 }} onClick={() => navigate('/admin/reportes')}>Ver todas →</button>
          </div>
          {alertas.length === 0 ? (
            <div style={{ padding: '40px 24px', textAlign: 'center', color: 'var(--text-muted)' }}>
              <div style={{ fontSize: 32, marginBottom: 8 }}>✅</div>
              <div style={{ fontWeight: 600 }}>Sin cuotas pendientes</div>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ background: 'var(--bg)' }}>
                    {['Socio', 'Cuota', 'Monto', 'Vence', 'Mora', 'Estado'].map(h => (
                      <th key={h} style={{ padding: '10px 16px', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', textAlign: 'left', borderBottom: '1px solid var(--border)' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {alertas.map(c => (
                    <tr key={c.cuota_id} style={{ borderBottom: '1px solid var(--border-light)' }}>
                      <td style={{ padding: '10px 16px' }}>
                        <div style={{ fontWeight: 600, fontSize: 13 }}>{c.nombres} {c.apellidos}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{c.codigo_socio}</div>
                      </td>
                      <td style={{ padding: '10px 16px', fontSize: 13 }}>#{c.numero_cuota}</td>
                      <td style={{ padding: '10px 16px', fontWeight: 700, fontSize: 13 }}>{fmt(c.monto_total)}</td>
                      <td style={{ padding: '10px 16px', fontSize: 12, color: 'var(--text-secondary)' }}>{new Date(c.fecha_vencimiento).toLocaleDateString('es-PE', { day: '2-digit', month: 'short' })}</td>
                      <td style={{ padding: '10px 16px', fontSize: 13, fontWeight: 700, color: c.dias_mora > 0 ? 'var(--danger)' : 'var(--text-muted)' }}>
                        {c.dias_mora > 0 ? `${c.dias_mora}d` : '—'}
                      </td>
                      <td style={{ padding: '10px 16px' }}>
                        <span style={{
                          padding: '2px 8px', borderRadius: 4, fontSize: 11, fontWeight: 600,
                          background: c.estado_cuota === 'VENCIDO' ? '#fef2f2' : '#fffbeb',
                          color: c.estado_cuota === 'VENCIDO' ? '#dc2626' : '#d97706',
                          border: `1px solid ${c.estado_cuota === 'VENCIDO' ? '#fee2e2' : '#fde68a'}`
                        }}>{c.estado_cuota}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Solicitudes pendientes */}
        <div style={{ background: '#fff', borderRadius: 16, border: '1px solid var(--border)', overflow: 'hidden' }}>
          <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>📋 Solicitudes de Préstamo</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>Pendientes de revisión</div>
            </div>
            <button className="btn btn-ghost" style={{ fontSize: 12 }} onClick={() => navigate('/admin/solicitudes')}>Ver todas →</button>
          </div>
          {solicitudes.length === 0 ? (
            <div style={{ padding: '40px 24px', textAlign: 'center', color: 'var(--text-muted)' }}>
              <div style={{ fontSize: 32, marginBottom: 8 }}>📭</div>
              <div style={{ fontWeight: 600 }}>Sin solicitudes pendientes</div>
            </div>
          ) : solicitudes.map(s => (
            <div key={s.id} style={{ padding: '14px 20px', borderBottom: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: 13 }}>{s.nombres} {s.apellidos}</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{fmt(s.monto_solicitado)} · {s.num_cuotas} meses</div>
              </div>
              <button className="btn btn-primary" style={{ fontSize: 12, padding: '5px 12px', background: 'var(--accent)' }}
                onClick={() => navigate('/admin/solicitudes')}>Revisar</button>
            </div>
          ))}
        </div>
      </div>
    </AdminLayout>
  )
}
