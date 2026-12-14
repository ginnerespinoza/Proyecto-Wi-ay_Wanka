import { useState, useEffect } from 'react'
import AdminLayout from '../../components/AdminLayout'
import { ahorroKidsApi, sociosApi } from '../../services/api'
import { nombreSocio, socioActivo } from '../../utils/finanzas'

const fmt = (n) => `S/ ${Number(n || 0).toLocaleString('es-PE', { minimumFractionDigits: 2 })}`

const Modal = ({ titulo, onClose, children, wide }) => (
  <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
    <div className="modal" style={wide ? { maxWidth: 680 } : {}}>
      <div className="modal-header">
        <span className="modal-title">{titulo}</span>
        <button onClick={onClose} style={{ color: 'var(--text-muted)', fontSize: 20 }}>×</button>
      </div>
      {children}
    </div>
  </div>
)

export default function AhorroKids() {
  const [ahorros, setAhorros] = useState([])
  const [socios, setSocios] = useState([])
  const [cargando, setCargando] = useState(true)
  const [modal, setModal] = useState(null)
  const [seleccionado, setSeleccionado] = useState(null)
  const [historial, setHistorial] = useState([])
  const [form, setForm] = useState({ socio_id: '', nombre_menor: '', fecha_nacimiento: '' })
  const [depForm, setDepForm] = useState({ monto: '', descripcion: '', fecha: new Date().toISOString().split('T')[0] })
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  const cargar = () => {
    Promise.all([ahorroKidsApi.listar(), sociosApi.listar()])
      .then(([a, s]) => { setAhorros(a.data); setSocios(s.data) })
      .finally(() => setCargando(false))
  }
  useEffect(() => { cargar() }, [])

  const verHistorial = async (a) => {
    setSeleccionado(a)
    const r = await ahorroKidsApi.historial(a.id)
    setHistorial(r.data)
    setModal('historial')
  }

  const crear = async () => {
    setError(''); setGuardando(true)
    try {
      await ahorroKidsApi.crear(form)
      setModal(null); cargar()
    } catch (err) {
      setError(err.response?.data?.error || 'Error al crear cuenta')
    } finally { setGuardando(false) }
  }

  const depositar = async () => {
    setError(''); setGuardando(true)
    try {
      await ahorroKidsApi.depositar(seleccionado.id, depForm)
      const r = await ahorroKidsApi.historial(seleccionado.id)
      setHistorial(r.data)
      cargar()
      setDepForm({ monto: '', descripcion: '', fecha: new Date().toISOString().split('T')[0] })
    } catch (err) {
      setError(err.response?.data?.error || 'Error al depositar')
    } finally { setGuardando(false) }
  }

  return (
    <AdminLayout titulo="Ahorro Kids" subtitulo="Gestión de cuentas de ahorro para menores de edad">
      <div className="page-header" style={{ marginBottom: 32 }}>
        <div>
          <h2 className="page-header-title" style={{ fontSize: 24 }}>Ahorro Kids</h2>
          <p className="page-header-sub">{ahorros.length} cuentas de ahorro infantil activas</p>
        </div>
        <button className="btn btn-primary" onClick={() => { setForm({ socio_id: '', nombre_menor: '', fecha_nacimiento: '' }); setError(''); setModal('crear') }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ width: 18, height: 18 }}><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Nueva Cuenta
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 24 }}>
        {cargando ? <div className="spinner" style={{ gridColumn: '1/-1' }} /> : ahorros.map(a => (
          <div key={a.id} className="card" style={{ border: 'none', boxShadow: 'var(--shadow-md)', position: 'relative', overflow: 'hidden' }}>
            <div style={{ 
              position: 'absolute', 
              top: 0, 
              right: 0, 
              width: '100px', 
              height: '100px', 
              background: 'radial-gradient(circle, var(--accent) 0%, transparent 70%)', 
              opacity: 0.05,
              zIndex: 0
            }}></div>
            
            <div style={{ padding: '28px 28px 20px', position: 'relative', zIndex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
                <div style={{ width: 48, height: 48, borderRadius: 14, background: 'var(--bg)', display: 'flex', alignItems: 'center', justify: 'center', color: 'var(--accent)' }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ width: 24, height: 24 }}><path d="M19 5c-1.5 0-2.8 1.4-3 2-3.5-1.5-11-.3-11 5 0 1.8 0 3 2 4.5V20h4v-2h3v2h4v-4c1-.8 1.7-2.2 2-3.5 1.3-.4 2-1.7 2-3C22 6.5 21 5 19 5z"/></svg>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px' }}>Saldo Disponible</div>
                  <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--primary)', letterSpacing: '-0.5px' }}>{fmt(a.saldo)}</div>
                </div>
              </div>
              
              <div>
                <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)' }}>{a.nombre_menor}</div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ width: 14, height: 14 }}><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                  Titular: {a.nombre_socio} {a.apellido_socio}
                </div>
              </div>
            </div>
            
            <div style={{ padding: '20px 28px 28px', display: 'flex', gap: 12, background: 'var(--bg-card)', borderTop: '1px solid var(--border-light)', position: 'relative', zIndex: 1 }}>
              <button className="btn btn-ghost" style={{ flex: 1, justifyContent: 'center', borderRadius: 10 }} onClick={() => verHistorial(a)}>Movimientos</button>
              <button className="btn btn-primary" style={{ flex: 1, justifyContent: 'center', borderRadius: 10 }} onClick={() => { setSeleccionado(a); setDepForm({ monto: '', descripcion: '', fecha: new Date().toISOString().split('T')[0] }); setError(''); setModal('depositar') }}>Depositar</button>
            </div>
          </div>
        ))}
        {!cargando && ahorros.length === 0 && (
          <div className="empty-state" style={{ gridColumn: '1/-1', padding: '100px 0' }}>
            <div style={{ width: 80, height: 80, borderRadius: '50%', background: 'var(--bg)', display: 'flex', alignItems: 'center', justify: 'center', margin: '0 auto 24px', color: 'var(--text-muted)' }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ width: 40, height: 40 }}><path d="M19 5c-1.5 0-2.8 1.4-3 2-3.5-1.5-11-.3-11 5 0 1.8 0 3 2 4.5V20h4v-2h3v2h4v-4c1-.8 1.7-2.2 2-3.5 1.3-.4 2-1.7 2-3C22 6.5 21 5 19 5z"/></svg>
            </div>
            <p style={{ fontSize: 16, fontWeight: 500 }}>No se han aperturado cuentas infantiles</p>
            <button className="btn btn-ghost" style={{ marginTop: 16 }} onClick={() => setModal('crear')}>Abrir primera cuenta</button>
          </div>
        )}
      </div>

      {modal === 'crear' && (
        <Modal titulo="Apertura Cuenta Ahorro Kids" onClose={() => setModal(null)}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {error && <div className="alert alert-danger" style={{ borderRadius: 12 }}>{error}</div>}
            
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Socio Responsable (Padre/Tutor)</label>
              <select className="form-control" value={form.socio_id} onChange={e => setForm(f => ({ ...f, socio_id: e.target.value }))} style={{ borderRadius: 12 }}>
                <option value="">Identificar socio titular...</option>
                {socios.filter(s => socioActivo(s)).map(s => <option key={s.id} value={s.id}>{nombreSocio(s)} — {s.codigo}</option>)}
              </select>
            </div>

            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Nombre Completo del Menor</label>
              <input className="form-control" value={form.nombre_menor} onChange={e => setForm(f => ({ ...f, nombre_menor: e.target.value }))} placeholder="Nombres y Apellidos" style={{ borderRadius: 12 }} />
            </div>

            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Fecha de Nacimiento</label>
              <input type="date" className="form-control" value={form.fecha_nacimiento} onChange={e => setForm(f => ({ ...f, fecha_nacimiento: e.target.value }))} style={{ borderRadius: 12 }} />
            </div>
          </div>
          <div className="modal-footer" style={{ borderTop: '1px solid var(--border-light)', padding: '24px 32px' }}>
            <button className="btn btn-ghost" onClick={() => setModal(null)} style={{ padding: '12px 24px' }}>Cancelar</button>
            <button className="btn btn-primary" onClick={crear} disabled={guardando || !form.socio_id || !form.nombre_menor} style={{ padding: '12px 32px' }}>
              {guardando ? 'Procesando...' : 'Aperturar Cuenta'}
            </button>
          </div>
        </Modal>
      )}

      {modal === 'depositar' && seleccionado && (
        <Modal titulo={`Depósito — ${seleccionado.nombre_menor}`} onClose={() => setModal(null)}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            {error && <div className="alert alert-danger" style={{ borderRadius: 12 }}>{error}</div>}
            
            <div style={{ background: 'var(--primary)', borderRadius: 16, padding: '24px', color: '#fff', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 11, opacity: 0.7, textTransform: 'uppercase', fontWeight: 700, letterSpacing: '1px' }}>Saldo en Cuenta</div>
                <div style={{ fontSize: 28, fontWeight: 800 }}>{fmt(seleccionado.saldo)}</div>
              </div>
              <div style={{ width: 48, height: 48, borderRadius: 12, background: 'rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justify: 'center' }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ width: 24, height: 24 }}><path d="M12 5v14M5 12h14"/></svg>
              </div>
            </div>

            <div className="form-grid-2">
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Monto a Ingresar (S/)</label>
                <input type="number" className="form-control" value={depForm.monto} onChange={e => setDepForm(f => ({ ...f, monto: e.target.value }))} min="1" step="0.01" style={{ borderRadius: 12, fontWeight: 700, fontSize: 18 }} />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Fecha de Operación</label>
                <input type="date" className="form-control" value={depForm.fecha} onChange={e => setDepForm(f => ({ ...f, fecha: e.target.value }))} style={{ borderRadius: 12 }} />
              </div>
            </div>

            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Concepto / Glosa</label>
              <input className="form-control" value={depForm.descripcion} onChange={e => setDepForm(f => ({ ...f, descripcion: e.target.value }))} placeholder="Ej. Ahorro mensual, Regalo de cumpleaños..." style={{ borderRadius: 12 }} />
            </div>
          </div>
          <div className="modal-footer" style={{ borderTop: '1px solid var(--border-light)', padding: '24px 32px' }}>
            <button className="btn btn-ghost" onClick={() => setModal(null)} style={{ padding: '12px 24px' }}>Cancelar</button>
            <button className="btn btn-primary" onClick={depositar} disabled={guardando || !depForm.monto || !String(depForm.descripcion || '').trim()} style={{ padding: '12px 32px' }}>
              {guardando ? 'Ejecutando...' : 'Confirmar Depósito'}
            </button>
          </div>
        </Modal>
      )}

      {modal === 'historial' && seleccionado && (
        <Modal titulo={`Estado de Cuenta — ${seleccionado.nombre_menor}`} onClose={() => setModal(null)} wide>
          <div className="modal-body" style={{ padding: 0 }}>
            <div style={{ padding: '24px 32px', background: 'var(--bg)', borderBottom: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>SOCIO TITULAR</div>
                <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--primary)' }}>{seleccionado.nombre_socio} {seleccionado.apellido_socio}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>SALDO CONSOLIDADO</div>
                <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--accent)' }}>{fmt(seleccionado.saldo)}</div>
              </div>
            </div>
            <div className="table-wrap" style={{ maxHeight: 400 }}>
              <table style={{ borderCollapse: 'separate', borderSpacing: '0' }}>
                <thead>
                  <tr>
                    <th style={{ paddingLeft: 32 }}>Fecha</th>
                    <th>Tipo de Movimiento</th>
                    <th>Monto Operado</th>
                    <th style={{ paddingRight: 32 }}>Descripción / Glosa</th>
                  </tr>
                </thead>
                <tbody>
                  {historial.length === 0
                    ? <tr><td colSpan={4} style={{ textAlign: 'center', padding: 60, color: 'var(--text-muted)' }}>No se registran movimientos en esta cuenta</td></tr>
                    : historial.map(h => (
                      <tr key={h.id}>
                        <td style={{ paddingLeft: 32 }}>{new Date(h.fecha).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                        <td>
                          {String(h.tipo_codigo || '').toUpperCase() === 'DEPOSITO'
                            ? <span className="badge badge-success" style={{ borderRadius: 20 }}>● Depósito</span>
                            : <span className="badge badge-danger" style={{ borderRadius: 20 }}>● Retiro</span>}
                        </td>
                        <td className="font-bold" style={{ color: String(h.tipo_codigo || '').toUpperCase() === 'DEPOSITO' ? 'var(--accent)' : 'var(--danger)', fontSize: 15 }}>
                          {String(h.tipo_codigo || '').toUpperCase() === 'DEPOSITO' ? '+' : '-'}{fmt(h.monto)}
                        </td>
                        <td style={{ paddingRight: 32, color: 'var(--text-secondary)', fontSize: 13 }}>{h.descripcion || '—'}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="modal-footer" style={{ padding: '24px 32px' }}>
            <button className="btn btn-ghost" onClick={() => setModal(null)} style={{ padding: '12px 32px' }}>Cerrar Historial</button>
          </div>
        </Modal>
      )}
    </AdminLayout>
  )
}
