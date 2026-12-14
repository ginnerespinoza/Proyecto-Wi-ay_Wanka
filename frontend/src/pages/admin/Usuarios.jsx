import { useState, useEffect } from 'react'
import AdminLayout from '../../components/AdminLayout'
import { authApi } from '../../services/api'
import api from '../../services/api'

const ROLES = [
  { valor: 'ADMINISTRADOR', label: 'Administrador', desc: 'Acceso total al sistema' },
  { valor: 'OPERADOR',      label: 'Operador',      desc: 'Registro de operaciones' },
  { valor: 'SOCIO',         label: 'Socio',         desc: 'Portal de consulta' },
]

const Modal = ({ titulo, onClose, children, wide }) => (
  <div onClick={e => e.target === e.currentTarget && onClose()}
    style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 20 }}>
    <div style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: wide ? 620 : 520, maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 25px 50px rgba(0,0,0,0.25)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '22px 28px', borderBottom: '1px solid var(--border)' }}>
        <span style={{ fontSize: 16, fontWeight: 700 }}>{titulo}</span>
        <button onClick={onClose} style={{ fontSize: 22, color: 'var(--text-muted)', lineHeight: 1, background: 'none', border: 'none', cursor: 'pointer' }}>×</button>
      </div>
      {children}
    </div>
  </div>
)

const RolBadge = ({ rol }) => {
  const r = String(rol || '').toLowerCase()
  const cfg = {
    administrador: { bg: '#eff6ff', color: '#1e40af', border: '#dbeafe', label: 'Administrador' },
    operador:      { bg: '#fffbeb', color: '#92400e', border: '#fef3c7', label: 'Operador' },
    socio:         { bg: '#f0f9ff', color: '#075985', border: '#e0f2fe', label: 'Socio' },
  }[r] || { bg: '#f1f5f9', color: '#64748b', border: '#e2e8f0', label: rol }
  return <span style={{ padding: '3px 10px', borderRadius: 6, fontSize: 12, fontWeight: 600, background: cfg.bg, color: cfg.color, border: `1px solid ${cfg.border}` }}>{cfg.label}</span>
}

const EstadoBadge = ({ estado }) => {
  const e = String(estado || '').toUpperCase()
  if (e === 'ACTIVO') return <span style={{ padding: '3px 10px', borderRadius: 6, fontSize: 12, fontWeight: 600, background: '#ecfdf5', color: '#059669', border: '1px solid #d1fae5' }}>● Activo</span>
  if (e === 'BLOQUEADO') return <span style={{ padding: '3px 10px', borderRadius: 6, fontSize: 12, fontWeight: 600, background: '#fffbeb', color: '#d97706', border: '1px solid #fde68a' }}>● Bloqueado</span>
  return <span style={{ padding: '3px 10px', borderRadius: 6, fontSize: 12, fontWeight: 600, background: '#fef2f2', color: '#dc2626', border: '1px solid #fee2e2' }}>● Inactivo</span>
}

