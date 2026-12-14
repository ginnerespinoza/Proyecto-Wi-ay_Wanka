import { useState, useEffect } from 'react'
import AdminLayout from '../../components/AdminLayout'
import { cajaChicaApi } from '../../services/api'
import api from '../../services/api'

const fmt = (n) => `S/ ${Number(n || 0).toLocaleString('es-PE', { minimumFractionDigits: 2 })}`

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

export default function CajaChica() {
  const [movimientos, setMovimientos] = useState([])
  const [resumenCat, setResumenCat] = useState([])
  const [saldo, setSaldo] = useState({ total_ingresos: 0, total_egresos: 0, saldo_actual: 0 })
  const [cargando, setCargando] = useState(true)
  const [modal, setModal] = useState(false)
  const [movimientoSel, setMovimientoSel] = useState(null)
  const [filtros, setFiltros] = useState({ desde: '', hasta: '' })
  const [form, setForm] = useState({ tipo: 'ingreso', monto: '', descripcion: '', categoria_id: '', comprobante: '', fecha: new Date().toISOString().split('T')[0] })
  const [categorias, setCategorias] = useState([])
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  const tipoApi = form.tipo === 'ingreso' ? 'INGRESO' : 'EGRESO'

  const cargar = () => {
    setCargando(true)
    Promise.all([
      cajaChicaApi.listar(filtros),
      cajaChicaApi.saldo(),
      cajaChicaApi.resumen(),
    ])
      .then(([m, s, r]) => { setMovimientos(m.data); setSaldo(s.data || {}); setResumenCat(r.data || []) })
      .finally(() => setCargando(false))
  }
  useEffect(() => { cargar() }, [])

  useEffect(() => {
    cajaChicaApi.categorias({ tipo: tipoApi })
      .then(r => {
        setCategorias(r.data || [])
        setForm(f => {
          const ids = (r.data || []).map(c => String(c.id))
          if (f.categoria_id && ids.includes(String(f.categoria_id))) return f
          const first = r.data?.[0]
          return { ...f, categoria_id: first ? String(first.id) : '' }
        })
      })
      .catch(() => setCategorias([]))
  }, [form.tipo])

  const abrirModal = () => {
    setForm({
      tipo: 'ingreso',
      monto: '',
      descripcion: '',
      categoria_id: '',
      comprobante: '',
      fecha: new Date().toISOString().split('T')[0],
    })
    setError('')
    setModal(true)
  }

  const registrar = async () => {
    setError('')
    if (!form.categoria_id) {
      setError('Seleccione una categoría')
      return
    }
    setGuardando(true)
    try {
      await cajaChicaApi.crear({
        tipo: tipoApi,
        categoria_id: parseInt(form.categoria_id, 10),
        monto: form.monto,
        descripcion: form.descripcion,
        comprobante: form.comprobante || undefined,
        fecha: form.fecha,
      })
      setModal(false)
      cargar()
    } catch (err) {
      setError(err.response?.data?.error || 'Error al registrar')
    } finally { setGuardando(false) }
  }

  const anular = async () => {
    setGuardando(true)
    try {
      await api.delete(`/caja-chica/${movimientoSel.id}`)
      setModal(false)
      setMovimientoSel(null)
      cargar()
    } catch (err) {
      alert(err.response?.data?.error || 'Error al anular movimiento')
    } finally { setGuardando(false) }
  }

  const anularMovimiento = async () => {
    if (!movimientoSel) return
    if (!window.confirm(`¿Confirma anular este movimiento de ${fmt(movimientoSel.monto)}?`)) return
    setGuardando(true)
    try {
      await cajaChicaApi.eliminar(movimientoSel.id)
      setModal(false)
      setMovimientoSel(null)
      cargar()
    } catch (err) {
      alert(err.response?.data?.error || 'Error al anular movimiento')
    } finally { setGuardando(false) }
  }

  const aplicarFiltros = () => cargar()

  const filaTipo = (m) => {
    const ing = String(m.tipo_codigo || m.tipo || '').toUpperCase() === 'INGRESO'
    return ing ? 'ingreso' : 'egreso'
  }

  return (
    <AdminLayout titulo="Caja Chica" subtitulo="Control de ingresos y egresos operativos">
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: 24 }}>
        <div className="stat-card">
          <div className="stat-icon green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg></div>
          <div><div className="stat-value" style={{ color: 'var(--success)', fontSize: 22 }}>{fmt(saldo.total_ingresos)}</div><div className="stat-label">Total ingresos</div></div>
        </div>
        <div className="stat-card">
          <div className="stat-icon red"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="23 18 13.5 8.5 8.5 13.5 1 6"/><polyline points="17 18 23 18 23 12"/></svg></div>
          <div><div className="stat-value" style={{ color: 'var(--danger)', fontSize: 22 }}>{fmt(saldo.total_egresos)}</div><div className="stat-label">Total egresos</div></div>
        </div>
        <div className="stat-card">
          <div className="stat-icon blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg></div>
          <div>
            <div className="stat-value" style={{ fontSize: 22, color: Number(saldo.saldo_actual) >= 0 ? 'var(--success)' : 'var(--danger)' }}>{fmt(saldo.saldo_actual)}</div>
            <div className="stat-label">Saldo actual</div>
          </div>
        </div>
      </div>

      {resumenCat.length > 0 && (
        <div className="card" style={{ marginBottom: 24 }}>
          <div className="card-header"><span className="card-title">Resumen por categoría (año en curso)</span></div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Categoría</th><th>Tipo</th><th>Cantidad</th><th>Total</th></tr>
              </thead>
              <tbody>
                {resumenCat.map((row, i) => (
                  <tr key={i}>
                    <td>{row.categoria}</td>
                    <td>{String(row.tipo).toUpperCase() === 'INGRESO' ? <span className="badge badge-success">Ingreso</span> : <span className="badge badge-danger">Egreso</span>}</td>
                    <td>{row.cantidad}</td>
                    <td className="font-bold">{fmt(row.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <span className="card-title">Movimientos de caja chica</span>
          <div className="flex items-center gap-2">
            <input type="date" className="form-control" style={{ width: 150 }} value={filtros.desde} onChange={e => setFiltros(f => ({ ...f, desde: e.target.value }))} />
            <input type="date" className="form-control" style={{ width: 150 }} value={filtros.hasta} onChange={e => setFiltros(f => ({ ...f, hasta: e.target.value }))} />
            <button className="btn btn-ghost btn-sm" onClick={aplicarFiltros}>Filtrar</button>
            <button className="btn btn-primary" onClick={abrirModal}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              Registrar
            </button>
          </div>
        </div>
        {cargando ? <div className="spinner" /> : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Fecha</th><th>Tipo</th><th>Descripción</th><th>Categoría</th><th>Monto</th><th>Responsable</th><th style={{ textAlign: 'right' }}>Acciones</th></tr>
              </thead>
              <tbody>
                {movimientos.length === 0
                  ? <tr><td colSpan={7} style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>Sin movimientos registrados</td></tr>
                  : movimientos.map(m => {
                    const ing = filaTipo(m) === 'ingreso'
                    return (
                      <tr key={m.id}>
                        <td>{new Date(m.fecha).toLocaleDateString('es-PE')}</td>
                        <td>{ing ? <span className="badge badge-success">Ingreso</span> : <span className="badge badge-danger">Egreso</span>}</td>
                        <td>{m.descripcion}</td>
                        <td><span className="badge badge-default">{m.categoria_nombre || '—'}</span></td>
                        <td className="font-bold" style={{ color: ing ? 'var(--success)' : 'var(--danger)' }}>
                          {ing ? '+' : '-'}{fmt(m.monto)}
                        </td>
                        <td style={{ color: 'var(--text-muted)' }}>{m.registrado_por_nombre || '—'}</td>
                        <td style={{ textAlign: 'right' }}>
                          <button className="btn btn-ghost btn-sm" style={{ fontSize: 12, padding: '5px 10px', color: 'var(--danger)' }}
                            onClick={() => { setMovimientoSel(m); setModal('anular') }}>
                            🗑️ Anular
                          </button>
                        </td>
                      </tr>
                    )
                  })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modal && (
        <Modal titulo="Registrar movimiento" onClose={() => setModal(false)}>
          <div className="modal-body">
            {error && <div className="alert alert-danger">{error}</div>}
            <div className="form-group">
              <label className="form-label">Tipo de movimiento</label>
              <div style={{ display: 'flex', gap: 10 }}>
                {['ingreso', 'egreso'].map(t => (
                  <button key={t} type="button" onClick={() => setForm(f => ({ ...f, tipo: t }))}
                    className={`btn ${form.tipo === t ? (t === 'ingreso' ? 'btn-primary' : 'btn-danger') : 'btn-ghost'}`}
                    style={{ flex: 1, justifyContent: 'center', textTransform: 'capitalize' }}>
                    {t === 'ingreso' ? '↑ Ingreso' : '↓ Egreso'}
                  </button>
                ))}
              </div>
            </div>
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label">Monto (S/)</label>
                <input type="number" className="form-control" value={form.monto} onChange={e => setForm(f => ({ ...f, monto: e.target.value }))} min="0.01" step="0.01" />
              </div>
              <div className="form-group">
                <label className="form-label">Fecha</label>
                <input type="date" className="form-control" value={form.fecha} onChange={e => setForm(f => ({ ...f, fecha: e.target.value }))} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Categoría (catálogo)</label>
              <select className="form-control" value={form.categoria_id} onChange={e => setForm(f => ({ ...f, categoria_id: e.target.value }))}>
                {categorias.length === 0 ? <option value="">Sin categorías para este tipo</option> : categorias.map(c => (
                  <option key={c.id} value={c.id}>{c.nombre}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Descripción</label>
              <input className="form-control" value={form.descripcion} onChange={e => setForm(f => ({ ...f, descripcion: e.target.value }))} placeholder="Descripción del movimiento..." />
            </div>
            <div className="form-group">
              <label className="form-label">N° comprobante (opcional)</label>
              <input className="form-control" value={form.comprobante} onChange={e => setForm(f => ({ ...f, comprobante: e.target.value }))} maxLength={100} />
            </div>
          </div>
          <div className="modal-footer">
            <button className="btn btn-ghost" onClick={() => setModal(false)}>Cancelar</button>
            <button className="btn btn-primary" onClick={registrar} disabled={guardando || !form.monto || !String(form.descripcion).trim() || !form.categoria_id}>{guardando ? 'Guardando...' : 'Registrar'}</button>
          </div>
        </Modal>
      )}

      {modal === 'anular' && movimientoSel && (
        <Modal titulo="Anular Movimiento" onClose={() => setModal(false)}>
          <div className="modal-body">
            <div style={{ padding: '20px 0', textAlign: 'center' }}>
              <div style={{ fontSize: 48, marginBottom: 16 }}>⚠️</div>
              <p style={{ fontSize: 15, marginBottom: 8 }}>¿Confirma anular este movimiento?</p>
              <div style={{ padding: 16, background: '#f9fafb', borderRadius: 8, marginTop: 16 }}>
                <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 4 }}>
                  {movimientoSel.descripcion}
                </div>
                <div style={{ fontSize: 18, fontWeight: 700, color: filaTipo(movimientoSel) === 'ingreso' ? 'var(--success)' : 'var(--danger)' }}>
                  {filaTipo(movimientoSel) === 'ingreso' ? '+' : '-'}{fmt(movimientoSel.monto)}
                </div>
              </div>
              <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 16 }}>Esta acción no se puede deshacer</p>
            </div>
          </div>
          <div className="modal-footer">
            <button className="btn btn-ghost" onClick={() => setModal(false)}>Cancelar</button>
            <button className="btn btn-danger" onClick={anularMovimiento} disabled={guardando}>
              {guardando ? 'Anulando...' : 'Anular Movimiento'}
            </button>
          </div>
        </Modal>
      )}
    </AdminLayout>
  )
}
