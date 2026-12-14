import { useState, useEffect } from 'react'
import AdminLayout from '../../components/AdminLayout'
import { transferenciasApi } from '../../services/api'

const fmt = (n) => `S/ ${Number(n || 0).toLocaleString('es-PE', { minimumFractionDigits: 2 })}`

const ESTADOS = {
  COMPLETADA: { bg: '#ecfdf5', color: '#059669', border: '#d1fae5', label: 'Completada' },
  REVERTIDA:  { bg: '#fef2f2', color: '#dc2626', border: '#fee2e2', label: 'Revertida' },
  PENDIENTE:  { bg: '#fffbeb', color: '#d97706', border: '#fde68a', label: 'Pendiente' },
}

const EstadoBadge = ({ estado }) => {
  const cfg = ESTADOS[estado] || { bg: '#f1f5f9', color: '#64748b', border: '#e2e8f0', label: estado }
  return <span style={{ padding: '3px 10px', borderRadius: 6, fontSize: 12, fontWeight: 600, background: cfg.bg, color: cfg.color, border: `1px solid ${cfg.border}` }}>{cfg.label}</span>
}

const Modal = ({ titulo, onClose, children, wide }) => (
  <div onClick={e => e.target === e.currentTarget && onClose()}
    style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 20 }}>
    <div style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: wide ? 680 : 560, maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 25px 50px rgba(0,0,0,0.25)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '24px 28px', borderBottom: '1px solid var(--border)' }}>
        <span style={{ fontSize: 16, fontWeight: 700 }}>{titulo}</span>
        <button onClick={onClose} style={{ fontSize: 22, color: 'var(--text-muted)', lineHeight: 1 }}>×</button>
      </div>
      {children}
    </div>
  </div>
)

const FILTROS_ESTADO = [
  { key: '', label: 'Todas' },
  { key: 'COMPLETADA', label: 'Completadas' },
  { key: 'REVERTIDA', label: 'Revertidas' },
  { key: 'PENDIENTE', label: 'Pendientes' },
]

