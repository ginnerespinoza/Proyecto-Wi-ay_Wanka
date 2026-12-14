import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react'
import { notificacionesApi } from '../services/api'
import { useAuth } from './AuthContext'

const NotificationContext = createContext(null)

export function NotificationProvider({ children }) {
  const { usuario } = useAuth()
  const [notificaciones, setNotificaciones] = useState([])
  const [noLeidas, setNoLeidas] = useState(0)
  const [cargando, setCargando] = useState(true)
  const intervalRef = useRef(null)

  const recargar = useCallback(() => {
    if (!usuario) return
    notificacionesApi.listar().then(r => setNotificaciones(r.data)).catch(() => {})
    notificacionesApi.noLeidas().then(r => setNoLeidas(r.data.total)).catch(() => {})
  }, [usuario])

  useEffect(() => {
    if (!usuario) {
      setNotificaciones([])
      setNoLeidas(0)
      setCargando(false)
      return
    }
    recargar()
    setCargando(false)
    intervalRef.current = setInterval(recargar, 30000)
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [recargar, usuario])

  const marcarLeida = useCallback((id) => {
    notificacionesApi.marcarLeida(id).catch(() => {})
    setNotificaciones(prev => prev.map(x => x.id === id ? { ...x, leida: true } : x))
    setNoLeidas(p => Math.max(0, p - 1))
  }, [])

  const marcarTodas = useCallback(() => {
    notificacionesApi.marcarTodas().catch(() => {})
    setNotificaciones(prev => prev.map(x => ({ ...x, leida: true })))
    setNoLeidas(0)
  }, [])

  return (
    <NotificationContext.Provider value={{ notificaciones, noLeidas, cargando, recargar, marcarLeida, marcarTodas }}>
      {children}
    </NotificationContext.Provider>
  )
}

export const useNotificaciones = () => useContext(NotificationContext)
