import axios from 'axios'

const api = axios.create({ baseURL: '/api' })

api.interceptors.request.use(cfg => {
  const token = localStorage.getItem('ww_token')
  if (token) cfg.headers.Authorization = `Bearer ${token}`
  return cfg
})

let redirigiendo = false
api.interceptors.response.use(r => r, err => {
  const token = localStorage.getItem('ww_token')
  if (err.response?.status === 401 && token &&
      err.config?.headers?.Authorization === 'Bearer ' + token &&
      err.config?.url !== '/auth/login') {
    localStorage.removeItem('ww_token')
    localStorage.removeItem('ww_usuario')
    if (!redirigiendo && window.location.pathname !== '/login') {
      redirigiendo = true
      window.location.replace('/login')
    }
  }
  if (err.response?.status === 403 && err.config?.url !== '/auth/login') {
    window.dispatchEvent(new Event('ww-acceso-denegado'))
  }
  return Promise.reject(err)
})

// ── AUTH ─────────────────────────────────────────────────────
export const authApi = {
  login:            (data) => api.post('/auth/login', data),
  perfil:           ()     => api.get('/auth/perfil'),
  actualizarPerfil: (data) => api.put('/auth/perfil', data),
  cambiarPassword:  (data) => api.post('/auth/cambiar-password', data),
  registrar:        (data) => api.post('/auth/registro', data),
  listarUsuarios:   ()     => api.get('/auth/usuarios'),
  obtenerUsuario:   (id)   => api.get(`/auth/usuarios/${id}`),
  actualizarUsuario:(id, data) => api.put(`/auth/usuarios/${id}`, data),
  cambiarEstado:    (id, data) => api.patch(`/auth/usuarios/${id}/estado`, data),
}

// ── SOCIOS ───────────────────────────────────────────────────
export const sociosApi = {
  listar:           ()     => api.get('/socios'),
  obtener:          (id)   => api.get(`/socios/${id}`),
  crear:            (data) => api.post('/socios', data),
  actualizar:       (id, data) => api.put(`/socios/${id}`, data),
  resumen:          (id)   => api.get(`/socios/${id}/resumen`),
  candidatosCuenta: ()     => api.get('/socios/candidatos-cuenta'),
}

// ── PRÉSTAMOS ────────────────────────────────────────────────
export const prestamosApi = {
  listar:        ()       => api.get('/prestamos'),
  obtener:       (id)     => api.get(`/prestamos/${id}`),
  crear:         (data)   => api.post('/prestamos', data),
  registrarPago: (data)   => api.post('/prestamos/pago', data),
  simular:       (params) => api.get('/prestamos/simular', { params }),
}

// ── SOLICITUDES DE PRÉSTAMO ──────────────────────────────────
export const solicitudesApi = {
  listar:  ()           => api.get('/solicitudes'),
  crear:   (data)       => api.post('/solicitudes', data),
  revisar: (id, data)   => api.patch(`/solicitudes/${id}/revisar`, data),
}

// ── APORTACIONES ─────────────────────────────────────────────
export const aportacionesApi = {
  listar:       (params) => api.get('/aportaciones', { params }),
  crear:        (data)   => api.post('/aportaciones', data),
  resumenAnual: (anio)   => api.get(`/aportaciones/resumen/${anio}`),
}

// ── AHORRO KIDS ──────────────────────────────────────────────
export const ahorroKidsApi = {
  listar:    ()         => api.get('/ahorro-kids'),
  crear:     (data)     => api.post('/ahorro-kids', data),
  depositar: (id, data) => api.post(`/ahorro-kids/${id}/depositar`, data),
  historial: (id)       => api.get(`/ahorro-kids/${id}/historial`),
}

// ── CAJA CHICA ───────────────────────────────────────────────
export const cajaChicaApi = {
  listar:     (params) => api.get('/caja-chica', { params }),
  crear:      (data)   => api.post('/caja-chica', data),
  eliminar:   (id)     => api.delete(`/caja-chica/${id}`),
  saldo:      ()       => api.get('/caja-chica/saldo'),
  resumen:    ()       => api.get('/caja-chica/resumen'),
  categorias: (params) => api.get('/caja-chica/categorias', { params }),
}

