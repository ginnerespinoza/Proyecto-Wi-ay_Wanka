import { useState, useEffect } from 'react'
import AdminLayout from '../../components/AdminLayout'
import { sociosApi } from '../../services/api'
import { nombreSocio, socioActivo } from '../../utils/finanzas'

const fmt = (n) => `S/ ${Number(n || 0).toLocaleString('es-PE', { minimumFractionDigits: 2 })}`

const Modal = ({ titulo, onClose, children, wide }) => (
  <div onClick={e => e.target === e.currentTarget && onClose()}
    style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 20 }}>
    <div style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: wide ? 720 : 540, maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 25px 50px rgba(0,0,0,0.25)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '22px 28px', borderBottom: '1px solid var(--border)' }}>
        <span style={{ fontSize: 16, fontWeight: 700 }}>{titulo}</span>
        <button onClick={onClose} style={{ fontSize: 22, color: 'var(--text-muted)', lineHeight: 1, background: 'none', border: 'none', cursor: 'pointer' }}>×</button>
      </div>
      {children}
    </div>
  </div>
)

export default function Socios() {
  const [socios, setSocios] = useState([])
  const [candidatos, setCandidatos] = useState([])
  const [filtro, setFiltro] = useState('')
  const [cargando, setCargando] = useState(true)
  const [modal, setModal] = useState(null)
  const [socioResumen, setSocioResumen] = useState(null)
  const [cargandoResumen, setCargandoResumen] = useState(false)
  const [form, setForm] = useState({
    codigo: '', nombre: '', apellido: '', dni: '', telefono: '', direccion: '', fecha_ingreso: new Date().toISOString().split('T')[0], usuario_id: '',
  })
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  const verResumen = async (socio) => {
    setSocioResumen(null)
    setCargandoResumen(true)
    setModal('resumen')
    try {
      const r = await sociosApi.resumen(socio.id)
      setSocioResumen({ ...r.data, socio })
    } catch { setSocioResumen({ error: true, socio }) }
    finally { setCargandoResumen(false) }
  }

  const generarCodigoAleatorio = () => {
    let nuevoCodigo = ''
    let esUnico = false
    while (!esUnico) {
      const nn = Math.floor(Math.random() * 90 + 10)
      const nnn = Math.floor(Math.random() * 900 + 100)
      nuevoCodigo = `W${nn}W${nnn}K`
      esUnico = !socios.some(s => s.codigo === nuevoCodigo)
    }
    return nuevoCodigo
  }

  const cargarCandidatos = () => {
    sociosApi.candidatosCuenta().then(r => setCandidatos(r.data)).catch(() => setCandidatos([]))
  }

  const cargar = () => {
    sociosApi.listar().then(r => setSocios(r.data)).finally(() => setCargando(false))
  }
  useEffect(() => { cargar() }, [])
  useEffect(() => {
    if (modal === 'crear' || modal === 'editar') cargarCandidatos()
  }, [modal])

  const abrirCrear = () => {
    setForm({
      codigo: generarCodigoAleatorio(),
      nombre: '',
      apellido: '',
      dni: '',
      telefono: '',
      direccion: '',
      fecha_ingreso: new Date().toISOString().split('T')[0],
      usuario_id: '',
    })
    setError('')
    setModal('crear')
  }

  const abrirEditar = (s) => {
    setForm({
      codigo: s.codigo,
      nombre: s.nombres || s.nombre || '',
      apellido: s.apellidos || s.apellido || '',
      dni: s.dni,
      telefono: s.telefono || '',
      direccion: s.direccion || '',
      fecha_ingreso: s.fecha_ingreso ? String(s.fecha_ingreso).slice(0, 10) : new Date().toISOString().split('T')[0],
      activo: socioActivo(s),
      usuario_id: s.usuario_id || '',
      _id: s.id,
    })
    setError('')
    setModal('editar')
  }

  const guardar = async () => {
    setError('')
    const dniClean = String(form.dni || '').replace(/\D/g, '')
    if (dniClean.length < 8) {
      setError('El DNI debe tener al menos 8 dígitos')
      return
    }
    if (!String(form.nombre || '').trim() || !String(form.apellido || '').trim()) {
      setError('Nombres y apellidos son obligatorios')
      return
    }
    setGuardando(true)
    const datosEnvio = {
      codigo: form.codigo,
      nombres: String(form.nombre).trim(),
      apellidos: String(form.apellido).trim(),
      dni: dniClean,
      telefono: form.telefono || null,
      direccion: form.direccion || null,
      fecha_ingreso: form.fecha_ingreso,
      usuario_id: form.usuario_id || null,
    }
    if (modal === 'editar') {
      datosEnvio.estado = form.activo ? 'ACTIVO' : 'INACTIVO'
      datosEnvio.usuario_id = form.usuario_id === '' ? null : form.usuario_id || null
    }
    try {
      if (modal === 'crear') await sociosApi.crear(datosEnvio)
      else await sociosApi.actualizar(form._id, datosEnvio)
      setModal(null)
      cargar()
    } catch (err) {
      setError(err.response?.data?.error || 'Error al guardar')
    } finally {
      setGuardando(false)
    }
  }

  const filtrados = socios.filter(s =>
    `${nombreSocio(s)} ${s.codigo} ${s.dni}`.toLowerCase().includes(filtro.toLowerCase())
  )

  return (
    <AdminLayout titulo="Gestión de Socios" subtitulo="Registro y administración de la cartera de socios">
      <div className="page-header" style={{ marginBottom: 32 }}>
        <div>
          <h2 className="page-header-title" style={{ fontSize: 24 }}>Socios</h2>
          <p className="page-header-sub">{socios.length} socios registrados en total</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="search-bar" style={{ borderRadius: 12, padding: '10px 16px' }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input placeholder="Buscar por nombre, DNI o código..." value={filtro} onChange={e => setFiltro(e.target.value)} />
          </div>
          <button className="btn btn-primary" onClick={abrirCrear}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            Nuevo socio
          </button>
        </div>
      </div>

      <div className="card" style={{ border: 'none', boxShadow: 'var(--shadow-md)' }}>
        {cargando ? <div className="spinner" /> : (
          <div className="table-wrap">
            <table style={{ borderCollapse: 'separate', borderSpacing: '0' }}>
              <thead>
                <tr>
                  <th style={{ paddingLeft: 32 }}>Código</th>
                  <th>Nombre completo</th>
                  <th>DNI</th>
                  <th>Teléfono</th>
                  <th>Fecha ingreso</th>
                  <th>Estado</th>
                  <th style={{ paddingRight: 32, textAlign: 'right' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtrados.length === 0 ? (
                  <tr><td colSpan={7} style={{ textAlign: 'center', padding: 60, color: 'var(--text-muted)' }}>No se encontraron socios</td></tr>
                ) : filtrados.map(s => (
                  <tr key={s.id}>
                    <td style={{ paddingLeft: 32 }}>
                      <span className="badge badge-default" style={{ fontFamily: 'monospace', fontSize: 13, letterSpacing: 0.5 }}>{s.codigo}</span>
                    </td>
                    <td>
                      <div className="font-bold" style={{ fontSize: 14 }}>{nombreSocio(s)}</div>
                      {s.usuario_id && <div style={{ fontSize: 11, color: 'var(--accent)' }}>Cuenta portal vinculada</div>}
                    </td>
                    <td><span className="text-secondary">{s.dni}</span></td>
                    <td>{s.telefono || '—'}</td>
                    <td>{s.fecha_ingreso ? new Date(s.fecha_ingreso).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</td>
                    <td>
                      {socioActivo(s) ? <span className="badge badge-success">Activo</span> : <span className="badge badge-danger">Inactivo</span>}
                    </td>
                    <td style={{ paddingRight: 32, textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => verResumen(s)} style={{ borderRadius: 8, fontSize: 12 }}>Resumen</button>
                        <button className="btn btn-ghost btn-sm" onClick={() => abrirEditar(s)} style={{ borderRadius: 8 }}>Editar</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {(modal === 'crear' || modal === 'editar') && (
        <Modal titulo={modal === 'crear' ? 'Registrar nuevo socio' : 'Editar socio'} onClose={() => setModal(null)}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {error && (
              <div className="alert alert-danger" style={{ borderRadius: 12 }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                {error}
              </div>
            )}

            <div className="form-grid-2">
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Código del Socio</label>
                <input
                  className="form-control"
                  value={form.codigo}
                  readOnly
                  style={{ background: 'var(--bg)', cursor: 'not-allowed', fontWeight: '700', color: 'var(--accent)', fontSize: 16, border: '1px dashed var(--border)' }}
                />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">DNI / Documento</label>
                <input className="form-control" value={form.dni} onChange={e => setForm(f => ({ ...f, dni: e.target.value }))} maxLength={15} placeholder="Mínimo 8 dígitos" />
              </div>
            </div>

            <div className="form-grid-2">
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Nombres</label>
                <input className="form-control" value={form.nombre} onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))} placeholder="Nombres" />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Apellidos</label>
                <input className="form-control" value={form.apellido} onChange={e => setForm(f => ({ ...f, apellido: e.target.value }))} placeholder="Apellidos" />
              </div>
            </div>

            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Vincular cuenta de acceso (rol socio, sin asignar)</label>
              <select className="form-control" value={form.usuario_id} onChange={e => setForm(f => ({ ...f, usuario_id: e.target.value }))}>
                <option value="">Sin vincular</option>
                {candidatos.map(u => (
                  <option key={u.id} value={u.id}>{u.nombre} {u.apellido} — {u.correo}</option>
                ))}
              </select>
            </div>

            <div className="form-grid-2">
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Teléfono de Contacto</label>
                <input className="form-control" value={form.telefono} onChange={e => setForm(f => ({ ...f, telefono: e.target.value }))} placeholder="999 999 999" />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Fecha de Ingreso</label>
                <input type="date" className="form-control" value={form.fecha_ingreso} onChange={e => setForm(f => ({ ...f, fecha_ingreso: e.target.value }))} />
              </div>
            </div>

            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Dirección Domiciliaria</label>
              <input className="form-control" value={form.direccion} onChange={e => setForm(f => ({ ...f, direccion: e.target.value }))} placeholder="Av. Principal 123, Huancayo" />
            </div>

            {modal === 'editar' && (
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Estado de la cuenta</label>
                <select className="form-control" value={form.activo ? 'true' : 'false'} onChange={e => setForm(f => ({ ...f, activo: e.target.value === 'true' }))}>
                  <option value="true">Activo / Operante</option>
                  <option value="false">Inactivo / Suspendido</option>
                </select>
              </div>
            )}
          </div>
          <div className="modal-footer" style={{ borderTop: '1px solid var(--border-light)', padding: '24px 32px' }}>
            <button className="btn btn-ghost" onClick={() => setModal(null)} style={{ padding: '12px 24px' }}>Descartar</button>
            <button className="btn btn-primary" onClick={guardar} disabled={guardando} style={{ padding: '12px 32px' }}>
              {guardando ? 'Procesando...' : 'Confirmar Registro'}
            </button>
          </div>
        </Modal>
      )}

      {/* Modal Resumen Financiero */}
      {modal === 'resumen' && (
        <Modal titulo={`Resumen Financiero — ${socioResumen?.socio ? nombreSocio(socioResumen.socio) : '...'}`} onClose={() => setModal(null)} wide>
          {cargandoResumen ? (
            <div style={{ padding: 60, textAlign: 'center', color: 'var(--text-muted)' }}>Cargando resumen...</div>
          ) : socioResumen?.error ? (
            <div style={{ padding: 40, textAlign: 'center', color: 'var(--danger)' }}>Error al cargar el resumen</div>
          ) : (
            <div style={{ padding: '20px 28px' }}>
              {/* KPIs */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14, marginBottom: 24 }}>
                {[
                  { label: 'Préstamos Activos', value: socioResumen?.resumen?.prestamos_activos ?? 0, color: 'var(--primary)' },
                  { label: 'Deuda Total', value: fmt(socioResumen?.resumen?.total_prestamos_activos), color: 'var(--danger)' },
                  { label: 'Ahorro Kids', value: fmt(socioResumen?.resumen?.ahorro_kids_saldo), color: 'var(--accent)' },
                  { label: 'Aportaciones Año', value: socioResumen?.aportaciones?.total_pagos ?? 0, color: 'var(--primary)' },
                  { label: 'Total Aportado', value: fmt(socioResumen?.aportaciones?.total_monto), color: 'var(--accent)' },
                  { label: 'Cuentas Ahorro Kids', value: socioResumen?.ahorro_kids?.length ?? 0, color: '#7c3aed' },
                ].map(k => (
                  <div key={k.label} style={{ padding: '14px 16px', background: 'var(--bg)', borderRadius: 12, textAlign: 'center' }}>
                    <div style={{ fontSize: 20, fontWeight: 800, color: k.color }}>{k.value}</div>
                    <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', marginTop: 3 }}>{k.label}</div>
                  </div>
                ))}
              </div>

              {/* Préstamos */}
              {socioResumen?.prestamos?.length > 0 && (
                <div style={{ marginBottom: 20 }}>
                  <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 10 }}>Préstamos</div>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                    <thead>
                      <tr style={{ background: 'var(--bg)' }}>
                        {['Monto', 'Cuota', 'Pagadas', 'Vencidas', 'Estado'].map(h => (
                          <th key={h} style={{ padding: '8px 12px', textAlign: 'left', fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', borderBottom: '1px solid var(--border)' }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {socioResumen.prestamos.map(p => (
                        <tr key={p.id} style={{ borderBottom: '1px solid var(--border-light)' }}>
                          <td style={{ padding: '8px 12px', fontWeight: 700 }}>{fmt(p.monto)}</td>
                          <td style={{ padding: '8px 12px' }}>{fmt(p.monto_cuota)}</td>
                          <td style={{ padding: '8px 12px' }}><span style={{ color: 'var(--accent)', fontWeight: 700 }}>{p.cuotas_pagadas}</span></td>
                          <td style={{ padding: '8px 12px' }}><span style={{ color: p.cuotas_vencidas > 0 ? 'var(--danger)' : 'var(--text-muted)', fontWeight: 700 }}>{p.cuotas_vencidas}</span></td>
                          <td style={{ padding: '8px 12px' }}><span style={{ padding: '2px 8px', borderRadius: 4, fontSize: 11, fontWeight: 600, background: p.estado === 'ACTIVO' ? '#ecfdf5' : '#fef2f2', color: p.estado === 'ACTIVO' ? '#059669' : '#dc2626' }}>{p.estado}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Ahorro Kids */}
              {socioResumen?.ahorro_kids?.length > 0 && (
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 10 }}>Ahorro Kids</div>
                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                    {socioResumen.ahorro_kids.map(a => (
                      <div key={a.id} style={{ padding: '12px 16px', background: 'var(--bg)', borderRadius: 10, border: '1px solid var(--border)' }}>
                        <div style={{ fontWeight: 700, fontSize: 13 }}>{a.nombre_menor}</div>
                        <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--accent)', marginTop: 4 }}>{fmt(a.saldo)}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          <div style={{ padding: '14px 28px', borderTop: '1px solid var(--border)', textAlign: 'right' }}>
            <button className="btn btn-ghost" onClick={() => setModal(null)}>Cerrar</button>
          </div>
        </Modal>
      )}
    </AdminLayout>
  )
}
