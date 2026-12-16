import { createContext, useContext, useState, useEffect } from 'react'
import { authApi } from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(() => {
    const saved = localStorage.getItem('ww_usuario')
    return saved ? JSON.parse(saved) : null
  })
  const [cargando, setCargando] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem('ww_token')
    if (token) {
      authApi.perfil()
        .then(r => { setUsuario(r.data); localStorage.setItem('ww_usuario', JSON.stringify(r.data)) })
        .catch(err => {
          if (err.response?.status === 401 && !localStorage.getItem('ww_token')) setUsuario(null)
        })
        .finally(() => setCargando(false))
    } else {
      setUsuario(null)
      setCargando(false)
    }
  }, [])

  const login = async (email, password) => {
    const r = await authApi.login({ email, password })
    localStorage.setItem('ww_token', r.data.token)
    localStorage.setItem('ww_usuario', JSON.stringify(r.data.usuario))
    setUsuario(r.data.usuario)
    return r.data.usuario
  }

  const logout = () => {
    localStorage.removeItem('ww_token')
    localStorage.removeItem('ww_usuario')
    setUsuario(null)
  }

  return (
    <AuthContext.Provider value={{ usuario, login, logout, cargando, esAdmin: usuario?.rol === 'administrador' }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
