import { useState, useEffect } from 'react'
import AdminLayout from '../../components/AdminLayout'
import api from '../../services/api'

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

export default function Notificaciones() {
  const [notifs, setNotifs] = useState([])
  const [usuarios, setUsuarios] = useState([])
  const [filtro, setFiltro] = useState('todas')
  const [cargando, setCargando] = useState(true)
  const [modal, setModal] = useState(false)
  const [form, setForm] = useState({ usuario_id: '', tipo: 'INFO', titulo: '', mensaje: '', url_accion: '' })
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  const cargar = () => {
    setCargando(true)
    Promise.all([
      api.get('/notificaciones'),
      api.get('/auth/usuarios'),
    ]).then(([n, u]) => {
      setNotifs(n.data || [])
      setUsuarios(u.data || [])
    }).finally(() => setCargando(false))
  }
  useEffect(() => { cargar() }, [])

  const enviar = async () => {
    setError(''); setGuardando(true)
    if (!form.titulo.trim() || !form.mensaje.trim()) {
      setError('Título y mensaje son obligatorios'); setGuardando(false); return
    }
    try {
      await api.post('/notificaciones', form)
      setModal(false); cargar()
    } catch (err) {
      setError(err.response?.data?.error || 'Error al enviar notificación')
    } finally { setGuardando(false) }
  }

  const filtradas = notifs.filter(n => {
    if (filtro === 'no_leidas') return !n.leida
    if (filtro === 'leidas') return n.leida
    return true
  })

  const noLeidas = notifs.filter(n => !n.leida).length

  return (
    <AdminLayout titulo="Notificaciones" subtitulo="Gestión de notificaciones del sistema">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <h2 style={{ fontSize: 22, fontWeight: 700 }}>Notificaciones del Sistema</h2>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{notifs.length} notificaciones · {noLeidas} sin leer</p>
        </div>
        <button className="btn btn-primary" onClick={() => { setForm({ usuario_id: '', tipo: 'INFO', titulo: '', mensaje: '', url_accion: '' }); setError(''); setModal(true) }}>
          + Nueva Notificación
        </button>
      </div>

      {/* Filtros */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 24 }}>
        {[{ key: 'todas', label: 'Todas' }, { key: 'no_leidas', label: 'Sin leer' }, { key: 'leidas', label: 'Leídas' }].map(f => (
          <button key={f.key} onClick={() => setFiltro(f.key)}
            style={{
              padding: '8px 16px', borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: 'pointer',
              background: filtro === f.key ? 'var(--primary)' : '#fff',
              color: filtro === f.key ? '#fff' : 'var(--text-secondary)',
              border: `1px solid ${filtro === f.key ? 'var(--primary)' : 'var(--border)'}`
            }}>{f.label}</button>
        ))}
      </div>

      <div className="card">
        {cargando ? (
          <div style={{ padding: 60, textAlign: 'center', color: 'var(--text-muted)' }}>Cargando...</div>
        ) : filtradas.length === 0 ? (
          <div style={{ padding: 60, textAlign: 'center', color: 'var(--text-muted)' }}>Sin notificaciones en este filtro</div>
        ) : (
          <div>
            {filtradas.map(n => (
              <div key={n.id} style={{ padding: '16px 24px', borderBottom: '1px solid var(--border-light)', background: n.leida ? '#fff' : '#f0fdf4', display: 'flex', gap: 14, alignItems: 'flex-start' }}>
                <span style={{ fontSize: 22, flexShrink: 0 }}>
                  {n.tipo === 'EXITO' ? '✅' : n.tipo === 'ALERTA' ? '🚨' : n.tipo === 'ADVERTENCIA' ? '⚠️' : 'ℹ️'}
                </span>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 }}>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>{n.titulo}</div>
                    {!n.leida && <span style={{ padding: '2px 8px', borderRadius: 6, fontSize: 11, fontWeight: 700, background: 'var(--accent)', color: '#fff' }}>NUEVA</span>}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 6 }}>{n.mensaje}</div>
                  <div style={{ display: 'flex', gap: 12, fontSize: 12, color: 'var(--text-muted)' }}>
                    <span>Para: {n.usuario_nombre || 'Usuario'}</span>
                    <span>·</span>
                    <span>{new Date(n.creado_en).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                    {n.url_accion && <><span>·</span><span style={{ color: 'var(--accent)', fontWeight: 600 }}>Con acción</span></>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal Nueva Notificación */}
      {modal && (
        <Modal titulo="Enviar Nueva Notificación" onClose={() => setModal(false)}>
          <div className="modal-body">
            {error && <div className="alert alert-danger">{error}</div>}
            <div className="form-group">
              <label className="form-label">Destinatario</label>
              <select className="form-control" value={form.usuario_id} onChange={e => setForm(f => ({ ...f, usuario_id: e.target.value }))}>
                <option value="">Seleccionar usuario...</option>
                {usuarios.map(u => <option key={u.id} value={u.id}>{u.nombre} {u.apellido} — {u.correo}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Tipo</label>
              <div style={{ display: 'flex', gap: 8 }}>
                {[{ v: 'INFO', label: 'ℹ️ Info', color: '#3b82f6' }, { v: 'EXITO', label: '✅ Éxito', color: '#059669' }, { v: 'ADVERTENCIA', label: '⚠️ Advertencia', color: '#d97706' }, { v: 'ALERTA', label: '🚨 Alerta', color: '#dc2626' }].map(t => (
                  <button key={t.v} onClick={() => setForm(f => ({ ...f, tipo: t.v }))}
                    style={{
                      flex: 1, padding: '8px', borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                      background: form.tipo === t.v ? t.color : '#fff',
                      color: form.tipo === t.v ? '#fff' : 'var(--text-secondary)',
                      border: `1px solid ${form.tipo === t.v ? t.color : 'var(--border)'}`
                    }}>{t.label}</button>
                ))}
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Título</label>
              <input className="form-control" value={form.titulo} onChange={e => setForm(f => ({ ...f, titulo: e.target.value }))} placeholder="Título de la notificación" maxLength={120} />
            </div>
            <div className="form-group">
              <label className="form-label">Mensaje</label>
              <textarea className="form-control" style={{ resize: 'none' }} rows={4}
                value={form.mensaje} onChange={e => setForm(f => ({ ...f, mensaje: e.target.value }))}
                placeholder="Contenido del mensaje..." />
            </div>
            <div className="form-group">
              <label className="form-label">URL de Acción (opcional)</label>
              <input className="form-control" value={form.url_accion} onChange={e => setForm(f => ({ ...f, url_accion: e.target.value }))} placeholder="/admin/prestamos" />
            </div>
          </div>
          <div className="modal-footer">
            <button className="btn btn-ghost" onClick={() => setModal(false)}>Cancelar</button>
            <button className="btn btn-primary" onClick={enviar} disabled={guardando || !form.usuario_id || !form.titulo || !form.mensaje}>
              {guardando ? 'Enviando...' : 'Enviar Notificación'}
            </button>
          </div>
        </Modal>
      )}
    </AdminLayout>
  )
}
