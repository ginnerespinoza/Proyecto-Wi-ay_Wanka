import { useState, useEffect } from 'react'
import AdminLayout from '../../components/AdminLayout'
import { solicitudesApi } from '../../services/api'

const fmt = (n) => `S/ ${Number(n || 0).toLocaleString('es-PE', { minimumFractionDigits: 2 })}`

const EstadoBadge = ({ estado }) => {
  const e = String(estado || '').toUpperCase()
  const cfg = {
    PENDIENTE:    { bg: '#fffbeb', color: '#d97706', border: '#fde68a', label: 'Pendiente' },
    APROBADA:     { bg: '#ecfdf5', color: '#059669', border: '#d1fae5', label: 'Aprobada' },
    RECHAZADA:    { bg: '#fef2f2', color: '#dc2626', border: '#fee2e2', label: 'Rechazada' },
    DESEMBOLSADA: { bg: '#eff6ff', color: '#2563eb', border: '#dbeafe', label: 'Desembolsada' },
  }[e] || { bg: '#f1f5f9', color: '#64748b', border: '#e2e8f0', label: estado }
  return <span style={{ padding: '3px 10px', borderRadius: 6, fontSize: 12, fontWeight: 600, background: cfg.bg, color: cfg.color, border: `1px solid ${cfg.border}` }}>{cfg.label}</span>
}

const Modal = ({ titulo, onClose, children }) => (
  <div onClick={e => e.target === e.currentTarget && onClose()}
    style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 20 }}>
    <div style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: 560, maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 25px 50px rgba(0,0,0,0.25)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '24px 28px', borderBottom: '1px solid var(--border)' }}>
        <span style={{ fontSize: 16, fontWeight: 700 }}>{titulo}</span>
        <button onClick={onClose} style={{ fontSize: 22, color: 'var(--text-muted)', lineHeight: 1 }}>×</button>
      </div>
      {children}
    </div>
  </div>
)

