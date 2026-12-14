import { useState, useEffect } from 'react'
import AdminLayout from '../../components/AdminLayout'
import { tarjetasApi, sociosApi, cuentasAhorroApi, cuentasCorrienteApi } from '../../services/api'

const fmt = (n) => `S/ ${Number(n || 0).toLocaleString('es-PE', { minimumFractionDigits: 2 })}`

const Modal = ({ titulo, onClose, children }) => (
  <div onClick={e => e.target === e.currentTarget && onClose()}
    style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 20 }}>
    <div style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: 540, maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 25px 50px rgba(0,0,0,0.25)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '24px 28px', borderBottom: '1px solid var(--border)' }}>
        <span style={{ fontSize: 16, fontWeight: 700 }}>{titulo}</span>
        <button onClick={onClose} style={{ fontSize: 22, color: 'var(--text-muted)', lineHeight: 1 }}>×</button>
      </div>
      {children}
    </div>
  </div>
)

const TarjetaVisual = ({ tarjeta }) => {
  const esDebito = tarjeta.tipo_tarjeta === 'DEBITO'
  return (
    <div style={{
      background: esDebito
        ? 'linear-gradient(135deg, #0f172a 0%, #1e3a5f 100%)'
        : 'linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)',
      borderRadius: 16, padding: '24px 28px', color: '#fff', position: 'relative', overflow: 'hidden',
      minHeight: 180, display: 'flex', flexDirection: 'column', justifyContent: 'space-between'
    }}>
      <div style={{ position: 'absolute', top: -20, right: -20, width: 120, height: 120, borderRadius: '50%', background: 'rgba(255,255,255,0.05)' }} />
      <div style={{ position: 'absolute', bottom: -30, right: 40, width: 80, height: 80, borderRadius: '50%', background: 'rgba(255,255,255,0.04)' }} />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div style={{ fontSize: 11, fontWeight: 700, opacity: 0.7, textTransform: 'uppercase', letterSpacing: '2px' }}>WIÑAY WANKA</div>
        <div style={{ fontSize: 13, fontWeight: 800, color: esDebito ? '#60a5fa' : '#f59e0b' }}>{tarjeta.tipo_tarjeta}</div>
      </div>
      <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: '3px', fontFamily: 'monospace' }}>{tarjeta.numero_enmascarado}</div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <div style={{ fontSize: 9, opacity: 0.6, textTransform: 'uppercase', letterSpacing: '1px' }}>Titular</div>
          <div style={{ fontSize: 13, fontWeight: 700 }}>{tarjeta.titular}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 9, opacity: 0.6, textTransform: 'uppercase', letterSpacing: '1px' }}>Vence</div>
          <div style={{ fontSize: 13, fontWeight: 700 }}>{new Date(tarjeta.fecha_vencimiento).toLocaleDateString('es-PE', { month: '2-digit', year: '2-digit' })}</div>
        </div>
      </div>
    </div>
  )
}