// ── CUENTAS DE AHORRO ────────────────────────────────────────
export const cuentasAhorroApi = {
  listar:        ()           => api.get('/cuentas-ahorro'),
  obtener:       (id)         => api.get(`/cuentas-ahorro/${id}`),
  porSocio:      (socioId)    => api.get(`/cuentas-ahorro/socio/${socioId}`),
  crear:         (data)       => api.post('/cuentas-ahorro', data),
  depositar:     (id, data)   => api.post(`/cuentas-ahorro/${id}/depositar`, data),
  retirar:       (id, data)   => api.post(`/cuentas-ahorro/${id}/retirar`, data),
  extracto:      (id, params) => api.get(`/cuentas-ahorro/${id}/extracto`, { params }),
  cambiarEstado: (id, data)   => api.patch(`/cuentas-ahorro/${id}/estado`, data),
}

// ── CUENTAS CORRIENTE ────────────────────────────────────────
export const cuentasCorrienteApi = {
  listar:        ()           => api.get('/cuentas-corriente'),
  obtener:       (id)         => api.get(`/cuentas-corriente/${id}`),
  porSocio:      (socioId)    => api.get(`/cuentas-corriente/socio/${socioId}`),
  crear:         (data)       => api.post('/cuentas-corriente', data),
  depositar:     (id, data)   => api.post(`/cuentas-corriente/${id}/depositar`, data),
  retirar:       (id, data)   => api.post(`/cuentas-corriente/${id}/retirar`, data),
  extracto:      (id, params) => api.get(`/cuentas-corriente/${id}/extracto`, { params }),
  cambiarEstado: (id, data)   => api.patch(`/cuentas-corriente/${id}/estado`, data),
}

// ── TRANSFERENCIAS ───────────────────────────────────────────
export const transferenciasApi = {
  transferir:       (data)    => api.post('/transferencias', data),
  historial:        (params)  => api.get('/transferencias', { params }),
  obtener:          (id)      => api.get(`/transferencias/${id}`),
  buscarCuenta:     (numero)  => api.get('/transferencias/buscar-cuenta', { params: { numero } }),
  actualizarEstado: (id, data) => api.patch(`/transferencias/${id}/estado`, data),
}

// ── TARJETAS ─────────────────────────────────────────────────
export const tarjetasApi = {
  listar:        ()         => api.get('/tarjetas'),
  porSocio:      (socioId)  => api.get(`/tarjetas/socio/${socioId}`),
  emitir:        (data)     => api.post('/tarjetas', data),
  cambiarEstado: (id, data) => api.patch(`/tarjetas/${id}/estado`, data),
}

// ── NOTIFICACIONES ───────────────────────────────────────────
export const notificacionesApi = {
  listar:          (params) => api.get('/notificaciones', { params }),
  noLeidas:        ()       => api.get('/notificaciones/no-leidas'),
  marcarLeida:     (id)     => api.patch(`/notificaciones/${id}/leer`),
  marcarTodas:     ()       => api.patch('/notificaciones/leer-todas'),
}

// ── ASISTENTE FINANCIERO ─────────────────────────────────────
export const chatApi = {
  consultar: (mensaje) => api.post('/chat/consultar', { mensaje }),
}

// ── REPORTES ─────────────────────────────────────────────────
export const reportesApi = {
  general:       ()          => api.get('/reportes/general'),
  prestamos:     ()          => api.get('/reportes/prestamos'),
  aportaciones:  (anio)      => api.get('/reportes/aportaciones', { params: { anio } }),
  alertas:       ()          => api.get('/reportes/alertas'),
  amortizacion:  (prestamoId) => api.get(`/reportes/amortizacion/${prestamoId}`),
}

export default api