export default function Solicitudes() {
  const [solicitudes, setSolicitudes] = useState([])
  const [filtro, setFiltro] = useState('PENDIENTE')
  const [cargando, setCargando] = useState(true)
  const [modal, setModal] = useState(null)
  const [seleccionada, setSeleccionada] = useState(null)
  const [revForm, setRevForm] = useState({ accion: 'aprobar', observaciones_admin: '', tasa_interes: '2', num_cuotas: '' })
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  const cargar = () => {
    setCargando(true)
    solicitudesApi.listar().then(r => setSolicitudes(r.data)).finally(() => setCargando(false))
  }
  useEffect(() => { cargar() }, [])

  const abrirRevisar = (s) => {
    setSeleccionada(s)
    setRevForm({ accion: 'aprobar', observaciones_admin: '', tasa_interes: String((parseFloat(s.tasa_interes) * 100).toFixed(1)), num_cuotas: String(s.num_cuotas) })
    setError('')
    setModal('revisar')
  }

  const revisar = async () => {
    setError(''); setGuardando(true)
    try {
      await solicitudesApi.revisar(seleccionada.id, {
        accion: revForm.accion,
        observaciones_admin: revForm.observaciones_admin,
        tasa_interes: revForm.accion === 'aprobar' ? parseFloat(revForm.tasa_interes) / 100 : undefined,
        num_cuotas: revForm.accion === 'aprobar' ? parseInt(revForm.num_cuotas, 10) : undefined,
      })
      setModal(null)
      cargar()
    } catch (err) {
      setError(err.response?.data?.error || 'Error al procesar')
    } finally { setGuardando(false) }
  }

  const filtradas = solicitudes.filter(s => filtro === 'TODAS' || s.estado === filtro)
  const pendientes = solicitudes.filter(s => s.estado === 'PENDIENTE').length

  return (
    <AdminLayout titulo="Solicitudes de Préstamo" subtitulo="Revisión y aprobación de créditos">
      {/* KPI rápido */}
      {pendientes > 0 && (
        <div style={{ padding: '14px 20px', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 12, marginBottom: 24, display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 20 }}>⚠️</span>
          <span style={{ fontWeight: 600, color: '#92400e' }}>{pendientes} solicitud{pendientes > 1 ? 'es' : ''} pendiente{pendientes > 1 ? 's' : ''} de revisión</span>
        </div>
      )}

      {/* Filtros */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 24 }}>
        {['PENDIENTE', 'APROBADA', 'RECHAZADA', 'DESEMBOLSADA', 'TODAS'].map(f => (
          <button key={f} onClick={() => setFiltro(f)}
            style={{
              padding: '8px 16px', borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: 'pointer',
              background: filtro === f ? 'var(--primary)' : '#fff',
              color: filtro === f ? '#fff' : 'var(--text-secondary)',
              border: `1px solid ${filtro === f ? 'var(--primary)' : 'var(--border)'}`
            }}>{f === 'TODAS' ? 'Todas' : f.charAt(0) + f.slice(1).toLowerCase()}</button>
        ))}
      </div>

      <div className="card">
        {cargando ? (
          <div style={{ padding: 60, textAlign: 'center', color: 'var(--text-muted)' }}>Cargando...</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Socio</th>
                  <th>Monto Solicitado</th>
                  <th>Cuotas</th>
                  <th>Tasa</th>
                  <th>Propósito</th>
                  <th>Fecha</th>
                  <th>Estado</th>
                  <th style={{ textAlign: 'right' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtradas.length === 0 ? (
                  <tr><td colSpan={8} style={{ textAlign: 'center', padding: 50, color: 'var(--text-muted)' }}>No hay solicitudes en este estado</td></tr>
                ) : filtradas.map(s => (
                  <tr key={s.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{s.nombres} {s.apellidos}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{s.codigo_socio}</div>
                    </td>
                    <td style={{ fontWeight: 700, color: 'var(--primary)', fontSize: 15 }}>{fmt(s.monto_solicitado)}</td>
                    <td>{s.num_cuotas} meses</td>
                    <td>{(parseFloat(s.tasa_interes) * 100).toFixed(1)}%</td>
                    <td style={{ fontSize: 12, color: 'var(--text-secondary)', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.proposito || '—'}</td>
                    <td style={{ fontSize: 12 }}>{new Date(s.creado_en).toLocaleDateString('es-PE')}</td>
                    <td><EstadoBadge estado={s.estado} /></td>
                    <td style={{ textAlign: 'right' }}>
                      {s.estado === 'PENDIENTE' ? (
                        <button className="btn btn-primary btn-sm" style={{ fontSize: 12, padding: '5px 12px' }} onClick={() => abrirRevisar(s)}>
                          Revisar
                        </button>
                      ) : (
                        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {s.revisado_por_nombre ? `Por: ${s.revisado_por_nombre}` : '—'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Revisar */}
      {modal === 'revisar' && seleccionada && (
        <Modal titulo="Revisar Solicitud de Préstamo" onClose={() => setModal(null)}>
          <div style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 18 }}>
            {error && <div style={{ padding: 12, background: '#fef2f2', border: '1px solid #fee2e2', borderRadius: 8, color: '#dc2626', fontSize: 13 }}>{error}</div>}

            {/* Resumen solicitud */}
            <div style={{ padding: 16, background: 'var(--bg)', borderRadius: 10 }}>
              <div style={{ fontWeight: 700, marginBottom: 8 }}>{seleccionada.nombres} {seleccionada.apellidos}</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 13 }}>
                <div><span style={{ color: 'var(--text-muted)' }}>Monto: </span><strong>{fmt(seleccionada.monto_solicitado)}</strong></div>
                <div><span style={{ color: 'var(--text-muted)' }}>Cuotas: </span><strong>{seleccionada.num_cuotas}</strong></div>
                <div><span style={{ color: 'var(--text-muted)' }}>Tasa: </span><strong>{(parseFloat(seleccionada.tasa_interes) * 100).toFixed(1)}%</strong></div>
                <div><span style={{ color: 'var(--text-muted)' }}>Propósito: </span><strong>{seleccionada.proposito || '—'}</strong></div>
              </div>
              {seleccionada.observaciones_socio && (
                <div style={{ marginTop: 8, fontSize: 12, color: 'var(--text-secondary)', fontStyle: 'italic' }}>"{seleccionada.observaciones_socio}"</div>
              )}
            </div>

            {/* Decisión */}
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 8 }}>Decisión</label>
              <div style={{ display: 'flex', gap: 10 }}>
                {[{ v: 'aprobar', label: '✅ Aprobar y Desembolsar', color: 'var(--accent)' }, { v: 'rechazar', label: '❌ Rechazar', color: 'var(--danger)' }].map(o => (
                  <button key={o.v} onClick={() => setRevForm(f => ({ ...f, accion: o.v }))}
                    style={{
                      flex: 1, padding: '10px', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer',
                      background: revForm.accion === o.v ? o.color : '#fff',
                      color: revForm.accion === o.v ? '#fff' : 'var(--text-secondary)',
                      border: `1px solid ${revForm.accion === o.v ? o.color : 'var(--border)'}`
                    }}>{o.label}</button>
                ))}
              </div>
            </div>

            {revForm.accion === 'aprobar' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div>
                  <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Tasa Mensual (%)</label>
                  <input type="number" className="form-control" style={{ width: '100%' }} value={revForm.tasa_interes}
                    onChange={e => setRevForm(f => ({ ...f, tasa_interes: e.target.value }))} min="0" step="0.1" />
                </div>
                <div>
                  <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>N° Cuotas</label>
                  <input type="number" className="form-control" style={{ width: '100%' }} value={revForm.num_cuotas}
                    onChange={e => setRevForm(f => ({ ...f, num_cuotas: e.target.value }))} min="1" max="120" />
                </div>
              </div>
            )}

            <div>
              <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>
                Observaciones {revForm.accion === 'rechazar' ? '(motivo del rechazo)' : '(opcional)'}
              </label>
              <textarea className="form-control" style={{ width: '100%', resize: 'none' }} rows={3}
                value={revForm.observaciones_admin} onChange={e => setRevForm(f => ({ ...f, observaciones_admin: e.target.value }))}
                placeholder={revForm.accion === 'rechazar' ? 'Indique el motivo del rechazo...' : 'Observaciones adicionales...'} />
            </div>
          </div>
          <div style={{ padding: '16px 28px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button className="btn btn-ghost" onClick={() => setModal(null)}>Cancelar</button>
            <button className="btn btn-primary" onClick={revisar} disabled={guardando}
              style={{ background: revForm.accion === 'aprobar' ? 'var(--accent)' : 'var(--danger)' }}>
              {guardando ? 'Procesando...' : revForm.accion === 'aprobar' ? 'Aprobar y Desembolsar' : 'Rechazar Solicitud'}
            </button>
          </div>
        </Modal>
      )}
    </AdminLayout>
  )
}
