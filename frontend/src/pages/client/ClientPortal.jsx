import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useNotificaciones } from '../../context/NotificationContext'
import { Icons } from '../../components/Icons'
import NotificacionCampana from '../../components/NotificacionCampana'
import {
  sociosApi, aportacionesApi, cuentasAhorroApi,
  cuentasCorrienteApi, tarjetasApi, solicitudesApi,
  transferenciasApi, authApi
} from '../../services/api'

const fmt = (n) => `S/ ${Number(n || 0).toLocaleString('es-PE', { minimumFractionDigits: 2 })}`
const MESES = ['','Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic']

const Modal = ({ titulo, onClose, children, wide }) => (
  <div onClick={e => e.target === e.currentTarget && onClose()}
    style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 20 }}>
    <div style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: wide ? 680 : 500, maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 25px 50px rgba(0,0,0,0.3)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '22px 26px', borderBottom: '1px solid var(--border)' }}>
        <span style={{ fontSize: 16, fontWeight: 700 }}>{titulo}</span>
        <button onClick={onClose} style={{ fontSize: 22, color: 'var(--text-muted)', lineHeight: 1 }}>×</button>
      </div>
      {children}
    </div>
  </div>
)

export default function ClientPortal() {
  const { usuario, logout } = useAuth()
  const navigate = useNavigate()
  const [tab, setTab] = useState('inicio')
  const [socio, setSocio] = useState(null)
  const [resumen, setResumen] = useState(null)
  const [cuentasAhorro, setCuentasAhorro] = useState([])
  const [cuentasCorriente, setCuentasCorriente] = useState([])
  const [tarjetas, setTarjetas] = useState([])
  const [cargando, setCargando] = useState(true)
  const [modal, setModal] = useState(null)
  const { noLeidas } = useNotificaciones()

  const recargarDatos = useCallback(() => {
    if (!socio) return
    return Promise.all([
      sociosApi.resumen(socio.id),
      cuentasAhorroApi.porSocio(socio.id),
      cuentasCorrienteApi.porSocio(socio.id),
      tarjetasApi.porSocio(socio.id),
    ]).then(res => {
      setResumen(res[0].data)
      setCuentasAhorro(res[1].data)
      setCuentasCorriente(res[2].data)
      setTarjetas(res[3].data)
    })
  }, [socio])

  useEffect(() => {
    if (tab === 'inicio' || tab === 'cuentas') recargarDatos()
  }, [tab])

  useEffect(() => {
    sociosApi.listar().then(r => {
      const s = r.data.find(x => x.usuario_id === usuario?.id)
      if (s) {
        setSocio(s)
        return Promise.all([
          sociosApi.resumen(s.id),
          cuentasAhorroApi.porSocio(s.id),
          cuentasCorrienteApi.porSocio(s.id),
          tarjetasApi.porSocio(s.id),
        ])
      }
      return null
    }).then(res => {
      if (res) {
        setResumen(res[0].data)
        setCuentasAhorro(res[1].data)
        setCuentasCorriente(res[2].data)
        setTarjetas(res[3].data)
      }
    }).finally(() => setCargando(false))
  }, [usuario])

  const handleLogout = () => { logout(); navigate('/login') }
  const initials = usuario ? `${usuario.nombre?.[0] || ''}${usuario.apellido?.[0] || ''}`.toUpperCase() : 'S'

  const TABS = [
    { key: 'inicio', label: 'Inicio', icon: 'Dashboard' },
    { key: 'cuentas', label: 'Mis Cuentas', icon: 'Bank' },
    { key: 'tarjetas', label: 'Tarjetas', icon: 'CreditCard' },
    { key: 'prestamos', label: 'Préstamos', icon: 'DollarSign' },
    { key: 'transferencias', label: 'Transferencias', icon: 'RefreshCw' },
    { key: 'aportaciones', label: 'Aportaciones', icon: 'Calendar' },
    { key: 'ahorro', label: 'Ahorro Kids', icon: 'Baby' },
    { key: 'notificaciones', label: 'Notificaciones', icon: 'Bell' },
    { key: 'perfil', label: 'Mi Perfil', icon: 'User' },
  ]

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <header style={{ background: 'var(--primary)', height: 64, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 5%', position: 'sticky', top: 0, zIndex: 100 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 34, height: 34, background: 'var(--accent)', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Icons.Bank size={18} color="white" />
          </div>
          <div>
            <div style={{ color: '#fff', fontWeight: 800, fontSize: 14 }}>WIÑAY WANKA</div>
            <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 10, fontWeight: 600 }}>Banca Digital</div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <NotificacionCampana onVerTodas={() => setTab('notificaciones')} />
          <div style={{ width: 34, height: 34, borderRadius: 8, background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, color: '#fff', fontSize: 13 }}>{initials}</div>
          <div style={{ color: '#fff', fontSize: 13, fontWeight: 600 }}>{usuario?.nombre}</div>
          <button onClick={handleLogout} style={{ padding: '6px 12px', background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: 8, color: '#fff', fontSize: 12, cursor: 'pointer', fontWeight: 600 }}>Salir</button>
        </div>
      </header>

      {/* Nav tabs */}
      <nav style={{ background: 'var(--primary-dark)', borderBottom: '1px solid rgba(255,255,255,0.08)', overflowX: 'auto' }}>
        <div style={{ display: 'flex', padding: '0 5%', minWidth: 'max-content' }}>
          {TABS.map(t => {
            const IconComponent = Icons[t.icon]
            return (
              <button key={t.key} onClick={() => setTab(t.key)} style={{
                display: 'flex', alignItems: 'center', gap: 6, padding: '12px 16px', fontSize: 13, fontWeight: 500, cursor: 'pointer',
                color: tab === t.key ? '#fff' : 'rgba(255,255,255,0.55)',
                background: 'none',
                borderWidth: 0,
                borderStyle: 'none',
                borderBottom: tab === t.key ? '2px solid var(--accent)' : '2px solid transparent',
                transition: 'all 0.15s', whiteSpace: 'nowrap'
              }}>
                <IconComponent size={16} color={tab === t.key ? '#fff' : 'rgba(255,255,255,0.55)'} />
                {t.label}
              </button>
            )
          })}
        </div>
      </nav>

      {/* Content */}
      <main style={{ flex: 1, padding: '32px 5%', maxWidth: 1200, margin: '0 auto', width: '100%' }}>
        {cargando ? (
          <div style={{ textAlign: 'center', padding: 80, color: 'var(--text-muted)' }}>Cargando tu información...</div>
        ) : (
          <>
            {tab === 'inicio' && <TabInicio usuario={usuario} socio={socio} resumen={resumen} cuentasAhorro={cuentasAhorro} cuentasCorriente={cuentasCorriente} tarjetas={tarjetas} setTab={setTab} />}
            {tab === 'cuentas' && <TabCuentas cuentasAhorro={cuentasAhorro} cuentasCorriente={cuentasCorriente} recargarDatos={recargarDatos} />}
            {tab === 'tarjetas' && <TabTarjetas tarjetas={tarjetas} />}
            {tab === 'prestamos' && <TabPrestamos resumen={resumen} socio={socio} />}
            {tab === 'transferencias' && <TabTransferencias cuentasAhorro={cuentasAhorro} cuentasCorriente={cuentasCorriente} recargarDatos={recargarDatos} />}
            {tab === 'aportaciones' && <TabAportaciones socio={socio} />}
            {tab === 'ahorro' && <TabAhorro resumen={resumen} />}
            {tab === 'notificaciones' && <TabNotificaciones />}
            {tab === 'perfil' && <TabPerfil usuario={usuario} />}
          </>
        )}
      </main>


    </div>
  )
}

