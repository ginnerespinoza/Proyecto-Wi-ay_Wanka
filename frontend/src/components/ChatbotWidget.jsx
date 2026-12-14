import { useState, useRef, useEffect } from 'react'
import { chatApi } from '../services/api'

const SUGERENCIAS = [
  'Resumen general del sistema',
  '¿Cuántas cuotas están vencidas?',
  'Cuánto se recaudó en aportaciones este año',
  'Saldo de caja chica',
  'Enumera los socios con más mora',
]

const BotIcon = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 4v4"/><circle cx="9" cy="13" r="1"/><circle cx="15" cy="13" r="1"/><path d="M9 17h6"/>
  </svg>
)

export default function ChatbotWidget() {
  const [abierto, setAbierto] = useState(false)
  const [mensajes, setMensajes] = useState([
    { rol: 'asistente', texto: 'Hola 👋 Soy tu asistente financiero de WIÑAY WANKA. Pregúntame por resúmenes, préstamos, cuotas, aportaciones, caja o un socio en particular.' },
  ])
  const [texto, setTexto] = useState('')
  const [pensando, setPensando] = useState(false)
  const [error, setError] = useState('')
  const zonaRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    if (abierto) {
      zonaRef.current?.scrollTo({ top: zonaRef.current.scrollHeight })
      setTimeout(() => inputRef.current?.focus(), 80)
    }
  }, [abierto, mensajes, pensando])

  const enviar = async (mensajeLimpio) => {
    const mensaje = String(mensajeLimpio ?? texto).trim()
    if (!mensaje || pensando) return
    setError('')
    setMensajes(m => [...m, { rol: 'usuario', texto: mensaje }])
    setTexto('')
    setPensando(true)
    try {
      const r = await chatApi.consultar(mensaje)
      setMensajes(m => [...m, { rol: 'asistente', texto: r.data.respuesta }])
    } catch (err) {
      setError(err.response?.data?.error || 'No se pudo obtener respuesta')
    } finally {
      setPensando(false)
    }
  }

  return (
    <>
      {/* Botón flotante */}
      <button
        onClick={() => setAbierto(o => !o)}
        aria-label={abierto ? 'Cerrar asistente' : 'Abrir asistente'}
        style={{
          position: 'fixed', bottom: 24, right: 24, zIndex: 1000,
          width: 58, height: 58, borderRadius: '50%', border: 'none', cursor: 'pointer',
          background: 'linear-gradient(135deg, var(--accent) 0%, #057a55 100%)',
          color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: '0 8px 24px rgba(5,150,105,0.4)', transition: 'transform 0.15s',
        }}
        onMouseEnter={e => (e.currentTarget.style.transform = 'scale(1.07)')}
        onMouseLeave={e => (e.currentTarget.style.transform = '')}
      >
        {abierto
          ? <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          : <BotIcon size={28} />}
      </button>

      {/* Panel */}
      {abierto && (
        <div style={{
          position: 'fixed', bottom: 96, right: 24, zIndex: 1000,
          width: 392, maxWidth: 'calc(100vw - 48px)', height: 540, maxHeight: 'calc(100vh - 140px)',
          background: '#fff', borderRadius: 18, overflow: 'hidden',
          boxShadow: '0 20px 60px rgba(15,23,42,0.35), 0 4px 16px rgba(15,23,42,0.15)',
          display: 'flex', flexDirection: 'column'
        }}>
          {/* Header */}
          <div style={{
            background: 'linear-gradient(135deg, var(--primary) 0%, #14532d 100%)',
            color: '#fff', padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0
          }}>
            <div style={{
              width: 38, height: 38, borderRadius: 12, background: 'var(--accent)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff'
            }}>
              <BotIcon size={22} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 14 }}>Asistente Financiero</div>
              <div style={{ fontSize: 11, opacity: 0.75 }}>IA · Datos en vivo de WIÑAY WANKA</div>
            </div>
            <button onClick={() => setAbierto(false)} style={{
              background: 'rgba(255,255,255,0.12)', border: 'none', color: '#fff', cursor: 'pointer',
              width: 28, height: 28, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>

          {/* Mensajes */}
          <div ref={zonaRef} style={{ flex: 1, overflowY: 'auto', padding: 16, background: 'var(--bg)', display: 'flex', flexDirection: 'column', gap: 12 }}>
            {mensajes.map((m, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: m.rol === 'usuario' ? 'flex-end' : 'flex-start' }}>
                <div style={{
                  maxWidth: '85%', padding: '10px 14px', borderRadius: 14, fontSize: 13.5, lineHeight: 1.5,
                  whiteSpace: 'pre-wrap', wordBreak: 'break-word',
                  background: m.rol === 'usuario' ? 'var(--primary)' : '#fff',
                  color: m.rol === 'usuario' ? '#fff' : 'var(--text-primary)',
                  border: m.rol === 'usuario' ? 'none' : '1px solid var(--border)',
                  borderBottomRightRadius: m.rol === 'usuario' ? 4 : 14,
                  borderBottomLeftRadius: m.rol === 'usuario' ? 14 : 4,
                  boxShadow: 'var(--shadow-sm)'
                }}>{m.texto}</div>
              </div>
            ))}
            {pensando && (
              <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                <div style={{
                  padding: '12px 16px', borderRadius: 14, borderBottomLeftRadius: 4, background: '#fff',
                  border: '1px solid var(--border)', display: 'flex', gap: 4, alignItems: 'center'
                }}>
                  {[0, 1, 2].map(i => (
                    <span key={i} style={{
                      width: 7, height: 7, borderRadius: '50%', background: 'var(--accent)', opacity: 0.35,
                      animation: 'chatpulse 1s ease-in-out infinite', animationDelay: `${i * 0.18}s`
                    }} />
                  ))}
                  <style>{`@keyframes chatpulse { 0%,100% { opacity:.35; transform:translateY(0) } 50% { opacity:1; transform:translateY(-3px) } }`}</style>
                </div>
              </div>
            )}
          </div>

          {/* Sugerencias */}
          {mensajes.length <= 1 && (
            <div style={{ padding: '10px 16px 0', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {SUGERENCIAS.map(s => (
                <button key={s} onClick={() => enviar(s)} style={{
                  fontSize: 11.5, padding: '6px 12px', borderRadius: 20, cursor: 'pointer',
                  border: '1px solid var(--border)', background: '#fff', color: 'var(--text-secondary)',
                  fontWeight: 600
                }}>{s}</button>
              ))}
            </div>
          )}

          {/* Error */}
          {error && (
            <div style={{ padding: '8px 16px', fontSize: 12, color: 'var(--danger)', background: '#fef2f2' }}>⚠️ {error}</div>
          )}

          {/* Input */}
          <div style={{ padding: 12, borderTop: '1px solid var(--border-light)', display: 'flex', gap: 8, alignItems: 'center', flexShrink: 0 }}>
            <input
              ref={inputRef}
              value={texto}
              onChange={e => setTexto(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') enviar() }}
              placeholder="Escribe tu consulta financiera..."
              style={{
                flex: 1, padding: '10px 14px', borderRadius: 12, border: '1px solid var(--border)',
                fontSize: 13.5, outline: 'none', background: 'var(--bg)'
              }}
            />
            <button onClick={() => enviar()} disabled={!texto.trim() || pensando} style={{
              width: 42, height: 42, borderRadius: 12, border: 'none', cursor: 'pointer',
              background: 'var(--accent)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
              opacity: !texto.trim() || pensando ? 0.5 : 1
            }} aria-label="Enviar">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
            </button>
          </div>
        </div>
      )}
    </>
  )
}