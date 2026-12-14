import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { authApi } from '../services/api'
import AuthTabs from './AuthTabs'
import LoginForm from './LoginForm'
import RegisterForm from './RegisterForm'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [modo, setModo] = useState('login')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [cargando, setCargando] = useState(false)
  const [emailPrefill, setEmailPrefill] = useState('')

  const handleCambiarTab = (tab) => {
    setModo(tab)
    setError('')
    setSuccess('')
  }

  const handleLogin = async ({ email, password }) => {
    setError('')
    setSuccess('')
    setCargando(true)
    try {
      const user = await login(email, password)
      const esStaff = user.rol.toLowerCase() === 'administrador' || user.rol.toLowerCase() === 'operador'
      navigate(esStaff ? '/admin' : '/cliente')
    } catch (err) {
      const mensaje = err.response?.data?.error
        ? err.response.data.error
        : err.request
          ? 'No se pudo conectar con el servidor. Verifica tu conexión.'
          : 'Credenciales incorrectas'
      setError(mensaje)
    } finally {
      setCargando(false)
    }
  }

  const handleRegistro = async ({ confirmar, ...data }) => {
    setError('')
    setSuccess('')
    setCargando(true)
    try {
      await authApi.registrar({ ...data, rol: 'SOCIO' })
      setEmailPrefill(data.correo)
      setSuccess('Cuenta creada exitosamente. Ahora puedes iniciar sesión.')
      setModo('login')
    } catch (err) {
      setError(err.response?.data?.error || 'Error al registrar usuario')
    } finally {
      setCargando(false)
    }
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-logo">
          <div className="login-logo-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
            </svg>
          </div>
          <h1 className="login-title">Wiñay Wanka</h1>
          <p className="login-subtitle">Plataforma Financiera Digital</p>
        </div>

        <AuthTabs activeTab={modo} onChange={handleCambiarTab} />

        <div className={`auth-form-panel${modo === 'login' ? ' auth-form-panel--active' : ''}`}>
          <LoginForm
            onSubmit={handleLogin}
            cargando={cargando}
            error={error}
            success={success}
            emailPrefill={emailPrefill}
            isActive={modo === 'login'}
          />
        </div>
        <div className={`auth-form-panel${modo === 'registro' ? ' auth-form-panel--active' : ''}`}>
          <RegisterForm
            onSubmit={handleRegistro}
            cargando={cargando}
            error={error}
            isActive={modo === 'registro'}
          />
        </div>

        <div className="login-footer">
          <p>
            &copy; 2026 Wiñay Wanka <br />
            <span>Gestión Financiera Segura y Eficiente</span>
          </p>
        </div>
      </div>
    </div>
  )
}