// ── TAB INICIO ───────────────────────────────────────────────
function TabInicio({ usuario, socio, resumen, cuentasAhorro, cuentasCorriente, tarjetas, setTab }) {
  const saldoTotal = [...cuentasAhorro, ...cuentasCorriente].reduce((a, c) => a + Number(c.saldo || 0), 0)
  const prestamosActivos = resumen?.prestamos?.filter(p => p.estado === 'activo') || []
  const cuotasVencidas = resumen?.prestamos?.reduce((a, p) => a + Number(p.cuotas_vencidas || 0), 0) || 0

  return (
    <div>
      {/* Bienvenida */}
      <div style={{ background: 'linear-gradient(135deg, var(--primary) 0%, #1e3a5f 100%)', borderRadius: 20, padding: '36px 40px', color: '#fff', marginBottom: 32, position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', right: -40, top: -40, width: 200, height: 200, background: 'var(--accent)', borderRadius: '50%', opacity: 0.08 }} />
        <div style={{ fontSize: 13, opacity: 0.7, marginBottom: 6, textTransform: 'uppercase', letterSpacing: '2px' }}>Bienvenido de vuelta</div>
        <div style={{ fontSize: 36, fontWeight: 800, letterSpacing: '-1px', marginBottom: 4 }}>{usuario?.nombre} {usuario?.apellido}</div>
        {socio && <div style={{ fontSize: 13, opacity: 0.6 }}>Socio {socio.codigo} · Miembro desde {new Date(socio.fecha_ingreso).toLocaleDateString('es-PE', { month: 'long', year: 'numeric' })}</div>}
      </div>

      {/* KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 20, marginBottom: 32 }}>
        {[
          { label: 'Saldo Total', value: fmt(saldoTotal), icon: 'Bank', color: 'var(--accent)', sub: `${cuentasAhorro.length + cuentasCorriente.length} cuentas activas` },
          { label: 'Préstamos Activos', value: prestamosActivos.length, icon: 'DollarSign', color: 'var(--primary)', sub: fmt(resumen?.resumen?.total_prestamos_activos) },
          { label: 'Tarjetas', value: tarjetas.filter(t => t.estado_codigo === 'ACTIVO').length, icon: 'CreditCard', color: '#7c3aed', sub: 'tarjetas activas' },
          { label: 'Aportaciones', value: resumen?.aportaciones?.total_pagos || 0, icon: 'Calendar', color: '#d97706', sub: `de 12 este año` },
          ...(cuotasVencidas > 0 ? [{ label: 'Cuotas Vencidas', value: cuotasVencidas, icon: '⚠️', color: 'var(--danger)', sub: 'requieren atención' }] : []),
        ].map(k => {
          const IconComponent = Icons[k.icon] || (() => <span>{k.icon}</span>)
          return (
            <div key={k.label} style={{ background: '#fff', borderRadius: 16, padding: '20px 24px', border: '1px solid var(--border)', boxShadow: 'var(--shadow-sm)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                <IconComponent size={24} color={k.color} />
              </div>
              <div style={{ fontSize: 26, fontWeight: 800, color: k.color, letterSpacing: '-0.5px' }}>{k.value}</div>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginTop: 2 }}>{k.label}</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{k.sub}</div>
            </div>
          )
        })}
      </div>

      {/* Accesos rápidos */}
      <div style={{ background: '#fff', borderRadius: 16, padding: '24px', border: '1px solid var(--border)' }}>
        <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 16 }}>Accesos Rápidos</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12 }}>
          {[
            { label: 'Ver Cuentas', icon: 'Bank', tab: 'cuentas' },
            { label: 'Transferir', icon: 'RefreshCw', tab: 'transferencias' },
            { label: 'Mis Tarjetas', icon: 'CreditCard', tab: 'tarjetas' },
            { label: 'Préstamos', icon: 'DollarSign', tab: 'prestamos' },
            { label: 'Aportaciones', icon: 'Calendar', tab: 'aportaciones' },
            { label: 'Ahorro Kids', icon: 'Baby', tab: 'ahorro' },
          ].map(a => {
            const IconComponent = Icons[a.icon]
            return (
              <button key={a.tab} onClick={() => setTab(a.tab)} style={{
              padding: '16px 12px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--bg)',
              cursor: 'pointer', textAlign: 'center', transition: 'all 0.2s', fontFamily: 'inherit'
            }}
              onMouseEnter={e => { e.currentTarget.style.background = 'var(--primary)'; e.currentTarget.style.color = '#fff'; e.currentTarget.style.borderColor = 'var(--primary)' }}
              onMouseLeave={e => { e.currentTarget.style.background = 'var(--bg)'; e.currentTarget.style.color = 'inherit'; e.currentTarget.style.borderColor = 'var(--border)' }}>
              <div style={{ marginBottom: 6, display: 'flex', justifyContent: 'center' }}>
                <IconComponent size={24} color="currentColor" />
              </div>
              <div style={{ fontSize: 12, fontWeight: 600 }}>{a.label}</div>
            </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

// ── TAB CUENTAS ──────────────────────────────────────────────
function TabCuentas({ cuentasAhorro, cuentasCorriente }) {
  const [extracto, setExtracto] = useState([])
  const [cuentaSel, setCuentaSel] = useState(null)
  const [modal, setModal] = useState(false)
  const [cargandoExt, setCargandoExt] = useState(false)

  const verExtracto = async (cuenta, tipo) => {
    setCuentaSel({ ...cuenta, tipo })
    setCargandoExt(true)
    setModal(true)
    const api = tipo === 'AHORRO' ? cuentasAhorroApi : cuentasCorrienteApi
    const r = await api.extracto(cuenta.id, { limit: 20 }).catch(() => ({ data: [] }))
    setExtracto(r.data)
    setCargandoExt(false)
  }

  const todas = [
    ...cuentasAhorro.map(c => ({ ...c, tipo: 'AHORRO' })),
    ...cuentasCorriente.map(c => ({ ...c, tipo: 'CORRIENTE' }))
  ]

  return (
    <div>
      <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 24 }}>Mis Cuentas</h2>
      {todas.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 60, color: 'var(--text-muted)' }}>No tienes cuentas bancarias activas. Contacta a la oficina.</div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 24 }}>
          {todas.map(c => (
            <div key={c.id} style={{ background: '#fff', borderRadius: 20, border: '1px solid var(--border)', overflow: 'hidden', boxShadow: 'var(--shadow-sm)' }}>
              <div style={{ background: c.tipo === 'AHORRO' ? 'linear-gradient(135deg, #0f172a 0%, #1e3a5f 100%)' : 'linear-gradient(135deg, #1a1a2e 0%, #0f3460 100%)', padding: '24px 28px', color: '#fff' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
                  <div>
                    <div style={{ fontSize: 10, opacity: 0.6, textTransform: 'uppercase', letterSpacing: '2px' }}>WIÑAY WANKA</div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: c.tipo === 'AHORRO' ? '#60a5fa' : '#34d399', marginTop: 2 }}>{c.tipo === 'AHORRO' ? 'Cuenta de Ahorro' : 'Cuenta Corriente'}</div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', width: '40px', height: '40px' }}>
                    {c.tipo === 'AHORRO' ? <Icons.Bank size={24} color="#60a5fa" /> : <Icons.CreditCard size={24} color="#34d399" />}
                  </div>
                </div>
                <div style={{ fontFamily: 'monospace', fontSize: 16, fontWeight: 700, letterSpacing: '3px', marginBottom: 16 }}>{c.numero_cuenta}</div>
                <div>
                  <div style={{ fontSize: 10, opacity: 0.6, textTransform: 'uppercase', letterSpacing: '1px' }}>Saldo Disponible</div>
                  <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: '-0.5px' }}>{fmt(c.saldo)}</div>
                </div>
              </div>
              <div style={{ padding: '16px 20px', display: 'flex', gap: 10 }}>
                <button onClick={() => verExtracto(c, c.tipo)} style={{ flex: 1, padding: '10px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg)', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                  Ver Extracto
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modal && cuentaSel && (
        <Modal titulo={`Extracto — ${cuentaSel.numero_cuenta}`} onClose={() => setModal(false)} wide>
          <div style={{ padding: '16px 24px 0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 14px', background: 'var(--bg)', borderRadius: 10, marginBottom: 12 }}>
              <span style={{ fontSize: 13, fontWeight: 600 }}>{cuentaSel.tipo}</span>
              <span style={{ fontWeight: 800, color: 'var(--accent)' }}>{fmt(cuentaSel.saldo)}</span>
            </div>
          </div>
          <div style={{ maxHeight: 380, overflowY: 'auto' }}>
            {cargandoExt ? <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>Cargando...</div> : (
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ background: 'var(--bg)' }}>
                    {['Fecha', 'Tipo', 'Descripción', 'Monto', 'Saldo'].map(h => (
                      <th key={h} style={{ padding: '10px 16px', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', textAlign: 'left', borderBottom: '1px solid var(--border)' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {extracto.length === 0 ? (
                    <tr><td colSpan={5} style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>Sin movimientos</td></tr>
                  ) : extracto.map(m => {
                    const ing = ['DEPOSITO','INGRESO'].includes(m.tipo_movimiento)
                    return (
                      <tr key={m.id} style={{ borderBottom: '1px solid var(--border-light)' }}>
                        <td style={{ padding: '10px 16px', fontSize: 12 }}>{new Date(m.creado_en).toLocaleDateString('es-PE', { day: '2-digit', month: 'short' })}</td>
                        <td style={{ padding: '10px 16px' }}><span style={{ padding: '2px 8px', borderRadius: 4, fontSize: 11, fontWeight: 600, background: ing ? '#ecfdf5' : '#fef2f2', color: ing ? '#059669' : '#dc2626' }}>{m.tipo_movimiento_nombre}</span></td>
                        <td style={{ padding: '10px 16px', fontSize: 12, color: 'var(--text-secondary)', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.descripcion}</td>
                        <td style={{ padding: '10px 16px', fontWeight: 700, color: ing ? 'var(--accent)' : 'var(--danger)', fontSize: 13 }}>{ing ? '+' : '-'}{fmt(m.monto)}</td>
                        <td style={{ padding: '10px 16px', fontWeight: 600, fontSize: 13 }}>{fmt(m.saldo_posterior)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>
          <div style={{ padding: '14px 24px', borderTop: '1px solid var(--border)', textAlign: 'right' }}>
            <button className="btn btn-ghost" onClick={() => setModal(false)}>Cerrar</button>
          </div>
        </Modal>
      )}
    </div>
  )
}

// ── TAB TARJETAS ─────────────────────────────────────────────
function TabTarjetas({ tarjetas }) {
  return (
    <div>
      <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 24 }}>Mis Tarjetas</h2>
      {tarjetas.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 60, color: 'var(--text-muted)' }}>No tienes tarjetas emitidas. Solicítala en la oficina.</div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 24 }}>
          {tarjetas.map(t => (
            <div key={t.id} style={{ background: '#fff', borderRadius: 20, border: '1px solid var(--border)', overflow: 'hidden' }}>
              <div style={{
                background: t.tipo_tarjeta === 'DEBITO'
                  ? 'linear-gradient(135deg, #0f172a 0%, #1e3a5f 100%)'
                  : 'linear-gradient(135deg, #1a1a2e 0%, #0f3460 100%)',
                padding: '24px 28px', color: '#fff', minHeight: 160,
                display: 'flex', flexDirection: 'column', justifyContent: 'space-between'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <div style={{ fontSize: 10, opacity: 0.6, textTransform: 'uppercase', letterSpacing: '2px' }}>WIÑAY WANKA</div>
                  <span style={{ fontSize: 12, fontWeight: 800, color: t.tipo_tarjeta === 'DEBITO' ? '#60a5fa' : '#f59e0b' }}>{t.tipo_tarjeta}</span>
                </div>
                <div style={{ fontFamily: 'monospace', fontSize: 17, fontWeight: 700, letterSpacing: '3px' }}>{t.numero_enmascarado}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ fontSize: 9, opacity: 0.5, textTransform: 'uppercase' }}>Titular</div>
                    <div style={{ fontSize: 12, fontWeight: 700 }}>{t.titular}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 9, opacity: 0.5, textTransform: 'uppercase' }}>Vence</div>
                    <div style={{ fontSize: 12, fontWeight: 700 }}>{new Date(t.fecha_vencimiento).toLocaleDateString('es-PE', { month: '2-digit', year: '2-digit' })}</div>
                  </div>
                </div>
              </div>
              <div style={{ padding: '16px 20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ padding: '3px 10px', borderRadius: 6, fontSize: 12, fontWeight: 600, background: t.estado_codigo === 'ACTIVO' ? '#ecfdf5' : '#fef2f2', color: t.estado_codigo === 'ACTIVO' ? '#059669' : '#dc2626', border: `1px solid ${t.estado_codigo === 'ACTIVO' ? '#d1fae5' : '#fee2e2'}` }}>
                    {t.estado_codigo === 'ACTIVO' ? '● Activa' : '● Bloqueada'}
                  </span>
                  {t.tipo_tarjeta === 'CREDITO' && (
                    <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>Límite: {fmt(t.limite_credito)}</span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ── TAB PRÉSTAMOS ────────────────────────────────────────────
function TabPrestamos({ resumen, socio }) {
  const [modal, setModal] = useState(false)
  const [form, setForm] = useState({ monto_solicitado: '', num_cuotas: '12', proposito: '', observaciones_socio: '' })
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [exito, setExito] = useState(false)
  const prestamos = resumen?.prestamos || []

  const solicitar = async () => {
    setError(''); setGuardando(true)
    const m = parseFloat(form.monto_solicitado)
    if (!m || m <= 0) { setError('Ingrese un monto válido'); setGuardando(false); return }
    try {
      await solicitudesApi.crear({ monto_solicitado: m, num_cuotas: parseInt(form.num_cuotas, 10), proposito: form.proposito, observaciones_socio: form.observaciones_socio })
      setModal(false); setExito(true)
      setTimeout(() => setExito(false), 5000)
    } catch (err) {
      setError(err.response?.data?.error || 'Error al enviar solicitud')
    } finally { setGuardando(false) }
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <h2 style={{ fontSize: 22, fontWeight: 700 }}>Mis Préstamos</h2>
        <button className="btn btn-primary" onClick={() => { setForm({ monto_solicitado: '', num_cuotas: '12', proposito: '', observaciones_socio: '' }); setError(''); setModal(true) }}>
          + Solicitar Préstamo
        </button>
      </div>
      {exito && <div style={{ padding: '14px 20px', background: '#ecfdf5', border: '1px solid #d1fae5', borderRadius: 12, marginBottom: 20, color: '#059669', fontWeight: 600 }}>✅ Solicitud enviada. El equipo la revisará pronto.</div>}
      {prestamos.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 60, color: 'var(--text-muted)' }}>No tienes préstamos activos.</div>
      ) : prestamos.map(p => (
        <div key={p.id} style={{ background: '#fff', borderRadius: 16, border: '1px solid var(--border)', padding: '24px 28px', marginBottom: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
            <div>
              <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--primary)' }}>{fmt(p.monto)}</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>Desembolsado: {new Date(p.fecha_desembolso).toLocaleDateString('es-PE', { day: '2-digit', month: 'long', year: 'numeric' })}</div>
            </div>
            <span style={{ padding: '4px 12px', borderRadius: 8, fontSize: 12, fontWeight: 700, background: p.estado === 'activo' ? '#ecfdf5' : '#fef2f2', color: p.estado === 'activo' ? '#059669' : '#dc2626', border: `1px solid ${p.estado === 'activo' ? '#d1fae5' : '#fee2e2'}` }}>
              {p.estado?.toUpperCase()}
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }}>
            {[
              { label: 'Cuota Mensual', value: fmt(p.monto_cuota), color: 'var(--accent)' },
              { label: 'Cuotas Pagadas', value: `${p.cuotas_pagadas}/${p.num_cuotas}`, color: 'var(--primary)' },
              { label: 'Tasa Mensual', value: `${(parseFloat(p.tasa_interes) * 100).toFixed(1)}%`, color: 'var(--secondary)' },
              { label: 'Cuotas Vencidas', value: p.cuotas_vencidas || 0, color: p.cuotas_vencidas > 0 ? 'var(--danger)' : 'var(--text-muted)' },
            ].map(item => (
              <div key={item.label} style={{ padding: '14px', background: 'var(--bg)', borderRadius: 12, textAlign: 'center' }}>
                <div style={{ fontSize: 20, fontWeight: 800, color: item.color }}>{item.value}</div>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', marginTop: 2 }}>{item.label}</div>
              </div>
            ))}
          </div>
          <div style={{ height: 8, background: 'var(--border)', borderRadius: 10, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${(p.cuotas_pagadas / p.num_cuotas) * 100}%`, background: 'var(--accent)', borderRadius: 10, transition: 'width 0.5s' }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>
            <span>Progreso: {Math.round((p.cuotas_pagadas / p.num_cuotas) * 100)}%</span>
            <span>{p.num_cuotas - p.cuotas_pagadas} cuotas restantes</span>
          </div>
        </div>
      ))}

      {modal && (
        <Modal titulo="Solicitar Préstamo" onClose={() => setModal(false)}>
          <div style={{ padding: '24px 26px', display: 'flex', flexDirection: 'column', gap: 16 }}>
            {error && <div style={{ padding: 12, background: '#fef2f2', border: '1px solid #fee2e2', borderRadius: 8, color: '#dc2626', fontSize: 13 }}>{error}</div>}
            <div><label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Monto Solicitado (S/)</label>
              <input type="number" className="form-control" style={{ width: '100%', fontSize: 18, fontWeight: 700 }} value={form.monto_solicitado} onChange={e => setForm(f => ({ ...f, monto_solicitado: e.target.value }))} min="100" step="100" /></div>
            <div><label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Número de Cuotas</label>
              <select className="form-control" style={{ width: '100%' }} value={form.num_cuotas} onChange={e => setForm(f => ({ ...f, num_cuotas: e.target.value }))}>
                {[3,6,12,18,24,36,48,60].map(n => <option key={n} value={n}>{n} meses</option>)}
              </select></div>
            <div><label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Propósito del Préstamo</label>
              <input className="form-control" style={{ width: '100%' }} value={form.proposito} onChange={e => setForm(f => ({ ...f, proposito: e.target.value }))} placeholder="Ej. Negocio, educación, salud..." /></div>
            <div><label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Observaciones adicionales</label>
              <textarea className="form-control" style={{ width: '100%', resize: 'none' }} rows={3} value={form.observaciones_socio} onChange={e => setForm(f => ({ ...f, observaciones_socio: e.target.value }))} placeholder="Información adicional para el evaluador..." /></div>
          </div>
          <div style={{ padding: '14px 26px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button className="btn btn-ghost" onClick={() => setModal(false)}>Cancelar</button>
            <button className="btn btn-primary" onClick={solicitar} disabled={guardando || !form.monto_solicitado}>{guardando ? 'Enviando...' : 'Enviar Solicitud'}</button>
          </div>
        </Modal>
      )}
    </div>
  )
}

// ── TAB TRANSFERENCIAS ───────────────────────────────────────
function TabTransferencias({ cuentasAhorro, cuentasCorriente, recargarDatos }) {
  const [form, setForm] = useState({ cuenta_origen_id: '', tipo_origen: '', num_destino: '', cuenta_destino_id: '', tipo_destino: '', titular_destino: '', monto: '', descripcion: '' })
  const [buscando, setBuscando] = useState(false)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [resultado, setResultado] = useState(null)
  const todasCuentas = [...cuentasAhorro.map(c => ({ ...c, tipo: 'AHORRO' })), ...cuentasCorriente.map(c => ({ ...c, tipo: 'CORRIENTE' }))]

  const buscarDestino = async () => {
    if (!form.num_destino?.trim()) return
    setBuscando(true); setError('')
    try {
      const r = await transferenciasApi.buscarCuenta(form.num_destino)
      setForm(f => ({ ...f, cuenta_destino_id: r.data.id, tipo_destino: r.data.tipo, titular_destino: r.data.titular }))
    } catch { setError('Cuenta destino no encontrada'); setForm(f => ({ ...f, cuenta_destino_id: '', tipo_destino: '', titular_destino: '' })) }
    finally { setBuscando(false) }
  }

  const transferir = async () => {
    setError(''); setGuardando(true)
    if (!form.cuenta_origen_id) { setError('Seleccione la cuenta origen'); setGuardando(false); return }
    if (!form.cuenta_destino_id) { setError('Verifique la cuenta destino'); setGuardando(false); return }
    const m = parseFloat(form.monto)
    if (!m || m <= 0) { setError('Ingrese un monto válido'); setGuardando(false); return }
    if (!form.descripcion.trim()) { setError('La descripción es obligatoria'); setGuardando(false); return }
    try {
      const r = await transferenciasApi.transferir({ cuenta_origen_id: form.cuenta_origen_id, tipo_origen: form.tipo_origen, cuenta_destino_id: form.cuenta_destino_id, tipo_destino: form.tipo_destino, monto: m, descripcion: form.descripcion })
      setResultado(r.data)
      setForm({ cuenta_origen_id: '', tipo_origen: '', num_destino: '', cuenta_destino_id: '', tipo_destino: '', titular_destino: '', monto: '', descripcion: '' })
      recargarDatos?.()
    } catch (err) { setError(err.response?.data?.error || 'Error al transferir') }
    finally { setGuardando(false) }
  }

  return (
    <div>
      <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 24 }}>Transferencias</h2>
      {resultado && (
        <div style={{ padding: '16px 20px', background: '#ecfdf5', border: '1px solid #d1fae5', borderRadius: 12, marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div><div style={{ fontWeight: 700, color: '#059669' }}>✅ Transferencia exitosa — Ref: {resultado.referencia}</div><div style={{ fontSize: 13, color: '#059669' }}>Monto: {fmt(resultado.monto)} · Nuevo saldo: {fmt(resultado.saldo_origen)}</div></div>
          <button onClick={() => setResultado(null)} style={{ background: 'none', border: 'none', color: '#059669', cursor: 'pointer', fontSize: 18 }}>×</button>
        </div>
      )}
      <div style={{ background: '#fff', borderRadius: 16, border: '1px solid var(--border)', padding: '28px', maxWidth: 560 }}>
        {error && <div style={{ padding: 12, background: '#fef2f2', border: '1px solid #fee2e2', borderRadius: 8, color: '#dc2626', fontSize: 13, marginBottom: 16 }}>{error}</div>}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div>
            <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Cuenta Origen</label>
            <select className="form-control" style={{ width: '100%' }} value={form.cuenta_origen_id}
              onChange={e => { const opt = e.target.options[e.target.selectedIndex]; setForm(f => ({ ...f, cuenta_origen_id: e.target.value, tipo_origen: opt.dataset.tipo || '' })) }}>
              <option value="">Seleccionar mi cuenta...</option>
              {todasCuentas.map(c => <option key={c.id} value={c.id} data-tipo={c.tipo}>{c.tipo === 'AHORRO' ? 'Ahorro' : 'Corriente'} — {c.numero_cuenta} ({fmt(c.saldo)})</option>)}
            </select>
          </div>
          <div>
            <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Cuenta Destino (número)</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input className="form-control" style={{ flex: 1, fontFamily: 'monospace' }} placeholder="AH000000000 o CC000000000"
                value={form.num_destino} onChange={e => setForm(f => ({ ...f, num_destino: e.target.value, cuenta_destino_id: '', tipo_destino: '', titular_destino: '' }))} />
              <button className="btn btn-ghost" onClick={buscarDestino} disabled={buscando} style={{ whiteSpace: 'nowrap' }}>Verificar</button>
            </div>
            {form.titular_destino && <div style={{ marginTop: 6, padding: '8px 12px', background: '#ecfdf5', borderRadius: 8, fontSize: 13, color: '#059669', fontWeight: 600 }}>✓ {form.titular_destino} — {form.tipo_destino}</div>}
          </div>
          <div>
            <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Monto (S/)</label>
            <input type="number" className="form-control" style={{ width: '100%', fontSize: 18, fontWeight: 700 }} value={form.monto} onChange={e => setForm(f => ({ ...f, monto: e.target.value }))} min="0.01" step="0.01" />
          </div>
          <div>
            <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Descripción / Motivo</label>
            <input className="form-control" style={{ width: '100%' }} value={form.descripcion} onChange={e => setForm(f => ({ ...f, descripcion: e.target.value }))} placeholder="Ej. Pago de deuda..." />
          </div>
          <button className="btn btn-primary" onClick={transferir} disabled={guardando || !form.cuenta_origen_id || !form.cuenta_destino_id || !form.monto}
            style={{ padding: '14px', justifyContent: 'center', fontSize: 15 }}>
            {guardando ? 'Procesando...' : (
              <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Icons.RefreshCw size={16} />
                Confirmar Transferencia
              </span>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── TAB APORTACIONES ─────────────────────────────────────────
function TabAportaciones({ socio }) {
  const [aportaciones, setAportaciones] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)
  const anio = new Date().getFullYear()

  useEffect(() => {
    if (!socio) { setCargando(false); return }
    setError(null)
    aportacionesApi.listar({ socio_id: socio.id, anio })
      .then(r => setAportaciones(r.data))
      .catch(e => setError(e.response?.data?.error || 'Error al cargar aportaciones'))
      .finally(() => setCargando(false))
  }, [socio])

  const porMes = {}
  aportaciones.forEach(a => { porMes[a.mes] = a })
  const total = aportaciones.reduce((a, x) => a + Number(x.monto), 0)

  return (
    <div>
      <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 24 }}>Mis Aportaciones {anio}</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginBottom: 28 }}>
        {[
          { label: 'Total Aportado', value: fmt(total), color: 'var(--accent)' },
          { label: 'Meses Pagados', value: `${aportaciones.length}/12`, color: 'var(--primary)' },
          { label: 'Estado', value: aportaciones.length >= 10 ? 'SOCIO HÁBIL' : 'EN PROCESO', color: aportaciones.length >= 10 ? 'var(--accent)' : 'var(--warning)' },
        ].map(k => (
          <div key={k.label} style={{ background: '#fff', borderRadius: 14, padding: '20px', border: '1px solid var(--border)', textAlign: 'center' }}>
            <div style={{ fontSize: 22, fontWeight: 800, color: k.color }}>{k.value}</div>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginTop: 4 }}>{k.label}</div>
          </div>
        ))}
      </div>
      {error ? <div style={{ textAlign: 'center', padding: 40, color: 'var(--danger)' }}>{error}</div> : cargando ? <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>Cargando...</div> : (
        <div style={{ background: '#fff', borderRadius: 16, border: '1px solid var(--border)', padding: '24px' }}>
          <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 16 }}>Matriz de Cumplimiento {anio}</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
            {[1,2,3,4,5,6,7,8,9,10,11,12].map(m => {
              const a = porMes[m]
              const esPasado = m <= new Date().getMonth() + 1
              return (
                <div key={m} style={{ padding: '16px', borderRadius: 14, border: '1px solid var(--border-light)', background: a ? '#f0fdf4' : '#fff', textAlign: 'center' }}>
                  <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-muted)', marginBottom: 10 }}>{MESES[m].toUpperCase()}</div>
                  {a ? (
                    <>
                      <div style={{ width: 36, height: 36, background: 'var(--accent)', color: '#fff', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 8px', fontSize: 16 }}>✓</div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--primary)' }}>{fmt(a.monto)}</div>
                    </>
                  ) : (
                    <>
                      <div style={{ width: 36, height: 36, border: '2px dashed var(--border)', borderRadius: '50%', margin: '0 auto 8px' }} />
                      <div style={{ fontSize: 11, fontWeight: 700, color: esPasado ? 'var(--danger)' : 'var(--text-muted)' }}>{esPasado ? 'PENDIENTE' : 'PRÓXIMO'}</div>
                    </>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

// ── TAB AHORRO KIDS ──────────────────────────────────────────
function TabAhorro({ resumen }) {
  const ahorros = resumen?.ahorro_kids || []
  return (
    <div>
      <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 24 }}>Ahorro Kids</h2>
      {ahorros.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 60, color: 'var(--text-muted)' }}>No tienes cuentas de ahorro infantil. Solicítala en la oficina.</div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 24 }}>
          {ahorros.map(a => (
            <div key={a.id} style={{ background: '#fff', borderRadius: 20, border: '1px solid var(--border)', overflow: 'hidden' }}>
              <div style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e3a5f 100%)', padding: '24px', color: '#fff' }}>
                <div style={{ fontSize: 10, opacity: 0.6, textTransform: 'uppercase', letterSpacing: '2px', marginBottom: 12 }}>Ahorro Kids</div>
                <div style={{ fontSize: 22, fontWeight: 800 }}>{a.nombre_menor}</div>
                <div style={{ marginTop: 16 }}>
                  <div style={{ fontSize: 10, opacity: 0.6, textTransform: 'uppercase' }}>Saldo</div>
                  <div style={{ fontSize: 28, fontWeight: 800 }}>{fmt(a.saldo)}</div>
                </div>
              </div>
              <div style={{ padding: '16px 20px', fontSize: 13, color: 'var(--text-secondary)' }}>
                {a.fecha_nacimiento && <div>Nacimiento: {new Date(a.fecha_nacimiento).toLocaleDateString('es-PE')}</div>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ── TAB NOTIFICACIONES ────────────────────────────────────
const ICONOS_TIPO_N = { EXITO: '✅', ALERTA: '🚨', ADVERTENCIA: '⚠️', INFO: 'ℹ️' }

function TabNotificaciones() {
  const { notificaciones, noLeidas, marcarLeida, marcarTodas } = useNotificaciones()

  const [filtro, setFiltro] = useState('todas')
  const filtradas = filtro === 'noLeidas' ? notificaciones.filter(n => !n.leida) : filtro === 'leidas' ? notificaciones.filter(n => n.leida) : notificaciones

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <h2 style={{ fontSize: 22, fontWeight: 700 }}>Notificaciones</h2>
        {noLeidas > 0 && (
          <button className="btn btn-ghost" onClick={marcarTodas} style={{ fontSize: 13 }}>
            Marcar todas como leídas
          </button>
        )}
      </div>

      {/* Filtros */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 24 }}>
        {[
          { key: 'todas', label: 'Todas' },
          { key: 'noLeidas', label: `Sin leer${noLeidas ? ` (${noLeidas})` : ''}` },
          { key: 'leidas', label: 'Leídas' },
        ].map(f => (
          <button key={f.key} onClick={() => setFiltro(f.key)} style={{
            padding: '8px 18px', borderRadius: 20, fontSize: 13, fontWeight: 600, cursor: 'pointer',
            border: filtro === f.key ? '2px solid var(--accent)' : '1px solid var(--border)',
            background: filtro === f.key ? '#ecfdf5' : '#fff',
            color: filtro === f.key ? 'var(--accent)' : 'var(--text-secondary)',
            transition: 'all 0.15s',
          }}>{f.label}</button>
        ))}
      </div>

      {filtradas.length === 0 ? (
        <div style={{ background: '#fff', borderRadius: 16, border: '1px solid var(--border)', padding: '60px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>
          {filtro === 'todas' ? 'No tienes notificaciones aún' : filtro === 'noLeidas' ? 'No hay notificaciones sin leer' : 'No hay notificaciones leídas'}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {filtradas.map(n => (
            <div key={n.id} style={{
              background: n.leida ? '#fff' : '#f0fdf4',
              borderRadius: 14, border: `1px solid ${n.leida ? 'var(--border)' : '#bbf7d0'}`,
              padding: '16px 20px', display: 'flex', gap: 14, alignItems: 'flex-start',
              transition: 'all 0.15s',
            }}>
              <span style={{ fontSize: 22, flexShrink: 0, marginTop: 2 }}>{ICONOS_TIPO_N[n.tipo] || 'ℹ️'}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                  <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--text-primary)' }}>{n.titulo}</div>
                  {!n.leida && <span style={{ padding: '2px 8px', borderRadius: 6, fontSize: 10, fontWeight: 700, background: 'var(--accent)', color: '#fff', whiteSpace: 'nowrap' }}>NUEVA</span>}
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4, lineHeight: 1.5 }}>{n.mensaje}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {new Date(n.creado_en).toLocaleDateString('es-PE', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </span>
                  {!n.leida && (
                    <button onClick={() => marcarLeida(n.id)}
                      style={{ fontSize: 12, color: 'var(--accent)', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer' }}>
                      Marcar leída
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ── TAB PERFIL ───────────────────────────────────────────────
function TabPerfil({ usuario }) {
  const [form, setForm] = useState({ nombre: usuario?.nombre || '', apellido: usuario?.apellido || '', telefono: usuario?.telefono || '' })
  const [pwForm, setPwForm] = useState({ password_actual: '', password_nuevo: '', confirmar: '' })
  const [error, setError] = useState('')
  const [errorPw, setErrorPw] = useState('')
  const [exito, setExito] = useState('')
  const [guardando, setGuardando] = useState(false)

  const guardarPerfil = async () => {
    setError(''); setGuardando(true)
    try {
      await authApi.actualizarPerfil(form)
      setExito('Perfil actualizado correctamente')
      setTimeout(() => setExito(''), 4000)
    } catch (err) { setError(err.response?.data?.error || 'Error al actualizar') }
    finally { setGuardando(false) }
  }

  const cambiarPassword = async () => {
    setErrorPw('')
    if (pwForm.password_nuevo !== pwForm.confirmar) { setErrorPw('Las contraseñas no coinciden'); return }
    if (pwForm.password_nuevo.length < 8) { setErrorPw('Mínimo 8 caracteres'); return }
    setGuardando(true)
    try {
      await authApi.cambiarPassword({ password_actual: pwForm.password_actual, password_nuevo: pwForm.password_nuevo })
      setPwForm({ password_actual: '', password_nuevo: '', confirmar: '' })
      setExito('Contraseña actualizada correctamente')
      setTimeout(() => setExito(''), 4000)
    } catch (err) { setErrorPw(err.response?.data?.error || 'Error al cambiar contraseña') }
    finally { setGuardando(false) }
  }

  return (
    <div style={{ maxWidth: 600 }}>
      <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 24 }}>Mi Perfil</h2>
      {exito && <div style={{ padding: '12px 16px', background: '#ecfdf5', border: '1px solid #d1fae5', borderRadius: 10, color: '#059669', fontWeight: 600, marginBottom: 20 }}>✅ {exito}</div>}

      <div style={{ background: '#fff', borderRadius: 16, border: '1px solid var(--border)', padding: '28px', marginBottom: 24 }}>
        <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 20 }}>Datos Personales</div>
        {error && <div style={{ padding: 12, background: '#fef2f2', border: '1px solid #fee2e2', borderRadius: 8, color: '#dc2626', fontSize: 13, marginBottom: 16 }}>{error}</div>}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
          <div><label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Nombres</label>
            <input className="form-control" style={{ width: '100%' }} value={form.nombre} onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))} /></div>
          <div><label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Apellidos</label>
            <input className="form-control" style={{ width: '100%' }} value={form.apellido} onChange={e => setForm(f => ({ ...f, apellido: e.target.value }))} /></div>
        </div>
        <div style={{ marginBottom: 16 }}><label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Correo Electrónico</label>
          <input className="form-control" style={{ width: '100%', background: 'var(--bg)', cursor: 'not-allowed' }} value={usuario?.correo || ''} readOnly /></div>
        <div style={{ marginBottom: 20 }}><label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Teléfono</label>
          <input className="form-control" style={{ width: '100%' }} value={form.telefono} onChange={e => setForm(f => ({ ...f, telefono: e.target.value }))} placeholder="999 999 999" /></div>
        <button className="btn btn-primary" onClick={guardarPerfil} disabled={guardando}>{guardando ? 'Guardando...' : 'Guardar Cambios'}</button>
      </div>

      <div style={{ background: '#fff', borderRadius: 16, border: '1px solid var(--border)', padding: '28px' }}>
        <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 20 }}>Cambiar Contraseña</div>
        {errorPw && <div style={{ padding: 12, background: '#fef2f2', border: '1px solid #fee2e2', borderRadius: 8, color: '#dc2626', fontSize: 13, marginBottom: 16 }}>{errorPw}</div>}
        {[{ key: 'password_actual', label: 'Contraseña Actual' }, { key: 'password_nuevo', label: 'Nueva Contraseña' }, { key: 'confirmar', label: 'Confirmar Nueva Contraseña' }].map(f => (
          <div key={f.key} style={{ marginBottom: 16 }}>
            <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>{f.label}</label>
            <input type="password" className="form-control" style={{ width: '100%' }} value={pwForm[f.key]} onChange={e => setPwForm(p => ({ ...p, [f.key]: e.target.value }))} placeholder="••••••••" />
          </div>
        ))}
        <button className="btn btn-primary" onClick={cambiarPassword} disabled={guardando || !pwForm.password_actual || !pwForm.password_nuevo}>{guardando ? 'Procesando...' : 'Actualizar Contraseña'}</button>
      </div>
    </div>
  )
}
