import { useState, useEffect } from 'react'
import AdminLayout from '../../components/AdminLayout'
import { aportacionesApi, sociosApi } from '../../services/api'
import { nombreSocio, socioActivo } from '../../utils/finanzas'

const fmt = (n) => `S/ ${Number(n || 0).toLocaleString('es-PE', { minimumFractionDigits: 2 })}`
const MESES = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic']

const Modal = ({ titulo, onClose, children }) => (
  <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
    <div className="modal">
      <div className="modal-header">
        <span className="modal-title">{titulo}</span>
        <button onClick={onClose} style={{ color: 'var(--text-muted)', fontSize: 20 }}>×</button>
      </div>
      {children}
    </div>
  </div>
)

export default function Aportaciones() {
  const [vista, setVista] = useState('resumen')
  const [aportaciones, setAportaciones] = useState([])
  const [resumen, setResumen] = useState([])
  const [socios, setSocios] = useState([])
  const [anio, setAnio] = useState(new Date().getFullYear())
  const [filtro, setFiltro] = useState('')
  const [cargando, setCargando] = useState(true)
  const [modal, setModal] = useState(false)
  const [form, setForm] = useState({ socio_id: '', monto: '50', fecha_pago: new Date().toISOString().split('T')[0], observaciones: '' })
  const [buscarSocio, setBuscarSocio] = useState('')
  const [advertencia, setAdvertencia] = useState('')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  const cargar = () => {
    setCargando(true)
    Promise.all([aportacionesApi.listar({ anio }), aportacionesApi.resumenAnual(anio), sociosApi.listar()])
      .then(([a, r, s]) => { setAportaciones(a.data); setResumen(r.data); setSocios(s.data) })
      .finally(() => setCargando(false))
  }
  useEffect(() => { cargar() }, [anio])

  const registrar = async () => {
    setError(''); setAdvertencia(''); setGuardando(true)
    const m = parseFloat(String(form.monto).replace(',', '.'))
    if (!form.socio_id || !Number.isFinite(m) || m <= 0) {
      setError('Seleccione un socio e indique un monto válido')
      setGuardando(false)
      return
    }
    try {
      const r = await aportacionesApi.crear({
        socio_id: form.socio_id,
        monto: m,
        fecha_pago: form.fecha_pago,
        observaciones: form.observaciones || undefined,
      })
      if (r.data.advertencia) setAdvertencia(r.data.advertencia)
      setModal(false)
      cargar()
    } catch (err) {
      setError(err.response?.data?.error || 'Error al registrar')
    } finally { setGuardando(false) }
  }

  const abrirModalAportacion = () => {
    setForm({ socio_id: '', monto: '50', fecha_pago: new Date().toISOString().split('T')[0], observaciones: '' })
    setBuscarSocio('')
    setError('')
    setAdvertencia('')
    sociosApi.listar().then(r => setSocios(r.data)).catch(() => {})
    setModal(true)
  }

  const sociosFiltradosModal = socios.filter(s => {
    const q = buscarSocio.trim().toLowerCase()
    if (!q) return true
    return `${nombreSocio(s)} ${s.codigo || ''} ${s.dni || ''}`.toLowerCase().includes(q)
  })

  const filtradosResumen = resumen.filter(s =>
    `${nombreSocio(s)} ${s.codigo}`.toLowerCase().includes(filtro.toLowerCase())
  )

  return (
    <AdminLayout titulo="Gestión de Aportaciones" subtitulo="Seguimiento y recaudación de fondos societarios">
      <div className="page-header" style={{ marginBottom: 32 }}>
        <div>
          <h2 className="page-header-title" style={{ fontSize: 24 }}>Aportaciones</h2>
          <p className="page-header-sub">Ejercicio Fiscal {anio} · {aportaciones.length} transacciones registradas</p>
        </div>
        <div className="flex items-center gap-3">
          <div style={{ position: 'relative' }}>
            <select 
              className="form-control" 
              style={{ width: 130, borderRadius: 12, paddingRight: 32, fontWeight: 600, appearance: 'none' }} 
              value={anio} 
              onChange={e => setAnio(Number(e.target.value))}
            >
              {[2024,2025,2026,2027].map(y => <option key={y} value={y}>Periodo {y}</option>)}
            </select>
            <div style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', color: 'var(--text-muted)' }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ width: 14, height: 14 }}><path d="M6 9l6 6 6-6"/></svg>
            </div>
          </div>
          
          <div className="tab-bar" style={{ background: 'var(--bg)', padding: 4, borderRadius: 12, border: 'none', marginBottom: 0 }}>
            <button className={`tab-btn ${vista === 'resumen' ? 'active' : ''}`} onClick={() => setVista('resumen')} style={{ borderRadius: 8, padding: '8px 16px', background: vista === 'resumen' ? '#fff' : 'transparent', boxShadow: vista === 'resumen' ? 'var(--shadow-sm)' : 'none' }}>Matriz Anual</button>
            <button className={`tab-btn ${vista === 'lista' ? 'active' : ''}`} onClick={() => setVista('lista')} style={{ borderRadius: 8, padding: '8px 16px', background: vista === 'lista' ? '#fff' : 'transparent', boxShadow: vista === 'lista' ? 'var(--shadow-sm)' : 'none' }}>Historial</button>
          </div>

          <button className="btn btn-primary" onClick={abrirModalAportacion}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ width: 18, height: 18 }}><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            Registrar Pago
          </button>
        </div>
      </div>

      {vista === 'resumen' && (
        <div className="card" style={{ border: 'none', boxShadow: 'var(--shadow-md)' }}>
          <div className="card-header" style={{ padding: '24px 32px', borderBottom: '1px solid var(--border-light)' }}>
            <div>
              <h3 className="card-title" style={{ fontSize: 16 }}>Matriz de Cumplimiento {anio}</h3>
              <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>Control mensual de aportaciones por socio</p>
            </div>
            <div className="search-bar" style={{ borderRadius: 12, padding: '8px 16px', minWidth: 280 }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input placeholder="Filtrar socio..." value={filtro} onChange={e => setFiltro(e.target.value)} />
            </div>
          </div>
          {cargando ? <div className="spinner" /> : (
            <div className="table-wrap">
              <table style={{ borderCollapse: 'separate', borderSpacing: '0' }}>
                <thead>
                  <tr>
                    <th style={{ paddingLeft: 32, minWidth: 220 }}>Socio Beneficiario</th>
                    {MESES.map(m => <th key={m} style={{ textAlign: 'center', minWidth: 44, fontSize: 10 }}>{m.toUpperCase()}</th>)}
                    <th style={{ textAlign: 'center' }}>Estatus</th>
                    <th style={{ paddingRight: 32, textAlign: 'right' }}>Total Anual</th>
                  </tr>
                </thead>
                <tbody>
                  {filtradosResumen.map(s => {
                    const porMes = s.meses || {}
                    const rowKey = s.socio_id || s.id
                    return (
                      <tr key={rowKey}>
                        <td style={{ paddingLeft: 32 }}>
                          <div className="font-bold" style={{ fontSize: 14 }}>{nombreSocio(s)}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>{s.codigo}</div>
                        </td>
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(m => {
                          const cell = porMes[m]
                          return (
                            <td key={m} style={{ textAlign: 'center' }}>
                              {cell
                                ? <div style={{ display: 'flex', justifyContent: 'center' }}>
                                    <div
                                      title={cell.es_segundo_domingo ? 'Conforme' : 'Fuera del 2.º domingo'}
                                      style={{
                                        width: 24, height: 24, borderRadius: '50%',
                                        background: cell.es_segundo_domingo ? '#ecfdf5' : '#fffbeb',
                                        color: cell.es_segundo_domingo ? '#059669' : '#b45309',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12,
                                        border: `1px solid ${cell.es_segundo_domingo ? '#d1fae5' : '#fde68a'}`,
                                      }}
                                    >✓</div>
                                  </div>
                                : <div style={{ width: 24, height: 24, margin: '0 auto', borderRadius: '50%', border: '1px dashed var(--border)' }} />}
                            </td>
                          )
                        })}
                        <td style={{ textAlign: 'center' }}>
                          <span className={`badge ${Number(s.meses_pagados) >= 10 ? 'badge-success' : Number(s.meses_pagados) >= 6 ? 'badge-warning' : 'badge-danger'}`} style={{ borderRadius: 20, minWidth: 60, justifyContent: 'center' }}>
                            {s.meses_pagados}/12
                          </span>
                        </td>
                        <td className="font-bold" style={{ paddingRight: 32, textAlign: 'right', color: 'var(--primary)' }}>{fmt(s.total_aportado)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {vista === 'lista' && (
        <div className="card" style={{ border: 'none', boxShadow: 'var(--shadow-md)' }}>
          {cargando ? <div className="spinner" /> : (
            <div className="table-wrap">
              <table style={{ borderCollapse: 'separate', borderSpacing: '0' }}>
                <thead>
                  <tr>
                    <th style={{ paddingLeft: 32 }}>Socio</th>
                    <th>Mes / Periodo</th>
                    <th>Monto Recaudado</th>
                    <th>Fecha de Pago</th>
                    <th>Validez Estatutaria</th>
                    <th style={{ paddingRight: 32 }}>Observaciones</th>
                  </tr>
                </thead>
                <tbody>
                  {aportaciones.length === 0
                    ? <tr><td colSpan={7} style={{ textAlign: 'center', padding: 80, color: 'var(--text-muted)' }}>Sin registros históricos en este periodo</td></tr>
                    : aportaciones.map(a => (
                      <tr key={a.id}>
                        <td style={{ paddingLeft: 32 }}>
                          <div className="font-bold">{nombreSocio(a)}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{a.codigo}</div>
                        </td>
                        <td style={{ fontWeight: 600 }}>{MESES[a.mes - 1]} {a.anio}</td>
                        <td className="font-bold" style={{ color: 'var(--primary)' }}>{fmt(a.monto)}</td>
                        <td style={{ fontSize: 13 }}>{new Date(a.fecha_pago).toLocaleDateString('es-PE', { day: '2-digit', month: 'long', year: 'numeric' })}</td>
                        <td>
                          {a.es_segundo_domingo
                            ? <span className="badge badge-success" style={{ borderRadius: 20 }}>Conforme</span>
                            : <span className="badge badge-warning" style={{ borderRadius: 20 }}>Fuera de fecha</span>}
                        </td>
                        <td style={{ paddingRight: 32, color: 'var(--text-muted)', fontSize: 13 }}>{a.observaciones || '—'}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {modal && (
        <Modal titulo="Registro de Aportación Societaria" onClose={() => setModal(false)}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {error && <div className="alert alert-danger" style={{ borderRadius: 12 }}>{error}</div>}
            {advertencia && (
              <div className="alert alert-warning" style={{ borderRadius: 12, border: '1px solid #fde68a' }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ width: 18, height: 18 }}><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                <div style={{ fontWeight: 500 }}>{advertencia}</div>
              </div>
            )}
            
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Buscar socio (nombre, código o DNI)</label>
              <input className="form-control" value={buscarSocio} onChange={e => setBuscarSocio(e.target.value)} placeholder="Escriba para filtrar..." style={{ borderRadius: 12 }} />
            </div>

            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Identificar Socio</label>
              <select className="form-control" value={form.socio_id} onChange={e => setForm(f => ({ ...f, socio_id: e.target.value }))} style={{ borderRadius: 12, minHeight: 44 }}>
                <option value="">{socios.length === 0 ? 'Cargando padrón…' : 'Seleccione un socio…'}</option>
                {sociosFiltradosModal.filter(s => socioActivo(s)).map(s => (
                  <option key={s.id} value={String(s.id)}>{nombreSocio(s)} — {s.codigo} (DNI {s.dni})</option>
                ))}
              </select>
              {sociosFiltradosModal.filter(s => socioActivo(s)).length === 0 && socios.length > 0 && (
                <p style={{ fontSize: 12, color: 'var(--warning)', marginTop: 8 }}>Ningún socio activo coincide con la búsqueda.</p>
              )}
            </div>

            <div className="form-grid-2">
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Monto Aportado (S/)</label>
                <input type="number" className="form-control" value={form.monto} onChange={e => setForm(f => ({ ...f, monto: e.target.value }))} min="1" step="0.01" style={{ borderRadius: 12, fontWeight: 700, fontSize: 16 }} />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Fecha de Recaudación</label>
                <input type="date" className="form-control" value={form.fecha_pago} onChange={e => setForm(f => ({ ...f, fecha_pago: e.target.value }))} style={{ borderRadius: 12 }} />
              </div>
            </div>

            <div className="alert alert-info" style={{ borderRadius: 12, background: 'var(--bg)', border: '1px solid var(--border)' }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ color: 'var(--accent)', width: 20, height: 20 }}><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                <strong>Recordatorio estatutario:</strong> Las aportaciones ordinarias deben realizarse preferentemente el <strong>segundo domingo de cada mes</strong>.
              </div>
            </div>

            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Notas / Observaciones</label>
              <input className="form-control" value={form.observaciones} onChange={e => setForm(f => ({ ...f, observaciones: e.target.value }))} placeholder="Detalles opcionales..." style={{ borderRadius: 12 }} />
            </div>
          </div>
          <div className="modal-footer" style={{ borderTop: '1px solid var(--border-light)', padding: '24px 32px' }}>
            <button className="btn btn-ghost" onClick={() => setModal(false)} style={{ padding: '12px 24px' }}>Cerrar</button>
            <button className="btn btn-primary" onClick={registrar} disabled={guardando || !form.socio_id || !form.fecha_pago || !form.monto} style={{ padding: '12px 32px' }}>
              {guardando ? 'Procesando...' : 'Confirmar Aportación'}
            </button>
          </div>
        </Modal>
      )}

    </AdminLayout>
  )
}