export default function Usuarios() {
  const [usuarios, setUsuarios] = useState([])
  const [filtro, setFiltro] = useState('')
  const [cargando, setCargando] = useState(true)
  const [modal, setModal] = useState(null)   // 'crear' | 'editar' | 'estado'
  const [seleccionado, setSeleccionado] = useState(null)
  const [form, setForm] = useState({ nombre: '', apellido: '', correo: '', password: '', rol: 'OPERADOR' })
  const [estadoForm, setEstadoForm] = useState({ accion: 'inactivar', observaciones: '' })
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [mostrarPw, setMostrarPw] = useState(false)

  const cargar = () => {
    setCargando(true)
    api.get('/auth/usuarios').then(r => setUsuarios(r.data)).catch(() => setUsuarios([])).finally(() => setCargando(false))
  }
  useEffect(() => { cargar() }, [])

  const abrirCrear = () => {
    setForm({ nombre: '', apellido: '', correo: '', password: '', rol: 'OPERADOR' })
    setError(''); setMostrarPw(false); setModal('crear')
  }

  const abrirEditar = (u) => {
    setSeleccionado(u)
    setForm({ nombre: u.nombre, apellido: u.apellido, correo: u.correo, password: '', rol: (u.rol || 'operador').toUpperCase() })
    setError(''); setMostrarPw(false); setModal('editar')
  }

  const abrirEstado = (u, accion) => {
    setSeleccionado(u)
    setEstadoForm({ accion, observaciones: '' })
    setError(''); setModal('estado')
  }

  const crear = async () => {
    setError(''); setGuardando(true)
    try {
      await authApi.registrar(form)
      setModal(null); cargar()
    } catch (err) {
      setError(err.response?.data?.error || 'Error al crear usuario')
    } finally { setGuardando(false) }
  }

  const editar = async () => {
    setError(''); setGuardando(true)
    try {
      await authApi.actualizarUsuario(seleccionado.id, form)
      setModal(null); cargar()
    } catch (err) {
      setError(err.response?.data?.error || 'Error al actualizar usuario')
    } finally { setGuardando(false) }
  }

  const cambiarEstado = async () => {
    if (estadoForm.accion === 'inactivar' && !estadoForm.observaciones.trim()) {
      setError('Las observaciones son obligatorias para dar de baja'); return
    }
    setError(''); setGuardando(true)
    try {
      await authApi.cambiarEstado(seleccionado.id, estadoForm)
      setModal(null); cargar()
    } catch (err) {
      setError(err.response?.data?.error || 'Error al cambiar estado')
    } finally { setGuardando(false) }
  }

  const filtrados = usuarios.filter(u =>
    `${u.nombre} ${u.apellido} ${u.correo} ${u.rol}`.toLowerCase().includes(filtro.toLowerCase())
  )

  const FormUsuario = ({ onGuardar, esEdicion }) => (
    <div style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 18 }}>
      {error && <div style={{ padding: 12, background: '#fef2f2', border: '1px solid #fee2e2', borderRadius: 8, color: '#dc2626', fontSize: 13 }}>{error}</div>}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
        <div>
          <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Nombres</label>
          <input className="form-control" style={{ width: '100%' }} value={form.nombre} onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))} placeholder="Nombres" />
        </div>
        <div>
          <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Apellidos</label>
          <input className="form-control" style={{ width: '100%' }} value={form.apellido} onChange={e => setForm(f => ({ ...f, apellido: e.target.value }))} placeholder="Apellidos" />
        </div>
      </div>
      <div>
        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Correo Electrónico</label>
        <input type="email" className="form-control" style={{ width: '100%' }} value={form.correo} onChange={e => setForm(f => ({ ...f, correo: e.target.value }))} placeholder="usuario@winaywanka.com" />
      </div>
      <div>
        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>
          {esEdicion ? 'Nueva Contraseña (dejar vacío para no cambiar)' : 'Contraseña (mín. 8 caracteres)'}
        </label>
        <div style={{ position: 'relative' }}>
          <input type={mostrarPw ? 'text' : 'password'} className="form-control" style={{ width: '100%', paddingRight: 44 }}
            value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
            placeholder={esEdicion ? 'Dejar vacío para mantener actual' : '••••••••'} />
          <button type="button" onClick={() => setMostrarPw(p => !p)}
            style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', fontSize: 16 }}>
            {mostrarPw ? '👁' : '👁‍🗨'}
          </button>
        </div>
      </div>
      <div>
        <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 10 }}>Rol y Permisos</label>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {ROLES.map(r => (
            <label key={r.valor} style={{
              display: 'flex', alignItems: 'center', padding: '12px 16px', borderRadius: 10, cursor: 'pointer',
              border: `1px solid ${form.rol === r.valor ? 'var(--accent)' : 'var(--border)'}`,
              background: form.rol === r.valor ? '#f0fdf4' : '#fff', transition: 'all 0.15s'
            }}>
              <input type="radio" name="rol" value={r.valor} checked={form.rol === r.valor}
                onChange={e => setForm(f => ({ ...f, rol: e.target.value }))}
                style={{ marginRight: 12, accentColor: 'var(--accent)', width: 16, height: 16 }} />
              <div>
                <div style={{ fontWeight: 700, fontSize: 13, color: form.rol === r.valor ? 'var(--accent)' : 'var(--text-primary)' }}>{r.label}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.desc}</div>
              </div>
            </label>
          ))}
        </div>
      </div>
    </div>
  )

  return (
    <AdminLayout titulo="Gestión de Usuarios" subtitulo="Administración de accesos y perfiles del sistema">
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <h2 style={{ fontSize: 22, fontWeight: 700 }}>Usuarios del Sistema</h2>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{usuarios.length} usuarios registrados</p>
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#fff', border: '1px solid var(--border)', borderRadius: 10, padding: '8px 14px' }}>
            <span style={{ color: 'var(--text-muted)' }}>🔍</span>
            <input placeholder="Buscar por nombre, correo o rol..." value={filtro} onChange={e => setFiltro(e.target.value)}
              style={{ border: 'none', outline: 'none', fontSize: 13, width: 260, background: 'transparent' }} />
          </div>
          <button className="btn btn-primary" onClick={abrirCrear}>+ Nuevo Usuario</button>
        </div>
      </div>

      {/* Tabla */}
      <div className="card">
        {cargando ? (
          <div style={{ padding: 60, textAlign: 'center', color: 'var(--text-muted)' }}>Cargando...</div>
        ) : filtrados.length === 0 ? (
          <div style={{ padding: 60, textAlign: 'center', color: 'var(--text-muted)' }}>No se encontraron usuarios</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Usuario</th>
                  <th>Correo</th>
                  <th>Rol</th>
                  <th>Estado</th>
                  <th>Último acceso</th>
                  <th>Alta</th>
                  <th style={{ textAlign: 'right' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtrados.map(u => (
                  <tr key={u.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div style={{
                          width: 38, height: 38, borderRadius: 10, background: 'linear-gradient(135deg, var(--primary) 0%, #1e3a5f 100%)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontWeight: 800, color: '#fff', fontSize: 13, flexShrink: 0
                        }}>{(u.nombre?.[0] || '?')}{(u.apellido?.[0] || '')}</div>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 14 }}>{u.nombre} {u.apellido}</div>
                          {u.baja_observaciones && <div style={{ fontSize: 11, color: 'var(--danger)', marginTop: 1 }}>Baja: {String(u.baja_observaciones).slice(0, 40)}</div>}
                        </div>
                      </div>
                    </td>
                    <td style={{ color: 'var(--text-secondary)', fontSize: 13 }}>{u.correo}</td>
                    <td><RolBadge rol={u.rol} /></td>
                    <td><EstadoBadge estado={u.estado} /></td>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {u.ultimo_acceso ? new Date(u.ultimo_acceso).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Nunca'}
                    </td>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {u.creado_en ? new Date(u.creado_en).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                        <button className="btn btn-ghost btn-sm" style={{ fontSize: 12, padding: '5px 10px' }} onClick={() => abrirEditar(u)}>Editar</button>
                        {u.estado === 'ACTIVO' || u.estado === 'activo'
                          ? <button className="btn btn-ghost btn-sm" style={{ fontSize: 12, padding: '5px 10px', color: 'var(--danger)' }} onClick={() => abrirEstado(u, 'inactivar')}>Dar de baja</button>
                          : <button className="btn btn-ghost btn-sm" style={{ fontSize: 12, padding: '5px 10px', color: 'var(--accent)' }} onClick={() => abrirEstado(u, 'reactivar')}>Reactivar</button>
                        }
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
        <Modal titulo="Registrar Nuevo Usuario" onClose={() => setModal(null)}>
          <FormUsuario esEdicion={false} />
          <div style={{ padding: '16px 28px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button className="btn btn-ghost" onClick={() => setModal(null)}>Cancelar</button>
            <button className="btn btn-primary" onClick={crear} disabled={guardando || !form.nombre || !form.correo || !form.password}>
              {guardando ? 'Creando...' : 'Crear Usuario'}
            </button>
          </div>
        </Modal>
      )}

      {/* Modal Editar */}
      {modal === 'editar' && seleccionado && (
        <Modal titulo={`Editar — ${seleccionado.nombre} ${seleccionado.apellido}`} onClose={() => setModal(null)}>
          <FormUsuario esEdicion={true} />
          <div style={{ padding: '16px 28px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button className="btn btn-ghost" onClick={() => setModal(null)}>Cancelar</button>
            <button className="btn btn-primary" onClick={editar} disabled={guardando || !form.nombre || !form.correo}>
              {guardando ? 'Guardando...' : 'Guardar Cambios'}
            </button>
          </div>
        </Modal>
      )}

      {/* Modal Cambiar Estado */}
      {modal === 'estado' && seleccionado && (
        <Modal titulo={estadoForm.accion === 'inactivar' ? `Dar de baja — ${seleccionado.nombre}` : `Reactivar — ${seleccionado.nombre}`} onClose={() => setModal(null)}>
          <div style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 16 }}>
            {error && <div style={{ padding: 12, background: '#fef2f2', border: '1px solid #fee2e2', borderRadius: 8, color: '#dc2626', fontSize: 13 }}>{error}</div>}
            {estadoForm.accion === 'inactivar' ? (
              <>
                <div style={{ padding: 14, background: '#fef2f2', border: '1px solid #fee2e2', borderRadius: 10, fontSize: 13, color: '#dc2626' }}>
                  ⚠️ Esta acción desactivará el acceso de <strong>{seleccionado.nombre} {seleccionado.apellido}</strong> al sistema.
                </div>
                <div>
                  <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Motivo de baja (obligatorio)</label>
                  <textarea className="form-control" style={{ width: '100%', resize: 'none' }} rows={3}
                    value={estadoForm.observaciones} onChange={e => setEstadoForm(f => ({ ...f, observaciones: e.target.value }))}
                    placeholder="Indique el motivo de la baja..." />
                </div>
              </>
            ) : (
              <div style={{ padding: 14, background: '#ecfdf5', border: '1px solid #d1fae5', borderRadius: 10, fontSize: 13, color: '#059669' }}>
                ✅ Se reactivará el acceso de <strong>{seleccionado.nombre} {seleccionado.apellido}</strong> al sistema.
              </div>
            )}
          </div>
          <div style={{ padding: '16px 28px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button className="btn btn-ghost" onClick={() => setModal(null)}>Cancelar</button>
            <button className="btn btn-primary" onClick={cambiarEstado} disabled={guardando}
              style={{ background: estadoForm.accion === 'inactivar' ? 'var(--danger)' : 'var(--accent)' }}>
              {guardando ? 'Procesando...' : estadoForm.accion === 'inactivar' ? 'Confirmar Baja' : 'Reactivar Usuario'}
            </button>
          </div>
        </Modal>
      )}
    </AdminLayout>
  )
}
