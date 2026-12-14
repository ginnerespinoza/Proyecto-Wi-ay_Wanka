import { useState, useEffect } from 'react'
import AdminLayout from '../../components/AdminLayout'
import { prestamosApi, sociosApi } from '../../services/api'
import { nombreSocio, socioActivo, normEstado, tasaMensualPct } from '../../utils/finanzas'

const fmt = (n) => `S/ ${Number(n || 0).toLocaleString('es-PE', { minimumFractionDigits: 2 })}`

const cuotaPuedePagar = (c) => {
  const pend = saldoCuota(c)
  if (pend > 0.009) return true
  const st = normEstado(c.estado)
  return st !== 'pagado' && st !== ''
}

const saldoCuota = (c) => {
  const total = Number(c.monto_total ?? c.monto ?? 0)
  const pag = Number(c.total_pagado ?? 0)
  return Math.max(0, Math.round((total - pag) * 100) / 100)
}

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

export default function Prestamos() {
  const [prestamos, setPrestamos] = useState([])
  const [socios, setSocios] = useState([])
  const [filtro, setFiltro] = useState('')
  const [cargando, setCargando] = useState(true)
  const [modal, setModal] = useState(null)
  const [detalle, setDetalle] = useState(null)
  const [form, setForm] = useState({ socio_id: '', monto: '', tasa_interes: '2', num_cuotas: '12', fecha_desembolso: new Date().toISOString().split('T')[0], observaciones: '' })
  const [simulacion, setSimulacion] = useState(null)
  const [pagoForm, setPagoForm] = useState({ cuota_id: '', monto_pagado: '', fecha_pago: new Date().toISOString().split('T')[0] })
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  const cargar = () => {
    Promise.all([prestamosApi.listar(), sociosApi.listar()])
      .then(([p, s]) => { setPrestamos(p.data); setSocios(s.data) })
      .finally(() => setCargando(false))
  }
  useEffect(() => { cargar() }, [])

  const simular = async () => {
    if (!form.monto || !form.num_cuotas) return
    try {
      const r = await prestamosApi.simular({ monto: form.monto, tasa_interes: form.tasa_interes, num_cuotas: form.num_cuotas })
      setSimulacion(r.data)
    } catch {}
  }

  useEffect(() => {
    if (form.monto && form.num_cuotas) simular()
  }, [form.monto, form.tasa_interes, form.num_cuotas])

  useEffect(() => {
    if (!error) return
    const t = setTimeout(() => setError(''), 7000)
    return () => clearTimeout(t)
  }, [error])

  const verDetalle = async (id) => {
    setError('')
    try {
      const r = await prestamosApi.obtener(id)
      setDetalle(r.data)
      setModal('detalle')
    } catch (err) {
      setError(err.response?.data?.error || 'Error al cargar detalle del préstamo. Verifica la conexión e intenta nuevamente.')
    }
  }

  const crear = async () => {
    setError('')
    setGuardando(true)
    try {
      await prestamosApi.crear(form)
      setModal(null)
      cargar()
    } catch (err) {
      setError(err.response?.data?.error || 'Error al crear préstamo')
    } finally {
      setGuardando(false)
    }
  }

  const registrarPago = async () => {
    setError('')
    setGuardando(true)
    try {
      await prestamosApi.registrarPago({
        cuota_id: pagoForm.cuota_id,
        monto_pagado: parseFloat(String(pagoForm.monto_pagado).replace(',', '.')),
        fecha_pago: pagoForm.fecha_pago,
      })
      const r = await prestamosApi.obtener(detalle.id)
      setDetalle(r.data)
      setPagoForm({ cuota_id: '', monto_pagado: '', fecha_pago: new Date().toISOString().split('T')[0] })
      cargar()
    } catch (err) {
      setError(err.response?.data?.error || 'Error al registrar pago')
    } finally {
      setGuardando(false)
    }
  }

  const filtrados = prestamos.filter(p =>
    `${nombreSocio(p)} ${p.codigo_socio || ''} ${p.codigo || ''}`.toLowerCase().includes(filtro.toLowerCase())
  )

  const estadoBadge = (e) => {
    const status = normEstado(e)
    if (status === 'activo') return <span className="badge badge-info" style={{ background: '#e0f2fe', color: '#0369a1', border: '1px solid #bae6fd' }}>Activo</span>
    if (status === 'en_mora' || status === 'mora') return <span className="badge badge-danger" style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid #fee2e2' }}>En mora</span>
    return <span className="badge badge-success" style={{ background: '#ecfdf5', color: '#059669', border: '1px solid #d1fae5' }}>Cerrado</span>
  }

  const cuotaBadge = (e) => {
    const status = normEstado(e)
    if (status === 'vencido') return <span className="badge badge-danger" style={{ borderRadius: 20 }}>Vencida</span>
    if (status === 'pendiente') return <span className="badge badge-warning" style={{ borderRadius: 20 }}>Pendiente</span>
    if (status === 'parcial') return <span className="badge badge-warning" style={{ borderRadius: 20 }}>Parcial</span>
    return <span className="badge badge-success" style={{ borderRadius: 20 }}>Pagada</span>
  }

  return (
    <AdminLayout titulo="Gestión de Préstamos" subtitulo="Control y seguimiento de la cartera crediticia">
      <div className="page-header" style={{ marginBottom: 32 }}>
        <div>
          <h2 className="page-header-title" style={{ fontSize: 24 }}>Préstamos</h2>
          <p className="page-header-sub">{prestamos.length} colocaciones activas en el sistema</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="search-bar" style={{ borderRadius: 12, padding: '10px 16px' }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input placeholder="Buscar por socio o código..." value={filtro} onChange={e => setFiltro(e.target.value)} />
          </div>
          <button className="btn btn-primary" onClick={() => { setForm({ socio_id: '', monto: '', tasa_interes: '2', num_cuotas: '12', fecha_desembolso: new Date().toISOString().split('T')[0], observaciones: '' }); setSimulacion(null); setError(''); setModal('crear') }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            Nuevo préstamo
          </button>
        </div>
      </div>

      {error && !modal && (
        <div className="error-alert" style={{ marginBottom: 16 }} role="alert">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ width: 18, height: 18, flexShrink: 0 }}><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          <span>{error}</span>
        </div>
      )}

      <div className="card" style={{ border: 'none', boxShadow: 'var(--shadow-md)' }}>
        {cargando ? <div className="spinner" /> : (
          <div className="table-wrap">
            <table style={{ borderCollapse: 'separate', borderSpacing: '0' }}>
              <thead>
                <tr>
                  <th style={{ paddingLeft: 32 }}>Socio Beneficiario</th>
                  <th>Monto Capital</th>
                  <th>Cuota Mensual</th>
                  <th>Plazo / Tasa</th>
                  <th>Desembolso</th>
                  <th>Estado</th>
                  <th>Alertas</th>
                  <th style={{ paddingRight: 32, textAlign: 'right' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtrados.length === 0 ? (
                  <tr><td colSpan={10} style={{ textAlign: 'center', padding: 60, color: 'var(--text-muted)' }}>No se encontraron registros de préstamos</td></tr>
                ) : filtrados.map(p => (
                  <tr key={p.id}>
                    <td style={{ paddingLeft: 32 }}>
                      <div className="font-bold" style={{ fontSize: 14 }}>{nombreSocio(p)}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>{p.codigo_socio || p.codigo}</div>
                    </td>
                    <td className="font-bold" style={{ color: 'var(--primary)' }}>{fmt(p.monto)}</td>
                    <td style={{ fontWeight: 600 }}>{fmt(p.monto_cuota)}</td>
                    <td>
                      <div style={{ fontSize: 13, fontWeight: 500 }}>{p.num_cuotas} meses</div>
                      <div style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 700 }}>{tasaMensualPct(p.tasa_interes)}% mensual</div>
                    </td>
                    <td style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{new Date(p.fecha_desembolso).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                    <td>{estadoBadge(p.estado)}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {p.cuotas_pendientes > 0 && <span className="badge badge-warning" title="Pendientes">{p.cuotas_pendientes} P</span>}
                        {p.cuotas_vencidas > 0 && <span className="badge badge-danger" title="Vencidas">{p.cuotas_vencidas} V</span>}
                        {p.cuotas_pendientes === 0 && p.cuotas_vencidas === 0 && <span className="badge badge-success" style={{ background: '#ecfdf5', border: '1px solid #d1fae5' }}>Al día</span>}
                      </div>
                    </td>
                    <td style={{ paddingRight: 32, textAlign: 'right' }}>
                      <button className="btn btn-ghost btn-sm" onClick={() => verDetalle(p.id)} style={{ borderRadius: 8 }}>Detalles / Cobros</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modal === 'crear' && (
        <Modal titulo="Apertura de Nuevo Crédito" onClose={() => setModal(null)}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {error && <div className="alert alert-danger" style={{ borderRadius: 12 }}>{error}</div>}
            
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Seleccionar Socio Beneficiario</label>
              <select className="form-control" value={form.socio_id} onChange={e => setForm(f => ({ ...f, socio_id: e.target.value }))} style={{ borderRadius: 12 }}>
                <option value="">Buscar socio en la lista...</option>
                {socios.filter(s => socioActivo(s)).map(s => <option key={s.id} value={s.id}>{nombreSocio(s)} — {s.codigo}</option>)}
              </select>
            </div>

            <div className="form-grid-3">
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Capital (S/)</label>
                <input type="number" className="form-control" value={form.monto} onChange={e => setForm(f => ({ ...f, monto: e.target.value }))} min="1" step="0.01" style={{ borderRadius: 12 }} />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Tasa Mensual (%)</label>
                <input type="number" className="form-control" value={form.tasa_interes} onChange={e => setForm(f => ({ ...f, tasa_interes: e.target.value }))} min="0" step="0.1" style={{ borderRadius: 12 }} />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">N° de Cuotas</label>
                <input type="number" className="form-control" value={form.num_cuotas} onChange={e => setForm(f => ({ ...f, num_cuotas: e.target.value }))} min="1" max="60" style={{ borderRadius: 12 }} />
              </div>
            </div>

            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Fecha Programada de Desembolso</label>
              <input type="date" className="form-control" value={form.fecha_desembolso} onChange={e => setForm(f => ({ ...f, fecha_desembolso: e.target.value }))} style={{ borderRadius: 12 }} />
            </div>

            {simulacion && (
              <div style={{ background: 'var(--primary)', color: '#fff', borderRadius: 16, padding: '24px', position: 'relative', overflow: 'hidden' }}>
                <div style={{ position: 'absolute', right: '-20px', bottom: '-20px', opacity: 0.1 }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ width: 120, height: 120 }}><path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
                </div>
                <div style={{ fontSize: 12, fontWeight: 700, opacity: 0.7, marginBottom: 16, textTransform: 'uppercase', letterSpacing: '1px' }}>Proyección Crediticia</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 20, position: 'relative', zIndex: 1 }}>
                  <div>
                    <div style={{ fontSize: 11, opacity: 0.7 }}>Cuota Estimada</div>
                    <div style={{ fontSize: 22, fontWeight: 800 }}>{fmt(simulacion.monto_cuota)}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: 11, opacity: 0.7 }}>Retorno Total</div>
                    <div style={{ fontSize: 22, fontWeight: 800 }}>{fmt(simulacion.total_pagar)}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: 11, opacity: 0.7 }}>Interés Generado</div>
                    <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--accent-light)' }}>{fmt(simulacion.total_interes)}</div>
                  </div>
                </div>
              </div>
            )}

            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Observaciones y Glosa</label>
              <textarea className="form-control" value={form.observaciones} onChange={e => setForm(f => ({ ...f, observaciones: e.target.value }))} rows={2} style={{ borderRadius: 12, resize: 'none' }} placeholder="Detalles adicionales del crédito..." />
            </div>
          </div>
          <div className="modal-footer" style={{ borderTop: '1px solid var(--border-light)', padding: '24px 32px' }}>
            <button className="btn btn-ghost" onClick={() => setModal(null)} style={{ padding: '12px 24px' }}>Cancelar</button>
            <button className="btn btn-primary" onClick={crear} disabled={guardando || !form.socio_id || !form.monto} style={{ padding: '12px 32px' }}>
              {guardando ? 'Procesando...' : 'Aprobar y Desembolsar'}
            </button>
          </div>
        </Modal>
      )}


      {modal === 'detalle' && detalle && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setModal(null)}>
          <div className="modal" style={{ maxWidth: 720 }}>
            <div className="modal-header">
              <div>
                <div className="modal-title">Préstamo — {nombreSocio(detalle)}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>Monto: {fmt(detalle.monto)} · Cuota: {fmt(detalle.monto_cuota)} · Tasa: {tasaMensualPct(detalle.tasa_interes)}% mensual</div>
              </div>
              <button onClick={() => setModal(null)} style={{ color: 'var(--text-muted)', fontSize: 20 }}>×</button>
            </div>
            <div className="modal-body" style={{ padding: 0 }}>
              <div style={{ padding: '16px 24px', borderBottom: '1px solid var(--border-light)' }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 10, textTransform: 'uppercase' }}>Registrar pago de cuota</div>
                {error && <div className="alert alert-danger" style={{ marginBottom: 10 }}>{error}</div>}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end' }}>
                    <div style={{ flex: '1 1 220px', minWidth: 200 }}>
                      <label className="form-label">Cuota</label>
                      <select className="form-control" value={pagoForm.cuota_id} onChange={e => {
                        const v = e.target.value
                        const c = detalle.cuotas.find(x => String(x.id) === String(v))
                        const pend = c ? String(saldoCuota(c)) : ''
                        setPagoForm(f => ({ ...f, cuota_id: v, monto_pagado: pend }))
                      }}>
                        <option value="">Seleccionar cuota...</option>
                        {(detalle.cuotas || []).filter(cuotaPuedePagar).map(c => (
                          <option key={String(c.id)} value={String(c.id)}>Cuota {c.numero_cuota} — pendiente {fmt(saldoCuota(c))} ({normEstado(c.estado)})</option>
                        ))}
                      </select>
                    </div>
                    <div style={{ flex: '1 1 120px', minWidth: 100 }}>
                      <label className="form-label">Monto pagado</label>
                      <input type="number" className="form-control" value={pagoForm.monto_pagado} onChange={e => setPagoForm(f => ({ ...f, monto_pagado: e.target.value }))} step="0.01" min="0.01" />
                    </div>
                    <div style={{ flex: '1 1 140px', minWidth: 120 }}>
                      <label className="form-label">Fecha pago</label>
                      <input type="date" className="form-control" value={pagoForm.fecha_pago} onChange={e => setPagoForm(f => ({ ...f, fecha_pago: e.target.value }))} />
                    </div>
                    <button type="button" className="btn btn-primary" style={{ marginBottom: 2 }} onClick={registrarPago} disabled={guardando || !pagoForm.cuota_id || !pagoForm.monto_pagado}>{guardando ? '...' : 'Registrar'}</button>
                  </div>
                </div>
              </div>
              <div className="table-wrap" style={{ maxHeight: 360, overflowY: 'auto' }}>
                <table>
                  <thead>
                    <tr><th>N°</th><th>Monto</th><th>Vencimiento</th><th>Fecha pago</th><th>Monto pagado</th><th>Estado</th></tr>
                  </thead>
                  <tbody>
                    {detalle.cuotas.map(c => (
                      <tr key={c.id}>
                        <td>Cuota {c.numero_cuota}</td>
                        <td>{fmt(c.monto_total ?? c.monto)}</td>
                        <td>{new Date(c.fecha_vencimiento).toLocaleDateString('es-PE')}</td>
                        <td>{c.fecha_pago ? new Date(c.fecha_pago).toLocaleDateString('es-PE') : '—'}</td>
                        <td>{Number(c.total_pagado) > 0 ? fmt(c.total_pagado) : '—'}</td>
                        <td>{cuotaBadge(c.estado)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setModal(null)}>Cerrar</button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
