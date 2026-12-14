import { useState, useEffect } from 'react'
import AdminLayout from '../../components/AdminLayout'
import { cuentasAhorroApi, cuentasCorrienteApi, sociosApi } from '../../services/api'
import { Icons } from '../../components/Icons'

const fmt = (n) => `S/ ${Number(n || 0).toLocaleString('es-PE', { minimumFractionDigits: 2 })}`

const Modal = ({ titulo, onClose, children, wide }) => (
  <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}
    style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 20 }}>
    <div style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: wide ? 700 : 520, maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 25px 50px rgba(0,0,0,0.25)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '24px 28px', borderBottom: '1px solid var(--border)' }}>
        <span style={{ fontSize: 16, fontWeight: 700 }}>{titulo}</span>
        <button onClick={onClose} style={{ fontSize: 22, color: 'var(--text-muted)', lineHeight: 1 }}>×</button>
      </div>
      {children}
    </div>
  </div>
)

const EstadoBadge = ({ estado }) => {
  const e = String(estado || '').toUpperCase()
  if (e === 'ACTIVO') return <span style={{ padding: '3px 10px', borderRadius: 6, fontSize: 12, fontWeight: 600, background: '#ecfdf5', color: '#059669', border: '1px solid #d1fae5' }}>Activa</span>
  if (e === 'BLOQUEADA') return <span style={{ padding: '3px 10px', borderRadius: 6, fontSize: 12, fontWeight: 600, background: '#fffbeb', color: '#d97706', border: '1px solid #fde68a' }}>Bloqueada</span>
  return <span style={{ padding: '3px 10px', borderRadius: 6, fontSize: 12, fontWeight: 600, background: '#fef2f2', color: '#dc2626', border: '1px solid #fee2e2' }}>Cerrada</span>
}

