import { useState, useRef, useEffect } from 'react'
import { useNotificaciones } from '../context/NotificationContext'
import { Icons } from './Icons'

const ICONOS_TIPO = {
  EXITO: '✅', ALERTA: '🚨', ADVERTENCIA: '⚠️', INFO: 'ℹ️',
}

export default function NotificacionCampana({ onVerTodas }) {
  const { notificaciones, noLeidas, marcarLeida } = useNotificaciones()
  const [abierto, setAbierto] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setAbierto(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const ultimas = notificaciones.slice(0, 5)

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        onClick={() => setAbierto(o => !o)}
        style={{
          position: 'relative', padding: 8, borderRadius: 8,
          background: 'rgba(255,255,255,0.1)', border: 'none',
          color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}
      >
        <Icons.Bell size={18} />
        {noLeidas > 0 && (
          <span style={{
            position: 'absolute', top: 2, right: 2,
            width: 16, height: 16,
            background: 'var(--danger)', borderRadius: '50%', fontSize: 10,
            color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700,
          }}>{noLeidas > 9 ? '9+' : noLeidas}</span>
        )}
      </button>

      {abierto && (
        <div style={{
          position: 'absolute', top: 'calc(100% + 8px)', right: 0,
          width: 340, background: '#fff', borderRadius: 14,
          boxShadow: '0 10px 40px rgba(0,0,0,0.18)',
          border: '1px solid var(--border)',
          zIndex: 1100, overflow: 'hidden',
          animation: 'fadeSlideIn 0.15s ease-out',
        }}>
          <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>Notificaciones</span>
            {noLeidas > 0 && <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{noLeidas} sin leer</span>}
          </div>

          <div style={{ maxHeight: 340, overflowY: 'auto' }}>
            {ultimas.length === 0 ? (
              <div style={{ padding: '32px 18px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>Sin notificaciones</div>
            ) : ultimas.map(n => (
              <div key={n.id} style={{
                padding: '12px 18px', borderBottom: '1px solid var(--border-light)',
                background: n.leida ? '#fff' : '#f0fdf4',
                display: 'flex', gap: 10, alignItems: 'flex-start',
              }}>
                <span style={{ fontSize: 16, flexShrink: 0 }}>{ICONOS_TIPO[n.tipo] || 'ℹ️'}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 12, color: 'var(--text-primary)' }}>{n.titulo}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 1, lineHeight: 1.4 }}>{n.mensaje}</div>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 3 }}>
                    {new Date(n.creado_en).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
                {!n.leida && (
                  <button onClick={() => marcarLeida(n.id)}
                    style={{ fontSize: 10, color: 'var(--accent)', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0 }}>
                    Leída
                  </button>
                )}
              </div>
            ))}
          </div>

          <div style={{ padding: '10px 18px', borderTop: '1px solid var(--border)', textAlign: 'center' }}>
            <button
              onClick={() => { setAbierto(false); onVerTodas?.() }}
              style={{
                fontSize: 12, fontWeight: 600, color: 'var(--accent)',
                background: 'none', border: 'none', cursor: 'pointer', padding: '4px 0',
              }}
            >Ver todas las notificaciones →</button>
          </div>
        </div>
      )}
    </div>
  )
}
