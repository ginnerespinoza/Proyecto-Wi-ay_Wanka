import { useState, useEffect } from 'react'
import AdminLayout from '../../components/AdminLayout'
import { reportesApi, prestamosApi } from '../../services/api'
import { nombreSocio, normEstado } from '../../utils/finanzas'

const fmt = (n) => `S/ ${Number(n || 0).toLocaleString('es-PE', { minimumFractionDigits: 2 })}`
const MESES = ['', 'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']

const estadoPrestamoBadge = (e) => {
  const x = normEstado(e)
  if (x === 'activo') return <span className="badge badge-info">Activo</span>
  if (x === 'en_mora' || x === 'mora') return <span className="badge badge-danger">Mora</span>
  return <span className="badge badge-success">Cerrado</span>
}

export default function Reportes() {
  const [tab, setTab] = useState('alertas')
  const [alertas, setAlertas] = useState([])
  const [prestamos, setPrestamos] = useState([])
  const [aportaciones, setAportaciones] = useState([])
  const [anio, setAnio] = useState(new Date().getFullYear())
  const [cargando, setCargando] = useState(false)
  const [listaPrestamos, setListaPrestamos] = useState([])
  const [prestamoAmort, setPrestamoAmort] = useState('')
  const [amortRows, setAmortRows] = useState([])

  const cargarAlertas = () => { setCargando(true); reportesApi.alertas().then(r => setAlertas(r.data)).finally(() => setCargando(false)) }
  const cargarPrestamos = () => { setCargando(true); reportesApi.prestamos().then(r => setPrestamos(r.data)).finally(() => setCargando(false)) }
  const cargarAportaciones = () => { setCargando(true); reportesApi.aportaciones(anio).then(r => setAportaciones(r.data)).finally(() => setCargando(false)) }

  useEffect(() => {
    if (tab === 'alertas') cargarAlertas()
    else if (tab === 'prestamos') cargarPrestamos()
    else if (tab === 'aportaciones') cargarAportaciones()
    else if (tab === 'amortizacion') {
      setCargando(true)
      prestamosApi.listar().then(r => { setListaPrestamos(r.data); setCargando(false) }).catch(() => setCargando(false))
    }
  }, [tab, anio])

  useEffect(() => {
    if (tab !== 'amortizacion' || !prestamoAmort) {
      setAmortRows([])
      return
    }
    setCargando(true)
    reportesApi.amortizacion(prestamoAmort).then(r => setAmortRows(r.data)).finally(() => setCargando(false))
  }, [tab, prestamoAmort])

  return (
    <AdminLayout titulo="Reportes" subtitulo="Reportes financieros del sistema">
      <div className="tab-bar">
        {[
          { key: 'alertas', label: 'Alertas de cuotas' },
          { key: 'prestamos', label: 'Reporte de préstamos' },
          { key: 'aportaciones', label: 'Reporte de aportaciones' },
          { key: 'amortizacion', label: 'Tabla de amortización' },
        ].map(t => (
          <button key={t.key} className={`tab-btn ${tab === t.key ? 'active' : ''}`} onClick={() => setTab(t.key)}>{t.label}</button>
        ))}
      </div>

      {tab === 'alertas' && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">Cuotas pendientes y vencidas</span>
            <button className="btn btn-ghost btn-sm" onClick={cargarAlertas}>Actualizar</button>
          </div>
          {cargando ? <div className="spinner" /> : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Socio</th><th>Código</th><th>Teléfono</th><th>Cuota</th><th>Monto</th><th>Vencimiento</th><th>Estado</th><th>Días mora</th></tr>
                </thead>
                <tbody>
                  {alertas.length === 0
                    ? <tr><td colSpan={8} style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>No hay cuotas pendientes ni vencidas</td></tr>
                    : alertas.map(a => (
                      <tr key={a.cuota_id || a.id}>
                        <td className="font-bold">{nombreSocio({ nombres: a.nombres, apellidos: a.apellidos })}</td>
                        <td><span className="font-mono">{a.codigo_socio || a.codigo}</span></td>
                        <td>{a.telefono || '—'}</td>
                        <td>Cuota {a.numero_cuota}</td>
                        <td className="font-bold">{fmt(a.monto_total ?? a.monto)}</td>
                        <td>{new Date(a.fecha_vencimiento).toLocaleDateString('es-PE')}</td>
                        <td>{normEstado(a.estado_cuota || a.estado) === 'vencido' ? <span className="badge badge-danger">Vencida</span> : <span className="badge badge-warning">Pendiente</span>}</td>
                        <td>{a.dias_mora ?? '—'}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'prestamos' && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">Estado de todos los préstamos</span>
            <button className="btn btn-ghost btn-sm" onClick={cargarPrestamos}>Actualizar</button>
          </div>
          {cargando ? <div className="spinner" /> : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Socio</th><th>Monto</th><th>Cuota</th><th>Pagadas</th><th>Pendientes</th><th>Vencidas</th><th>Total pagado</th><th>Estado</th></tr>
                </thead>
                <tbody>
                  {prestamos.map(p => (
                    <tr key={p.id}>
                      <td>
                        <div className="font-bold">{nombreSocio(p)}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{p.codigo} · Desembolso: {new Date(p.fecha_desembolso).toLocaleDateString('es-PE')}</div>
                      </td>
                      <td className="font-bold">{fmt(p.monto)}</td>
                      <td>{fmt(p.monto_cuota)}</td>
                      <td><span className="badge badge-success">{p.cuotas_pagadas}</span></td>
                      <td>{p.cuotas_pendientes > 0 ? <span className="badge badge-warning">{p.cuotas_pendientes}</span> : <span style={{ color: 'var(--text-muted)' }}>0</span>}</td>
                      <td>{p.cuotas_vencidas > 0 ? <span className="badge badge-danger">{p.cuotas_vencidas}</span> : <span style={{ color: 'var(--text-muted)' }}>0</span>}</td>
                      <td>{fmt(p.total_pagado)}</td>
                      <td>{estadoPrestamoBadge(p.estado)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'aportaciones' && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">Aportaciones por socio</span>
            <div className="flex items-center gap-2">
              <select className="form-control" style={{ width: 110 }} value={anio} onChange={e => setAnio(Number(e.target.value))}>
                {[2024, 2025, 2026, 2027].map(y => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
          </div>
          {cargando ? <div className="spinner" /> : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Socio</th>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(m => <th key={m} style={{ textAlign: 'center' }}>{MESES[m]}</th>)}
                    <th>Total pagos</th>
                    <th>Total S/</th>
                  </tr>
                </thead>
                <tbody>
                  {aportaciones.map(s => {
                    const porMes = s.meses || {}
                    const rowKey = s.socio_id || s.id
                    return (
                      <tr key={rowKey}>
                        <td><div className="font-bold">{nombreSocio(s)}</div><div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{s.codigo}</div></td>
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(m => {
                          const cell = porMes[m]
                          const ok = cell && cell.es_segundo_domingo
                          return (
                            <td key={m} style={{ textAlign: 'center', fontSize: 13 }}>
                              {cell
                                ? <span title={fmt(cell.monto)} style={{ color: ok ? 'var(--success)' : 'var(--warning)', fontWeight: 700 }}>✓</span>
                                : <span style={{ color: 'var(--border)' }}>—</span>}
                            </td>
                          )
                        })}
                        <td style={{ textAlign: 'center' }}>
                          <span className={`badge ${Number(s.meses_pagados) >= 10 ? 'badge-success' : Number(s.meses_pagados) >= 6 ? 'badge-warning' : 'badge-danger'}`}>
                            {s.meses_pagados}/12
                          </span>
                        </td>
                        <td className="font-bold">{fmt(s.total_aportado)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'amortizacion' && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">Cronograma de amortización</span>
            <select className="form-control" style={{ minWidth: 280 }} value={prestamoAmort} onChange={e => setPrestamoAmort(e.target.value)}>
              <option value="">Seleccione un préstamo…</option>
              {listaPrestamos.map(p => (
                <option key={p.id} value={p.id}>{nombreSocio(p)} — {p.codigo_socio || p.codigo} · {fmt(p.monto)}</option>
              ))}
            </select>
          </div>
          {cargando ? <div className="spinner" /> : !prestamoAmort ? (
            <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>Elija un préstamo para ver su tabla.</div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>N°</th><th>Capital</th><th>Interés</th><th>Cuota</th><th>Vencimiento</th><th>Pagado</th><th>Pendiente</th><th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {amortRows.length === 0
                    ? <tr><td colSpan={8} style={{ textAlign: 'center', padding: 40 }}>Sin datos</td></tr>
                    : amortRows.map((row, idx) => (
                      <tr key={idx}>
                        <td>{row.numero_cuota}</td>
                        <td>{fmt(row.monto_capital)}</td>
                        <td>{fmt(row.monto_interes)}</td>
                        <td className="font-bold">{fmt(row.monto_total)}</td>
                        <td>{new Date(row.fecha_vencimiento).toLocaleDateString('es-PE')}</td>
                        <td>{fmt(row.total_pagado)}</td>
                        <td>{fmt(row.saldo_pendiente)}</td>
                        <td>{row.estado_cuota}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </AdminLayout>
  )
}