export default function Tarjetas() {
  const [tarjetas, setTarjetas] = useState([])
  const [socios, setSocios] = useState([])
  const [filtro, setFiltro] = useState('')
  const [cargando, setCargando] = useState(true)
  const [modal, setModal] = useState(null)
  const [nuevaTarjeta, setNuevaTarjeta] = useState(null)
  const [cuentasAhorro, setCuentasAhorro] = useState([])
  const [cuentasCorriente, setCuentasCorriente] = useState([])
  const [form, setForm] = useState({ socio_id: '', tipo_tarjeta: 'DEBITO', cuenta_id: '', tipo_cuenta: '', limite_credito: '0' })
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  const cargar = () => {
    setCargando(true)
    Promise.all([tarjetasApi.listar(), sociosApi.listar()])
      .then(([t, s]) => { setTarjetas(t.data); setSocios(s.data) })
      .finally(() => setCargando(false))
  }
  useEffect(() => { cargar() }, [])

  const cargarCuentas = async (socioId) => {
    if (!socioId) { setCuentasAhorro([]); setCuentasCorriente([]); return }
    const [a, c] = await Promise.all([
      cuentasAhorroApi.porSocio(socioId).catch(() => ({ data: [] })),
      cuentasCorrienteApi.porSocio(socioId).catch(() => ({ data: [] }))
    ])
    setCuentasAhorro(a.data.filter(x => x.estado_codigo === 'ACTIVO'))
    setCuentasCorriente(c.data.filter(x => x.estado_codigo === 'ACTIVO'))
  }

  const emitir = async () => {
    setError(''); setGuardando(true)
    if (!form.socio_id) { setError('Seleccione un socio'); setGuardando(false); return }
    if (form.tipo_tarjeta === 'DEBITO' && !form.cuenta_id) { setError('Seleccione una cuenta para la tarjeta de débito'); setGuardando(false); return }
    try {
      const r = await tarjetasApi.emitir({
        socio_id: form.socio_id,
        tipo_tarjeta: form.tipo_tarjeta,
        cuenta_id: form.cuenta_id || undefined,
        tipo_cuenta: form.tipo_cuenta || undefined,
        limite_credito: form.tipo_tarjeta === 'CREDITO' ? parseFloat(form.limite_credito) : 0
      })
      setNuevaTarjeta(r.data)
      setModal('emitida')
      cargar()
    } catch (err) {
      setError(err.response?.data?.error || 'Error al emitir tarjeta')
    } finally { setGuardando(false) }
  }

  const cambiarEstado = async (id, accion) => {
    if (!window.confirm(`¿Confirma ${accion} esta tarjeta?`)) return
    try {
      await tarjetasApi.cambiarEstado(id, { accion })
      cargar()
    } catch (err) { alert(err.response?.data?.error || 'Error') }
  }

  const filtradas = tarjetas.filter(t =>
    `${t.nombres} ${t.apellidos} ${t.codigo_socio} ${t.numero_enmascarado} ${t.titular}`.toLowerCase().includes(filtro.toLowerCase())
  )

  return (
    <AdminLayout titulo="Tarjetas" subtitulo="Emisión y gestión de tarjetas de débito y crédito">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <h2 style={{ fontSize: 22, fontWeight: 700 }}>Tarjetas Emitidas</h2>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{tarjetas.length} tarjetas en el sistema</p>
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#fff', border: '1px solid var(--border)', borderRadius: 10, padding: '8px 14px' }}>
            <span style={{ color: 'var(--text-muted)' }}>🔍</span>
            <input placeholder="Buscar por titular o socio..." value={filtro} onChange={e => setFiltro(e.target.value)}
              style={{ border: 'none', outline: 'none', fontSize: 13, width: 220, background: 'transparent' }} />
          </div>
          <button className="btn btn-primary" onClick={() => { setForm({ socio_id: '', tipo_tarjeta: 'DEBITO', cuenta_id: '', tipo_cuenta: '', limite_credito: '0' }); setError(''); setCuentasAhorro([]); setCuentasCorriente([]); setModal('emitir') }}>
            + Emitir Tarjeta
          </button>
        </div>
      </div>

      <div className="card">
        {cargando ? (
          <div style={{ padding: 60, textAlign: 'center', color: 'var(--text-muted)' }}>Cargando...</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Titular / Socio</th>
                  <th>Número</th>
                  <th>Tipo</th>
                  <th>Vencimiento</th>
                  <th>Límite / Cuenta</th>
                  <th>Estado</th>
                  <th style={{ textAlign: 'right' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtradas.length === 0 ? (
                  <tr><td colSpan={7} style={{ textAlign: 'center', padding: 50, color: 'var(--text-muted)' }}>No se encontraron tarjetas</td></tr>
                ) : filtradas.map(t => (
                  <tr key={t.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{t.titular}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{t.nombres} {t.apellidos} · {t.codigo_socio}</div>
                    </td>
                    <td><span style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: 13, letterSpacing: '1px' }}>{t.numero_enmascarado}</span></td>
                    <td>
                      <span style={{
                        padding: '3px 10px', borderRadius: 6, fontSize: 12, fontWeight: 700,
                        background: t.tipo_tarjeta === 'DEBITO' ? '#eff6ff' : '#fdf4ff',
                        color: t.tipo_tarjeta === 'DEBITO' ? '#2563eb' : '#7c3aed',
                        border: `1px solid ${t.tipo_tarjeta === 'DEBITO' ? '#dbeafe' : '#ede9fe'}`
                      }}>{t.tipo_tarjeta}</span>
                    </td>
                    <td style={{ fontSize: 13 }}>{new Date(t.fecha_vencimiento).toLocaleDateString('es-PE', { month: '2-digit', year: 'numeric' })}</td>
                    <td style={{ fontSize: 13 }}>
                      {t.tipo_tarjeta === 'CREDITO' ? fmt(t.limite_credito) : (t.tipo_cuenta || '—')}
                    </td>
                    <td>
                      <span style={{
                        padding: '3px 10px', borderRadius: 6, fontSize: 12, fontWeight: 600,
                        background: t.estado_codigo === 'ACTIVO' ? '#ecfdf5' : '#fef2f2',
                        color: t.estado_codigo === 'ACTIVO' ? '#059669' : '#dc2626',
                        border: `1px solid ${t.estado_codigo === 'ACTIVO' ? '#d1fae5' : '#fee2e2'}`
                      }}>{t.estado_codigo === 'ACTIVO' ? 'Activa' : 'Bloqueada'}</span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                        {t.estado_codigo === 'ACTIVO'
                          ? <button className="btn btn-ghost btn-sm" style={{ fontSize: 12, padding: '5px 10px', color: 'var(--warning)' }} onClick={() => cambiarEstado(t.id, 'bloquear')}>Bloquear</button>
                          : <button className="btn btn-ghost btn-sm" style={{ fontSize: 12, padding: '5px 10px', color: 'var(--accent)' }} onClick={() => cambiarEstado(t.id, 'activar')}>Activar</button>
                        }
                        <button className="btn btn-ghost btn-sm" style={{ fontSize: 12, padding: '5px 10px', color: 'var(--danger)' }} onClick={() => cambiarEstado(t.id, 'cancelar')}>Cancelar</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Emitir */}
      {modal === 'emitir' && (
        <Modal titulo="Emitir Nueva Tarjeta" onClose={() => setModal(null)}>
          <div style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 18 }}>
            {error && <div style={{ padding: 12, background: '#fef2f2', border: '1px solid #fee2e2', borderRadius: 8, color: '#dc2626', fontSize: 13 }}>{error}</div>}
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Tipo de Tarjeta</label>
              <div style={{ display: 'flex', gap: 10 }}>
                {[{ v: 'DEBITO', label: '💳 Débito' }, { v: 'CREDITO', label: '💰 Crédito' }].map(o => (
                  <button key={o.v} onClick={() => setForm(f => ({ ...f, tipo_tarjeta: o.v, cuenta_id: '', tipo_cuenta: '' }))}
                    style={{
                      flex: 1, padding: '10px', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer',
                      background: form.tipo_tarjeta === o.v ? 'var(--primary)' : '#fff',
                      color: form.tipo_tarjeta === o.v ? '#fff' : 'var(--text-secondary)',
                      border: `1px solid ${form.tipo_tarjeta === o.v ? 'var(--primary)' : 'var(--border)'}`
                    }}>{o.label}</button>
                ))}
              </div>
            </div>
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Socio Titular</label>
              <select className="form-control" style={{ width: '100%' }} value={form.socio_id}
                onChange={e => { setForm(f => ({ ...f, socio_id: e.target.value, cuenta_id: '', tipo_cuenta: '' })); cargarCuentas(e.target.value) }}>
                <option value="">Seleccionar socio...</option>
                {socios.filter(s => s.estado === 'ACTIVO' || s.estado_codigo === 'ACTIVO' || s.estado === 'activo').map(s => (
                  <option key={s.id} value={s.id}>{s.nombres} {s.apellidos} — {s.codigo}</option>
                ))}
              </select>
            </div>
            {form.tipo_tarjeta === 'DEBITO' && form.socio_id && (
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Cuenta Asociada</label>
                <select className="form-control" style={{ width: '100%' }} value={form.cuenta_id}
                  onChange={e => {
                    const opt = e.target.options[e.target.selectedIndex]
                    setForm(f => ({ ...f, cuenta_id: e.target.value, tipo_cuenta: opt.dataset.tipo || '' }))
                  }}>
                  <option value="">Seleccionar cuenta...</option>
                  {cuentasAhorro.map(c => <option key={c.id} value={c.id} data-tipo="AHORRO">Ahorro — {c.numero_cuenta} ({fmt(c.saldo)})</option>)}
                  {cuentasCorriente.map(c => <option key={c.id} value={c.id} data-tipo="CORRIENTE">Corriente — {c.numero_cuenta} ({fmt(c.saldo)})</option>)}
                </select>
                {cuentasAhorro.length === 0 && cuentasCorriente.length === 0 && (
                  <p style={{ fontSize: 12, color: 'var(--warning)', marginTop: 6 }}>Este socio no tiene cuentas activas. Debe abrir una cuenta primero.</p>
                )}
              </div>
            )}
            {form.tipo_tarjeta === 'CREDITO' && (
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Límite de Crédito (S/)</label>
                <input type="number" className="form-control" style={{ width: '100%' }} value={form.limite_credito}
                  onChange={e => setForm(f => ({ ...f, limite_credito: e.target.value }))} min="0" step="100" />
              </div>
            )}
          </div>
          <div style={{ padding: '16px 28px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button className="btn btn-ghost" onClick={() => setModal(null)}>Cancelar</button>
            <button className="btn btn-primary" onClick={emitir} disabled={guardando || !form.socio_id}>
              {guardando ? 'Emitiendo...' : 'Emitir Tarjeta'}
            </button>
          </div>
        </Modal>
      )}

      {/* Modal Tarjeta Emitida */}
      {modal === 'emitida' && nuevaTarjeta && (
        <Modal titulo="✅ Tarjeta Emitida Exitosamente" onClose={() => { setModal(null); setNuevaTarjeta(null) }}>
          <div style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 20 }}>
            <TarjetaVisual tarjeta={nuevaTarjeta} />
            <div style={{ padding: 16, background: '#fef3c7', border: '1px solid #fde68a', borderRadius: 10 }}>
              <div style={{ fontWeight: 700, color: '#92400e', marginBottom: 8 }}>⚠️ Información confidencial — Mostrar solo al titular</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <div style={{ fontSize: 11, color: '#92400e', fontWeight: 600 }}>NÚMERO COMPLETO</div>
                  <div style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: 15, letterSpacing: '2px' }}>{nuevaTarjeta.numero_tarjeta}</div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: '#92400e', fontWeight: 600 }}>CVV</div>
                  <div style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: 20 }}>{nuevaTarjeta.cvv}</div>
                </div>
              </div>
              <div style={{ marginTop: 10, fontSize: 12, color: '#92400e' }}>{nuevaTarjeta.aviso}</div>
            </div>
          </div>
          <div style={{ padding: '16px 28px', borderTop: '1px solid var(--border)', textAlign: 'right' }}>
            <button className="btn btn-primary" onClick={() => { setModal(null); setNuevaTarjeta(null) }}>Entendido, cerrar</button>
          </div>
        </Modal>
      )}
    </AdminLayout>
  )
}
