import { useState, useEffect } from 'react'
import AdminLayout from '../../components/AdminLayout'
import api from '../../services/api'

export default function Auditoria() {
  const [registros, setRegistros] = useState([])
  const [cargando, setCargando] = useState(true)
  const [filtros, setFiltros] = useState({ entidad: '', accion: '', desde: '', hasta: '' })
  const [pagina, setPagina] = useState(1)
  const POR_PAGINA = 50

  const cargar = () => {
    setCargando(true)
    const params = new URLSearchParams()
    if (filtros.entidad) params.append('entidad', filtros.entidad)
    if (filtros.accion)  params.append('accion',  filtros.accion)
    if (filtros.desde)   params.append('desde',   filtros.desde)
    if (filtros.hasta)   params.append('hasta',   filtros.hasta)
    params.append('limit', 200)
    api.get(`/auditoria?${params}`).then(r => setRegistros(r.data || [])).catch(() => setRegistros([])).finally(() => setCargando(false))
  }

  useEffect(() => { cargar() }, [])

  const ENTIDADES = [...new Set(registros.map(r => r.entidad).filter(Boolean))]
  const ACCIONES  = [...new Set(registros.map(r => r.accion).filter(Boolean))]

  const filtrados = registros.filter(r => {
    if (filtros.entidad && r.entidad !== filtros.entidad) return false
    if (filtros.accion  && !r.accion?.includes(filtros.accion.toUpperCase())) return false
    return true
  })

  const paginados = filtrados.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA)
  const totalPaginas = Math.ceil(filtrados.length / POR_PAGINA)

  const accionColor = (accion) => {
    const a = String(accion || '').toUpperCase()
    if (a.includes('CREAR') || a.includes('INSERT')) return { bg: '#ecfdf5', color: '#059669' }
    if (a.includes('ELIMINAR') || a.includes('DELETE') || a.includes('BAJA')) return { bg: '#fef2f2', color: '#dc2626' }
    if (a.includes('BLOQUEAR') || a.includes('CANCELAR')) return { bg: '#fffbeb', color: '#d97706' }
    return { bg: '#eff6ff', color: '#2563eb' }
  }

  return (
    <AdminLayout titulo="Auditoría del Sistema" subtitulo="Registro de todas las acciones realizadas">
      {/* Filtros */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 24, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div>
          <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4, color: 'var(--text-secondary)' }}>Entidad</label>
          <select style={{ padding: '8px 12px', border: '1px solid var(--border)', borderRadius: 8, fontSize: 13, minWidth: 160 }}
            value={filtros.entidad} onChange={e => setFiltros(f => ({ ...f, entidad: e.target.value }))}>
            <option value="">Todas las entidades</option>
            {ENTIDADES.map(e => <option key={e} value={e}>{e}</option>)}
          </select>
        </div>
        <div>
          <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4, color: 'var(--text-secondary)' }}>Acción</label>
          <input style={{ padding: '8px 12px', border: '1px solid var(--border)', borderRadius: 8, fontSize: 13, width: 200 }}
            placeholder="Filtrar por acción..." value={filtros.accion} onChange={e => setFiltros(f => ({ ...f, accion: e.target.value }))} />
        </div>
        <div>
          <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4, color: 'var(--text-secondary)' }}>Desde</label>
          <input type="date" style={{ padding: '8px 12px', border: '1px solid var(--border)', borderRadius: 8, fontSize: 13 }}
            value={filtros.desde} onChange={e => setFiltros(f => ({ ...f, desde: e.target.value }))} />
        </div>
        <div>
          <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4, color: 'var(--text-secondary)' }}>Hasta</label>
          <input type="date" style={{ padding: '8px 12px', border: '1px solid var(--border)', borderRadius: 8, fontSize: 13 }}
            value={filtros.hasta} onChange={e => setFiltros(f => ({ ...f, hasta: e.target.value }))} />
        </div>
        <button className="btn btn-primary" onClick={() => { setPagina(1); cargar() }}>Buscar</button>
        <button className="btn btn-ghost" onClick={() => { setFiltros({ entidad: '', accion: '', desde: '', hasta: '' }); setPagina(1); cargar() }}>Limpiar</button>
        <div style={{ marginLeft: 'auto', fontSize: 13, color: 'var(--text-muted)', fontWeight: 600 }}>
          {filtrados.length} registros encontrados
        </div>
      </div>

      <div className="card">
        {cargando ? (
          <div style={{ padding: 60, textAlign: 'center', color: 'var(--text-muted)' }}>Cargando registros...</div>
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Fecha / Hora</th>
                    <th>Usuario</th>
                    <th>Acción</th>
                    <th>Entidad</th>
                    <th>ID Entidad</th>
                    <th>IP</th>
                    <th>Detalle</th>
                  </tr>
                </thead>
                <tbody>
                  {paginados.length === 0 ? (
                    <tr><td colSpan={7} style={{ textAlign: 'center', padding: 50, color: 'var(--text-muted)' }}>Sin registros de auditoría</td></tr>
                  ) : paginados.map(r => {
                    const c = accionColor(r.accion)
                    return (
                      <tr key={r.id}>
                        <td style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
                          {new Date(r.creado_en).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' })}
                          <div style={{ color: 'var(--text-muted)', fontSize: 11 }}>{new Date(r.creado_en).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</div>
                        </td>
                        <td style={{ fontSize: 13 }}>{r.usuario_nombre || <span style={{ color: 'var(--text-muted)' }}>Sistema</span>}</td>
                        <td>
                          <span style={{ padding: '3px 8px', borderRadius: 4, fontSize: 11, fontWeight: 700, background: c.bg, color: c.color }}>
                            {r.accion}
                          </span>
                        </td>
                        <td style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>{r.entidad || '—'}</td>
                        <td style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--text-muted)', maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.entidad_id || '—'}</td>
                        <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.ip || '—'}</td>
                        <td style={{ fontSize: 11, color: 'var(--text-muted)', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {r.detalle ? JSON.stringify(r.detalle).slice(0, 80) : '—'}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Paginación */}
            {totalPaginas > 1 && (
              <div style={{ padding: '16px 24px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'center', gap: 8 }}>
                <button className="btn btn-ghost" style={{ fontSize: 12 }} disabled={pagina === 1} onClick={() => setPagina(p => p - 1)}>← Anterior</button>
                <span style={{ padding: '8px 16px', fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>Página {pagina} de {totalPaginas}</span>
                <button className="btn btn-ghost" style={{ fontSize: 12 }} disabled={pagina === totalPaginas} onClick={() => setPagina(p => p + 1)}>Siguiente →</button>
              </div>
            )}
          </>
        )}
      </div>
    </AdminLayout>
  )
}