export default function Cuentas() {
  const [tab, setTab] = useState('ahorro')
  const [cuentas, setCuentas] = useState([])
  const [socios, setSocios] = useState([])
  const [filtro, setFiltro] = useState('')
  const [cargando, setCargando] = useState(true)
  const [modal, setModal] = useState(null)
  const [seleccionada, setSeleccionada] = useState(null)
  const [extracto, setExtracto] = useState([])
  const [form, setForm] = useState({ socio_id: '', tipo: 'AHORRO', limite_sobregiro: '0', observaciones: '' })
  const [opForm, setOpForm] = useState({ monto: '', descripcion: '', canal: 'OFICINA' })
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  const api = tab === 'ahorro' ? cuentasAhorroApi : cuentasCorrienteApi

  const cargar = () => {
    setCargando(true)
    Promise.all([api.listar(), sociosApi.listar()])
      .then(([c, s]) => { setCuentas(c.data); setSocios(s.data) })
      .finally(() => setCargando(false))
  }

  useEffect(() => { cargar() }, [tab])

  const verExtracto = async (cuenta) => {
    setSeleccionada(cuenta)
    const r = await api.extracto(cuenta.id, { limit: 30 })
    setExtracto(r.data)
    setModal('extracto')
  }

  const abrirOperacion = (cuenta, tipo) => {
    setSeleccionada(cuenta)
    setOpForm({ monto: '', descripcion: tipo === 'depositar' ? 'Depósito en ventanilla' : 'Retiro en ventanilla', canal: 'OFICINA' })
    setError('')
    setModal(tipo)
  }

  const ejecutarOperacion = async () => {
    setError(''); setGuardando(true)
    const m = parseFloat(opForm.monto)
    if (!m || m <= 0) { setError('Ingrese un monto válido'); setGuardando(false); return }
    if (!opForm.descripcion.trim()) { setError('La descripción es obligatoria'); setGuardando(false); return }
    try {
      if (modal === 'depositar') await api.depositar(seleccionada.id, opForm)
      else await api.retirar(seleccionada.id, opForm)
      setModal(null)
      cargar()
    } catch (err) {
      setError(err.response?.data?.error || 'Error al procesar operación')
    } finally { setGuardando(false) }
  }

  const crearCuenta = async () => {
    setError(''); setGuardando(true)
    if (!form.socio_id) { setError('Seleccione un socio'); setGuardando(false); return }
    try {
      if (tab === 'ahorro') await cuentasAhorroApi.crear({ socio_id: form.socio_id, tipo: form.tipo, observaciones: form.observaciones })
      else await cuentasCorrienteApi.crear({ socio_id: form.socio_id, limite_sobregiro: form.limite_sobregiro, observaciones: form.observaciones })
      setModal(null)
      cargar()
    } catch (err) {
      setError(err.response?.data?.error || 'Error al crear cuenta')
    } finally { setGuardando(false) }
  }

  const cambiarEstado = async (cuenta, accion) => {
    if (!window.confirm(`¿Confirma ${accion} esta cuenta?`)) return
    try {
      await api.cambiarEstado(cuenta.id, { accion })
      cargar()
    } catch (err) {
      alert(err.response?.data?.error || 'Error')
    }
  }

  const filtradas = cuentas.filter(c =>
    `${c.nombres} ${c.apellidos} ${c.codigo_socio} ${c.numero_cuenta}`.toLowerCase().includes(filtro.toLowerCase())
  )

  return (
    <AdminLayout titulo="Cuentas Bancarias" subtitulo="Gestión de cuentas de ahorro y corriente">
      {/* Tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 24 }}>
        {[{ key: 'ahorro', label: 'Cuentas de Ahorro', icon: 'Bank' }, { key: 'corriente', label: 'Cuentas Corriente', icon: 'CreditCard' }].map(t => {
          const IconComponent = Icons[t.icon]
          return (
            <button key={t.key} onClick={() => { setTab(t.key); setFiltro('') }}
              style={{
              padding: '10px 20px', borderRadius: 10, fontSize: 13, fontWeight: 600, cursor: 'pointer',
              background: tab === t.key ? 'var(--primary)' : '#fff',
              color: tab === t.key ? '#fff' : 'var(--text-secondary)',
              border: `1px solid ${tab === t.key ? 'var(--primary)' : 'var(--border)'}`,
              boxShadow: tab === t.key ? '0 4px 12px rgba(15,23,42,0.15)' : 'none',
              display: 'flex', alignItems: 'center', gap: '8px'
            }}>
              <IconComponent size={16} color={tab === t.key ? '#fff' : 'var(--text-secondary)'} />
              {t.label}
            </button>
          )
        })}
      </div>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <h2 style={{ fontSize: 22, fontWeight: 700 }}>{tab === 'ahorro' ? 'Cuentas de Ahorro' : 'Cuentas Corriente'}</h2>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{cuentas.length} cuentas registradas</p>
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#fff', border: '1px solid var(--border)', borderRadius: 10, padding: '8px 14px' }}>
            <span style={{ color: 'var(--text-muted)', fontSize: 14 }}>🔍</span>
            <input placeholder="Buscar por socio o número..." value={filtro} onChange={e => setFiltro(e.target.value)}
              style={{ border: 'none', outline: 'none', fontSize: 13, width: 240, background: 'transparent' }} />
          </div>
          <button className="btn btn-primary" onClick={() => { setForm({ socio_id: '', tipo: 'AHORRO', limite_sobregiro: '0', observaciones: '' }); setError(''); setModal('crear') }}>
            + Nueva Cuenta
          </button>
        </div>
      </div>

      {/* Tabla */}
      <div className="card">
        {cargando ? (
          <div style={{ padding: 60, textAlign: 'center', color: 'var(--text-muted)' }}>Cargando...</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>N° Cuenta</th>
                  <th>Titular</th>
                  {tab === 'ahorro' && <th>Tipo</th>}
                  <th>Saldo</th>
                  {tab === 'corriente' && <th>Límite Sobregiro</th>}
                  <th>Apertura</th>
                  <th>Estado</th>
                  <th style={{ textAlign: 'right' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtradas.length === 0 ? (
                  <tr><td colSpan={8} style={{ textAlign: 'center', padding: 50, color: 'var(--text-muted)' }}>No se encontraron cuentas</td></tr>
                ) : filtradas.map(c => (
                  <tr key={c.id}>
                    <td><span style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: 13, color: 'var(--primary)' }}>{c.numero_cuenta}</span></td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{c.nombres} {c.apellidos}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{c.codigo_socio}</div>
                    </td>
                    {tab === 'ahorro' && <td><span style={{ padding: '2px 8px', borderRadius: 4, fontSize: 11, fontWeight: 600, background: '#eff6ff', color: '#2563eb' }}>{c.tipo}</span></td>}
                    <td style={{ fontWeight: 700, color: 'var(--accent)', fontSize: 15 }}>{fmt(c.saldo)}</td>
                    {tab === 'corriente' && <td>{fmt(c.limite_sobregiro)}</td>}
                    <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{c.fecha_apertura ? new Date(c.fecha_apertura).toLocaleDateString('es-PE') : '—'}</td>
                    <td><EstadoBadge estado={c.estado_codigo} /></td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                        <button className="btn btn-ghost btn-sm" style={{ fontSize: 12, padding: '5px 10px' }} onClick={() => verExtracto(c)}>Extracto</button>
                        {c.estado_codigo === 'ACTIVO' && <>
                          <button className="btn btn-primary btn-sm" style={{ fontSize: 12, padding: '5px 10px', background: 'var(--accent)' }} onClick={() => abrirOperacion(c, 'depositar')}>Depositar</button>
                          <button className="btn btn-ghost btn-sm" style={{ fontSize: 12, padding: '5px 10px' }} onClick={() => abrirOperacion(c, 'retirar')}>Retirar</button>
                          <button className="btn btn-ghost btn-sm" style={{ fontSize: 12, padding: '5px 10px', color: 'var(--warning)' }} onClick={() => cambiarEstado(c, 'bloquear')}>Bloquear</button>
                        </>}
                        {c.estado_codigo === 'BLOQUEADA' && (
                          <button className="btn btn-ghost btn-sm" style={{ fontSize: 12, padding: '5px 10px', color: 'var(--accent)' }} onClick={() => cambiarEstado(c, 'activar')}>Activar</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Crear */}
      {modal === 'crear' && (
        <Modal titulo={`Abrir ${tab === 'ahorro' ? 'Cuenta de Ahorro' : 'Cuenta Corriente'}`} onClose={() => setModal(null)}>
          <div style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 18 }}>
            {error && <div style={{ padding: 12, background: '#fef2f2', border: '1px solid #fee2e2', borderRadius: 8, color: '#dc2626', fontSize: 13 }}>{error}</div>}
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Socio Titular</label>
              <select className="form-control" style={{ width: '100%' }} value={form.socio_id} onChange={e => setForm(f => ({ ...f, socio_id: e.target.value }))}>
                <option value="">Seleccionar socio...</option>
                {socios.filter(s => s.estado === 'ACTIVO' || s.estado_codigo === 'ACTIVO' || s.estado === 'activo').map(s => (
                  <option key={s.id} value={s.id}>{s.nombres} {s.apellidos} — {s.codigo}</option>
                ))}
              </select>
            </div>
            {tab === 'ahorro' && (
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Tipo de Cuenta</label>
                <select className="form-control" style={{ width: '100%' }} value={form.tipo} onChange={e => setForm(f => ({ ...f, tipo: e.target.value }))}>
                  <option value="AHORRO">Ahorro</option>
                  <option value="PLAZO_FIJO">Plazo Fijo</option>
                </select>
              </div>
            )}
            {tab === 'corriente' && (
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Límite de Sobregiro (S/)</label>
                <input type="number" className="form-control" style={{ width: '100%' }} value={form.limite_sobregiro}
                  onChange={e => setForm(f => ({ ...f, limite_sobregiro: e.target.value }))} min="0" step="100" />
              </div>
            )}
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Observaciones</label>
              <textarea className="form-control" style={{ width: '100%', resize: 'none' }} rows={2}
                value={form.observaciones} onChange={e => setForm(f => ({ ...f, observaciones: e.target.value }))}
                placeholder="Opcional..." />
            </div>
          </div>
          <div style={{ padding: '16px 28px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button className="btn btn-ghost" onClick={() => setModal(null)}>Cancelar</button>
            <button className="btn btn-primary" onClick={crearCuenta} disabled={guardando || !form.socio_id}>
              {guardando ? 'Procesando...' : 'Abrir Cuenta'}
            </button>
          </div>
        </Modal>
      )}

      {/* Modal Depositar / Retirar */}
      {(modal === 'depositar' || modal === 'retirar') && seleccionada && (
        <Modal titulo={`${modal === 'depositar' ? 'Depositar en' : 'Retirar de'} cuenta ${seleccionada.numero_cuenta}`} onClose={() => setModal(null)}>
          <div style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 18 }}>
            {error && <div style={{ padding: 12, background: '#fef2f2', border: '1px solid #fee2e2', borderRadius: 8, color: '#dc2626', fontSize: 13 }}>{error}</div>}
            <div style={{ padding: 16, background: 'var(--bg)', borderRadius: 10, display: 'flex', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>TITULAR</div>
                <div style={{ fontWeight: 700 }}>{seleccionada.nombres} {seleccionada.apellidos}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>SALDO ACTUAL</div>
                <div style={{ fontWeight: 800, fontSize: 18, color: 'var(--accent)' }}>{fmt(seleccionada.saldo)}</div>
              </div>
            </div>
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Monto (S/)</label>
              <input type="number" className="form-control" style={{ width: '100%', fontSize: 18, fontWeight: 700 }}
                value={opForm.monto} onChange={e => setOpForm(f => ({ ...f, monto: e.target.value }))} min="0.01" step="0.01" autoFocus />
            </div>
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Descripción / Glosa</label>
              <input className="form-control" style={{ width: '100%' }} value={opForm.descripcion}
                onChange={e => setOpForm(f => ({ ...f, descripcion: e.target.value }))} />
            </div>
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Canal</label>
              <select className="form-control" style={{ width: '100%' }} value={opForm.canal} onChange={e => setOpForm(f => ({ ...f, canal: e.target.value }))}>
                <option value="OFICINA">Oficina / Ventanilla</option>
                <option value="PORTAL_WEB">Portal Web</option>
                <option value="CAJERO">Cajero Automático</option>
              </select>
            </div>
          </div>
          <div style={{ padding: '16px 28px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button className="btn btn-ghost" onClick={() => setModal(null)}>Cancelar</button>
            <button className="btn btn-primary" onClick={ejecutarOperacion} disabled={guardando || !opForm.monto}
              style={{ background: modal === 'depositar' ? 'var(--accent)' : 'var(--danger)' }}>
              {guardando ? 'Procesando...' : modal === 'depositar' ? 'Confirmar Depósito' : 'Confirmar Retiro'}
            </button>
          </div>
        </Modal>
      )}

      {/* Modal Extracto */}
      {modal === 'extracto' && seleccionada && (
        <Modal titulo={`Extracto — ${seleccionada.numero_cuenta}`} onClose={() => setModal(null)} wide>
          <div style={{ padding: '16px 28px 0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 16px', background: 'var(--bg)', borderRadius: 10, marginBottom: 16 }}>
              <div><span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>TITULAR: </span><span style={{ fontWeight: 700 }}>{seleccionada.nombres} {seleccionada.apellidos}</span></div>
              <div><span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>SALDO: </span><span style={{ fontWeight: 800, color: 'var(--accent)' }}>{fmt(seleccionada.saldo)}</span></div>
            </div>
          </div>
          <div style={{ maxHeight: 400, overflowY: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: 'var(--bg)' }}>
                  {['Fecha', 'Tipo', 'Descripción', 'Monto', 'Saldo Posterior'].map(h => (
                    <th key={h} style={{ padding: '10px 16px', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', textAlign: 'left', borderBottom: '1px solid var(--border)' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {extracto.length === 0 ? (
                  <tr><td colSpan={5} style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>Sin movimientos registrados</td></tr>
                ) : extracto.map(m => {
                  const esIngreso = ['DEPOSITO', 'INGRESO'].includes(m.tipo_movimiento)
                  return (
                    <tr key={m.id} style={{ borderBottom: '1px solid var(--border-light)' }}>
                      <td style={{ padding: '10px 16px', fontSize: 12 }}>{new Date(m.creado_en).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                      <td style={{ padding: '10px 16px' }}>
                        <span style={{ padding: '2px 8px', borderRadius: 4, fontSize: 11, fontWeight: 600, background: esIngreso ? '#ecfdf5' : '#fef2f2', color: esIngreso ? '#059669' : '#dc2626' }}>
                          {m.tipo_movimiento_nombre}
                        </span>
                      </td>
                      <td style={{ padding: '10px 16px', fontSize: 12, color: 'var(--text-secondary)', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.descripcion}</td>
                      <td style={{ padding: '10px 16px', fontWeight: 700, color: esIngreso ? 'var(--accent)' : 'var(--danger)' }}>
                        {esIngreso ? '+' : '-'}{fmt(m.monto)}
                      </td>
                      <td style={{ padding: '10px 16px', fontWeight: 600 }}>{fmt(m.saldo_posterior)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <div style={{ padding: '16px 28px', borderTop: '1px solid var(--border)', textAlign: 'right' }}>
            <button className="btn btn-ghost" onClick={() => setModal(null)}>Cerrar</button>
          </div>
        </Modal>
      )}
    </AdminLayout>
  )
}