export default function Transferencias() {
  const [historial, setHistorial] = useState([])
  const [cargando, setCargando] = useState(true)
  const [modal, setModal] = useState(null)
  const [detalle, setDetalle] = useState(null)
  const [resultado, setResultado] = useState(null)
  const [form, setForm] = useState({
    cuenta_origen_id: '', tipo_origen: '',
    num_destino: '', cuenta_destino_id: '', tipo_destino: '', titular_destino: '',
    monto: '', descripcion: ''
  })
  const [buscando, setBuscando] = useState(false)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [guardandoEstado, setGuardandoEstado] = useState(false)
  const [confirmAction, setConfirmAction] = useState(null)
  const [filtroEstado, setFiltroEstado] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [filtros, setFiltros] = useState({ desde: '', hasta: '' })

  const cargar = () => {
    setCargando(true)
    const params = { ...filtros, limit: 200 }
    if (filtroEstado) params.estado = filtroEstado
    transferenciasApi.historial(params).then(r => {
      let data = r.data
      if (busqueda.trim()) {
        const q = busqueda.trim().toLowerCase()
        data = data.filter(t =>
          (t.titular_origen || '').toLowerCase().includes(q) ||
          (t.titular_destino || '').toLowerCase().includes(q) ||
          (t.referencia || '').toLowerCase().includes(q) ||
          (t.num_origen || '').includes(q) ||
          (t.num_destino || '').includes(q)
        )
      }
      setHistorial(data)
    }).finally(() => setCargando(false))
  }
  useEffect(() => { cargar() }, [filtroEstado])

  useEffect(() => {
    if (!busqueda && !filtroEstado) cargar()
  }, [busqueda])

  const buscarCuentaOrigen = async () => {
    if (!form.num_origen?.trim()) return
    setBuscando(true)
    try {
      const r = await transferenciasApi.buscarCuenta(form.num_origen)
      setForm(f => ({ ...f, cuenta_origen_id: r.data.id, tipo_origen: r.data.tipo, titular_origen: r.data.titular }))
    } catch {
      setError('Cuenta origen no encontrada')
    } finally { setBuscando(false) }
  }

  const buscarCuentaDestino = async () => {
    if (!form.num_destino?.trim()) return
    setBuscando(true)
    setError('')
    try {
      const r = await transferenciasApi.buscarCuenta(form.num_destino)
      setForm(f => ({ ...f, cuenta_destino_id: r.data.id, tipo_destino: r.data.tipo, titular_destino: r.data.titular }))
    } catch {
      setError('Cuenta destino no encontrada')
      setForm(f => ({ ...f, cuenta_destino_id: '', tipo_destino: '', titular_destino: '' }))
    } finally { setBuscando(false) }
  }

  const transferir = async () => {
    setError(''); setGuardando(true)
    if (!form.cuenta_origen_id) { setError('Ingrese y verifique la cuenta origen'); setGuardando(false); return }
    if (!form.cuenta_destino_id) { setError('Ingrese y verifique la cuenta destino'); setGuardando(false); return }
    const m = parseFloat(form.monto)
    if (!m || m <= 0) { setError('Ingrese un monto válido'); setGuardando(false); return }
    if (!form.descripcion.trim()) { setError('La descripción es obligatoria'); setGuardando(false); return }
    try {
      const r = await transferenciasApi.transferir({
        cuenta_origen_id: form.cuenta_origen_id,
        tipo_origen: form.tipo_origen,
        cuenta_destino_id: form.cuenta_destino_id,
        tipo_destino: form.tipo_destino,
        monto: m,
        descripcion: form.descripcion
      })
      setResultado(r.data)
      setModal('resultado')
      cargar()
    } catch (err) {
      setError(err.response?.data?.error || 'Error al realizar transferencia')
    } finally { setGuardando(false) }
  }

  const ejecutarCambioEstado = async () => {
    if (!confirmAction) return
    setGuardandoEstado(true); setError(''); setMensaje('')
    try {
      await transferenciasApi.actualizarEstado(confirmAction.id, { estado: confirmAction.estado })
      const label = confirmAction.estado === 'REVERTIDA' ? 'revertida' : 'marcada como fallida'
      setMensaje(`Transferencia ${label} exitosamente`)
      setConfirmAction(null)
      setModal(null); setDetalle(null)
      cargar()
      setTimeout(() => setMensaje(''), 5000)
    } catch (err) {
      setError(err.response?.data?.error || 'Error al actualizar estado')
      setConfirmAction(null)
    } finally { setGuardandoEstado(false) }
  }

  const abrirDetalle = async (t) => {
    try {
      const r = await transferenciasApi.obtener(t.id)
      setDetalle(r.data)
      setModal('detalle')
    } catch {
      setError('Error al cargar detalle')
    }
  }

  return (
    <AdminLayout titulo="Transferencias" subtitulo="Movimientos entre cuentas del sistema">
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 style={{ fontSize: 22, fontWeight: 700 }}>Historial de Transferencias</h2>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{historial.length} operaciones registradas</p>
        </div>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <div style={{ position: 'relative' }}>
            <input
              style={{ padding: '8px 12px 8px 32px', border: '1px solid var(--border)', borderRadius: 8, fontSize: 13, width: 200 }}
              placeholder="Buscar titular o ref..."
              value={busqueda} onChange={e => setBusqueda(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && cargar()}
            />
            <span style={{ position: 'absolute', left: 10, top: 8, fontSize: 14, color: 'var(--text-muted)' }}>🔍</span>
          </div>
          <input type="date" style={{ padding: '8px 12px', border: '1px solid var(--border)', borderRadius: 8, fontSize: 13 }}
            value={filtros.desde} onChange={e => setFiltros(f => ({ ...f, desde: e.target.value }))} />
          <input type="date" style={{ padding: '8px 12px', border: '1px solid var(--border)', borderRadius: 8, fontSize: 13 }}
            value={filtros.hasta} onChange={e => setFiltros(f => ({ ...f, hasta: e.target.value }))} />
          <button className="btn btn-ghost" onClick={cargar}>Filtrar</button>
          <button className="btn btn-primary" onClick={() => {
            setForm({ cuenta_origen_id: '', tipo_origen: '', num_origen: '', num_destino: '', cuenta_destino_id: '', tipo_destino: '', titular_destino: '', monto: '', descripcion: '' })
            setError(''); setModal('nueva')
          }}>+ Nueva Transferencia</button>
        </div>
      </div>

      {/* Estado pills */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        {FILTROS_ESTADO.map(f => (
          <button key={f.key} onClick={() => setFiltroEstado(f.key)} style={{
            padding: '7px 18px', borderRadius: 20, fontSize: 13, fontWeight: 600, cursor: 'pointer',
            border: filtroEstado === f.key ? '2px solid var(--accent)' : '1px solid var(--border)',
            background: filtroEstado === f.key ? '#ecfdf5' : '#fff',
            color: filtroEstado === f.key ? 'var(--accent)' : 'var(--text-secondary)',
            transition: 'all 0.15s',
          }}>{f.label}</button>
        ))}
      </div>

      {/* Table */}
      <div className="card">
        {cargando ? (
          <div style={{ padding: 60, textAlign: 'center', color: 'var(--text-muted)' }}>Cargando...</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Ref.</th>
                  <th>Origen</th>
                  <th>Destino</th>
                  <th>Monto</th>
                  <th>Descripción</th>
                  <th>Fecha</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {historial.length === 0 ? (
                  <tr><td colSpan={7} style={{ textAlign: 'center', padding: 50, color: 'var(--text-muted)' }}>No hay transferencias registradas</td></tr>
                ) : historial.map(t => (
                  <tr key={t.id} onClick={() => abrirDetalle(t)} style={{ cursor: 'pointer', transition: 'background 0.1s' }}
                    onMouseEnter={e => e.currentTarget.style.background = 'var(--bg)'}
                    onMouseLeave={e => e.currentTarget.style.background = ''}>
                    <td><span style={{ fontFamily: 'monospace', fontSize: 12, fontWeight: 700, color: 'var(--primary)' }}>{t.referencia}</span></td>
                    <td>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{t.num_origen || '—'}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{t.titular_origen}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{t.num_destino || '—'}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{t.titular_destino}</div>
                    </td>
                    <td style={{ fontWeight: 700, color: 'var(--primary)', fontSize: 15 }}>{fmt(t.monto)}</td>
                    <td style={{ fontSize: 12, color: 'var(--text-secondary)', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.descripcion || '—'}</td>
                    <td style={{ fontSize: 12 }}>{new Date(t.creado_en).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</td>
                    <td><EstadoBadge estado={t.estado} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Nueva Transferencia */}
      {modal === 'nueva' && (
        <Modal titulo="Nueva Transferencia" onClose={() => setModal(null)}>
          <div style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 18 }}>
            {error && <div style={{ padding: 12, background: '#fef2f2', border: '1px solid #fee2e2', borderRadius: 8, color: '#dc2626', fontSize: 13 }}>{error}</div>}

            <div>
              <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Cuenta Origen (número)</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input className="form-control" style={{ flex: 1, fontFamily: 'monospace' }}
                  placeholder="AH000000000 o CC000000000"
                  value={form.num_origen || ''}
                  onChange={e => setForm(f => ({ ...f, num_origen: e.target.value, cuenta_origen_id: '', tipo_origen: '', titular_origen: '' }))} />
                <button className="btn btn-ghost" onClick={buscarCuentaOrigen} disabled={buscando}>Verificar</button>
              </div>
              {form.titular_origen && (
                <div style={{ marginTop: 6, padding: '8px 12px', background: '#ecfdf5', borderRadius: 8, fontSize: 13, color: '#059669', fontWeight: 600 }}>
                  ✓ {form.titular_origen} — {form.tipo_origen}
                </div>
              )}
            </div>

            <div>
              <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Cuenta Destino (número)</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input className="form-control" style={{ flex: 1, fontFamily: 'monospace' }}
                  placeholder="AH000000000 o CC000000000"
                  value={form.num_destino}
                  onChange={e => setForm(f => ({ ...f, num_destino: e.target.value, cuenta_destino_id: '', tipo_destino: '', titular_destino: '' }))} />
                <button className="btn btn-ghost" onClick={buscarCuentaDestino} disabled={buscando}>Verificar</button>
              </div>
              {form.titular_destino && (
                <div style={{ marginTop: 6, padding: '8px 12px', background: '#ecfdf5', borderRadius: 8, fontSize: 13, color: '#059669', fontWeight: 600 }}>
                  ✓ {form.titular_destino} — {form.tipo_destino}
                </div>
              )}
            </div>

            <div>
              <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Monto a Transferir (S/)</label>
              <input type="number" className="form-control" style={{ width: '100%', fontSize: 18, fontWeight: 700 }}
                value={form.monto} onChange={e => setForm(f => ({ ...f, monto: e.target.value }))} min="0.01" step="0.01" />
            </div>

            <div>
              <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Descripción / Motivo</label>
              <input className="form-control" style={{ width: '100%' }}
                value={form.descripcion} onChange={e => setForm(f => ({ ...f, descripcion: e.target.value }))}
                placeholder="Ej. Pago de deuda, Préstamo personal..." />
            </div>
          </div>
          <div style={{ padding: '16px 28px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button className="btn btn-ghost" onClick={() => setModal(null)}>Cancelar</button>
            <button className="btn btn-primary" onClick={transferir} disabled={guardando || !form.cuenta_origen_id || !form.cuenta_destino_id || !form.monto}>
              {guardando ? 'Procesando...' : 'Confirmar Transferencia'}
            </button>
          </div>
        </Modal>
      )}

      {/* Modal Resultado */}
      {modal === 'resultado' && resultado && (
        <Modal titulo="✅ Transferencia Exitosa" onClose={() => { setModal(null); setResultado(null) }}>
          <div style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ padding: 20, background: 'linear-gradient(135deg, var(--primary) 0%, #1e3a5f 100%)', borderRadius: 12, color: '#fff', textAlign: 'center' }}>
              <div style={{ fontSize: 32, marginBottom: 8 }}>✅</div>
              <div style={{ fontSize: 28, fontWeight: 800 }}>{fmt(resultado.monto)}</div>
              <div style={{ fontSize: 13, opacity: 0.8, marginTop: 4 }}>Transferencia completada</div>
            </div>
            <div style={{ padding: '14px 18px', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 10, fontSize: 13, color: '#92400e' }}>
              📬 Se notificó al emisor y al receptor automáticamente.
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              {[
                { label: 'Referencia', value: resultado.referencia, mono: true },
                { label: 'Saldo Origen', value: fmt(resultado.saldo_origen) },
                { label: 'Saldo Destino', value: fmt(resultado.saldo_destino) },
              ].map(item => (
                <div key={item.label} style={{ padding: '12px 16px', background: 'var(--bg)', borderRadius: 10 }}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 4 }}>{item.label.toUpperCase()}</div>
                  <div style={{ fontWeight: 700, fontFamily: item.mono ? 'monospace' : 'inherit', fontSize: item.mono ? 12 : 15 }}>{item.value}</div>
                </div>
              ))}
            </div>
          </div>
          <div style={{ padding: '16px 28px', borderTop: '1px solid var(--border)', textAlign: 'right' }}>
            <button className="btn btn-primary" onClick={() => { setModal(null); setResultado(null) }}>Cerrar</button>
          </div>
        </Modal>
      )}

      {/* Modal Detalle */}
      {modal === 'detalle' && detalle && (
        <Modal titulo="Detalle de Transferencia" onClose={() => { setModal(null); setDetalle(null) }} wide>
          <div style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Encabezado con monto y estado */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--primary)' }}>{fmt(detalle.monto)}</div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
                  {new Date(detalle.creado_en).toLocaleDateString('es-PE', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
              <EstadoBadge estado={detalle.estado} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              {/* Origen */}
              <div style={{ background: 'var(--bg)', borderRadius: 12, padding: '18px 20px' }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: 10 }}>Cuenta Origen</div>
                <div style={{ fontSize: 14, fontWeight: 700, fontFamily: 'monospace' }}>{detalle.num_origen || '—'}</div>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginTop: 4 }}>{detalle.titular_origen || '—'}</div>
                {detalle.codigo_origen && <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>Código: {detalle.codigo_origen}</div>}
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2, fontFamily: 'monospace' }}>{detalle.tipo_origen}</div>
              </div>

              {/* Destino */}
              <div style={{ background: 'var(--bg)', borderRadius: 12, padding: '18px 20px' }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: 10 }}>Cuenta Destino</div>
                <div style={{ fontSize: 14, fontWeight: 700, fontFamily: 'monospace' }}>{detalle.num_destino || '—'}</div>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginTop: 4 }}>{detalle.titular_destino || '—'}</div>
                {detalle.codigo_destino && <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>Código: {detalle.codigo_destino}</div>}
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2, fontFamily: 'monospace' }}>{detalle.tipo_destino}</div>
              </div>
            </div>

            {/* Descripción */}
            <div style={{ padding: '14px 18px', background: 'var(--bg)', borderRadius: 12 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: 6 }}>Descripción</div>
              <div style={{ fontSize: 13, color: 'var(--text-primary)' }}>{detalle.descripcion || 'Sin descripción'}</div>
            </div>

            {/* Referencia + Registrado por */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              <div style={{ padding: '12px 16px', background: 'var(--bg)', borderRadius: 10 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 4 }}>REFERENCIA</div>
                <div style={{ fontWeight: 700, fontFamily: 'monospace', fontSize: 13 }}>{detalle.referencia}</div>
              </div>
              <div style={{ padding: '12px 16px', background: 'var(--bg)', borderRadius: 10 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 4 }}>REGISTRADO POR</div>
                <div style={{ fontWeight: 600, fontSize: 13 }}>{detalle.registrado_por_nombre || '—'}</div>
              </div>
            </div>
          </div>
          <div style={{ padding: '16px 28px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: 8 }}>
              {(detalle.estado === 'COMPLETADA' || detalle.estado === 'PENDIENTE') && (
                <>
                  <button className="btn btn-danger-outline" onClick={() => setConfirmAction({ id: detalle.id, estado: 'REVERTIDA', label: 'revertir' })}>
                    ↩ Revertir
                  </button>
                  <button className="btn btn-ghost-danger" onClick={() => setConfirmAction({ id: detalle.id, estado: 'FALLIDA', label: 'marcar como fallida' })}>
                    ✕ Marcar Fallida
                  </button>
                </>
              )}
            </div>
            <button className="btn btn-primary" onClick={() => { setModal(null); setDetalle(null) }}>Cerrar</button>
          </div>
        </Modal>
      )}

      {/* Modal Confirmación cambio de estado */}
      {confirmAction && (
        <Modal titulo="Confirmar acción" onClose={() => setConfirmAction(null)}>
          <div style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ fontSize: 28 }}>{confirmAction.estado === 'REVERTIDA' ? '↩' : '✕'}</span>
              <div>
                <div style={{ fontWeight: 700, fontSize: 16 }}>{confirmAction.estado === 'REVERTIDA' ? 'Revertir transferencia' : 'Marcar como fallida'}</div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
                  {confirmAction.estado === 'REVERTIDA'
                    ? 'Esta acción marcará la transferencia como revertida. Se notificará al emisor y receptor.'
                    : 'Esta acción marcará la transferencia como fallida. Se notificará al emisor y receptor.'}
                </div>
              </div>
            </div>
          </div>
          <div style={{ padding: '16px 28px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button className="btn btn-ghost" onClick={() => setConfirmAction(null)} disabled={guardandoEstado}>Cancelar</button>
            <button className="btn btn-danger" onClick={ejecutarCambioEstado} disabled={guardandoEstado}>
              {guardandoEstado ? 'Procesando...' : `Sí, ${confirmAction.label}`}
            </button>
          </div>
        </Modal>
      )}

      {error && (
        <div style={{ position: 'fixed', bottom: 20, right: 20, padding: '12px 20px', background: '#fef2f2', border: '1px solid #fee2e2', borderRadius: 12, color: '#dc2626', fontSize: 13, fontWeight: 600, boxShadow: '0 4px 12px rgba(0,0,0,0.1)', zIndex: 2000 }}>
          {error}
        </div>
      )}
      {mensaje && (
        <div style={{ position: 'fixed', bottom: 80, right: 20, padding: '12px 20px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 12, color: '#16a34a', fontSize: 13, fontWeight: 600, boxShadow: '0 4px 12px rgba(0,0,0,0.1)', zIndex: 2000 }}>
          {mensaje}
        </div>
      )}
    </AdminLayout>
  )
}
