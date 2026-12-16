const { permisoPersonal, titular } = require('../middleware/alcance')
const express = require('express')
const router = express.Router()
const { verificarToken, soloAdministrador, staff, opcionalToken } = require('../middleware/auth')

const auth          = require('../controllers/authController')
const socios        = require('../controllers/sociosController')
const prestamos     = require('../controllers/prestamosController')
const aportaciones  = require('../controllers/aportacionesController')
const ahorroKids    = require('../controllers/ahorroKidsController')
const cajaChica     = require('../controllers/cajaChicaController')
const reportes      = require('../controllers/reportesController')
const cuentasAhorro = require('../controllers/cuentasAhorroController')
const cuentasCorriente = require('../controllers/cuentasCorrienteController')
const transferencias = require('../controllers/transferenciasController')
const tarjetas      = require('../controllers/tarjetasController')
const solicitudes   = require('../controllers/solicitudesController')
const notificaciones = require('../controllers/notificacionesController')
const auditoria     = require('../controllers/auditoriaController')
const chat          = require('../controllers/chatController')

// ── AUTH ─────────────────────────────────────────────────────
router.post('/auth/login',                  auth.login)
router.get ('/auth/perfil',                 verificarToken, auth.perfil)
router.put ('/auth/perfil',                 verificarToken, auth.actualizarPerfil)
router.post('/auth/cambiar-password',       verificarToken, auth.cambiarPassword)
router.post('/auth/registro',               opcionalToken, auth.registrar)
router.get ('/auth/usuarios',               verificarToken, soloAdministrador, auth.listarUsuarios)
router.get ('/auth/usuarios/:id',           verificarToken, soloAdministrador, auth.obtenerUsuario)
router.put ('/auth/usuarios/:id',           verificarToken, soloAdministrador, auth.actualizarUsuario)
router.patch('/auth/usuarios/:id/estado',   verificarToken, soloAdministrador, auth.cambiarEstadoUsuario)

// ── SOCIOS ───────────────────────────────────────────────────
router.get('/socios/candidatos-cuenta', verificarToken, staff, permisoPersonal('SOCIOS_VER'), socios.listarCandidatosCuenta)
router.get('/socios', verificarToken, permisoPersonal('SOCIOS_VER'), socios.listar)
router.get('/socios/:id', verificarToken, permisoPersonal('SOCIOS_VER'), titular('socio', 'id', socios.obtener))
router.post('/socios', verificarToken, staff, permisoPersonal('SOCIOS_CREAR'), socios.crear)
router.put('/socios/:id', verificarToken, staff, permisoPersonal('SOCIOS_EDITAR'), socios.actualizar)
router.get('/socios/:id/resumen', verificarToken, permisoPersonal('SOCIOS_RESUMEN'), titular('socio', 'id', socios.resumenFinanciero))

// ── PRÉSTAMOS ────────────────────────────────────────────────
router.get('/prestamos/simular', verificarToken, permisoPersonal('PRESTAMOS_VER'), prestamos.simularCuota)
router.get('/prestamos', verificarToken, permisoPersonal('PRESTAMOS_VER'), prestamos.listar)
router.get('/prestamos/:id', verificarToken, permisoPersonal('PRESTAMOS_VER'), prestamos.obtener)
router.post('/prestamos', verificarToken, staff, permisoPersonal('PRESTAMOS_CREAR'), prestamos.crear)
router.post('/prestamos/pago', verificarToken, staff, permisoPersonal('PRESTAMOS_COBRAR'), prestamos.registrarPago)

// ── SOLICITUDES DE PRÉSTAMO ──────────────────────────────────
router.get('/solicitudes', verificarToken, permisoPersonal('SOLICITUDES_VER'), solicitudes.listar)
router.post('/solicitudes', verificarToken, permisoPersonal('SOLICITUDES_CREAR'), solicitudes.crear)
router.patch('/solicitudes/:id/revisar', verificarToken, staff, permisoPersonal('SOLICITUDES_EDITAR'), solicitudes.revisar)

// ── APORTACIONES ─────────────────────────────────────────────
router.get('/aportaciones', verificarToken, permisoPersonal('APORTACIONES_VER'), aportaciones.listar)
router.post('/aportaciones', verificarToken, staff, permisoPersonal('APORTACIONES_CREAR'), aportaciones.crear)
router.get('/aportaciones/resumen/:anio', verificarToken, permisoPersonal('APORTACIONES_VER'), aportaciones.resumenAnual)

// ── AHORRO KIDS ──────────────────────────────────────────────
router.get('/ahorro-kids', verificarToken, permisoPersonal('AHORRO_KIDS_VER'), ahorroKids.listar)
router.post('/ahorro-kids', verificarToken, staff, permisoPersonal('AHORRO_KIDS_CREAR'), ahorroKids.crear)
router.post('/ahorro-kids/:id/depositar', verificarToken, permisoPersonal('AHORRO_KIDS_DEPOSITAR'), ahorroKids.depositar)
router.get('/ahorro-kids/:id/historial', verificarToken, permisoPersonal('AHORRO_KIDS_VER'), titular('kids', 'id', ahorroKids.historial))

// ── CAJA CHICA ───────────────────────────────────────────────
router.get('/caja-chica', verificarToken, permisoPersonal('CAJA_VER'), staff, cajaChica.listar)
router.post('/caja-chica', verificarToken, staff, permisoPersonal('CAJA_CREAR'), cajaChica.crear)
router.delete('/caja-chica/:id', verificarToken, staff, permisoPersonal('CAJA_ELIMINAR'), cajaChica.eliminar)
router.get('/caja-chica/saldo', verificarToken, permisoPersonal('CAJA_VER'), staff, cajaChica.saldo)
router.get('/caja-chica/categorias', verificarToken, permisoPersonal('CAJA_VER'), staff, cajaChica.categorias)
router.get('/caja-chica/resumen', verificarToken, permisoPersonal('CAJA_VER'), staff, cajaChica.resumenCategoria)

// ── CUENTAS DE AHORRO ────────────────────────────────────────
router.get('/cuentas-ahorro', verificarToken, staff, permisoPersonal('AHORRO_VER'), cuentasAhorro.listar)
router.get('/cuentas-ahorro/socio/:socioId', verificarToken, permisoPersonal('AHORRO_VER'), titular('socio', 'socioId', cuentasAhorro.obtenerPorSocio))
router.get('/cuentas-ahorro/:id', verificarToken, permisoPersonal('AHORRO_VER'), titular('ahorro', 'id', cuentasAhorro.obtener))
router.post('/cuentas-ahorro', verificarToken, staff, permisoPersonal('AHORRO_CREAR'), cuentasAhorro.crear)
router.post('/cuentas-ahorro/:id/depositar', verificarToken, staff, permisoPersonal('AHORRO_DEPOSITAR'), cuentasAhorro.depositar)
router.post('/cuentas-ahorro/:id/retirar', verificarToken, staff, permisoPersonal('AHORRO_RETIRAR'), cuentasAhorro.retirar)
router.get('/cuentas-ahorro/:id/extracto', verificarToken, permisoPersonal('AHORRO_VER'), titular('ahorro', 'id', cuentasAhorro.extracto))
router.patch('/cuentas-ahorro/:id/estado', verificarToken, staff, permisoPersonal('AHORRO_EDITAR'), cuentasAhorro.cambiarEstado)

// ── CUENTAS CORRIENTE ────────────────────────────────────────
router.get('/cuentas-corriente', verificarToken, staff, permisoPersonal('CORRIENTE_VER'), cuentasCorriente.listar)
router.get('/cuentas-corriente/socio/:socioId', verificarToken, permisoPersonal('CORRIENTE_VER'), titular('socio', 'socioId', cuentasCorriente.obtenerPorSocio))
router.get('/cuentas-corriente/:id', verificarToken, permisoPersonal('CORRIENTE_VER'), titular('corriente', 'id', cuentasCorriente.obtener))
router.post('/cuentas-corriente', verificarToken, staff, permisoPersonal('CORRIENTE_CREAR'), cuentasCorriente.crear)
router.post('/cuentas-corriente/:id/depositar', verificarToken, staff, permisoPersonal('CORRIENTE_DEPOSITAR'), cuentasCorriente.depositar)
router.post('/cuentas-corriente/:id/retirar', verificarToken, staff, permisoPersonal('CORRIENTE_RETIRAR'), cuentasCorriente.retirar)
router.get('/cuentas-corriente/:id/extracto', verificarToken, permisoPersonal('CORRIENTE_VER'), titular('corriente', 'id', cuentasCorriente.extracto))
router.patch('/cuentas-corriente/:id/estado', verificarToken, staff, permisoPersonal('CORRIENTE_EDITAR'), cuentasCorriente.cambiarEstado)

// ── TRANSFERENCIAS ───────────────────────────────────────────
router.post('/transferencias', verificarToken, permisoPersonal('TRANSFERENCIAS_CREAR'), transferencias.transferir)
router.get('/transferencias', verificarToken, permisoPersonal('TRANSFERENCIAS_VER'), transferencias.historial)
router.get('/transferencias/buscar-cuenta', verificarToken, permisoPersonal('TRANSFERENCIAS_VER'), transferencias.buscarCuenta)
router.get('/transferencias/:id', verificarToken, permisoPersonal('TRANSFERENCIAS_VER'), transferencias.obtener)
router.patch('/transferencias/:id/estado', verificarToken, staff, permisoPersonal('TRANSFERENCIAS_EDITAR'), transferencias.actualizarEstado)

// ── TARJETAS ─────────────────────────────────────────────────
router.get('/tarjetas', verificarToken, staff, permisoPersonal('TARJETAS_VER'), tarjetas.listar)
router.get('/tarjetas/socio/:socioId', verificarToken, permisoPersonal('TARJETAS_VER'), titular('socio', 'socioId', tarjetas.obtenerPorSocio))
router.post('/tarjetas', verificarToken, staff, permisoPersonal('TARJETAS_CREAR'), tarjetas.emitir)
router.patch('/tarjetas/:id/estado', verificarToken, staff, permisoPersonal('TARJETAS_EDITAR'), tarjetas.cambiarEstado)

// ── NOTIFICACIONES ───────────────────────────────────────────
router.get ('/notificaciones',              verificarToken, notificaciones.listar)
router.post('/notificaciones',              verificarToken, staff, notificaciones.crear)
router.get ('/notificaciones/no-leidas',    verificarToken, notificaciones.contarNoLeidas)
router.patch('/notificaciones/:id/leer',    verificarToken, notificaciones.marcarLeida)
router.patch('/notificaciones/leer-todas',  verificarToken, notificaciones.marcarTodasLeidas)

// ── AUDITORÍA ────────────────────────────────────────────────
router.get('/auditoria', verificarToken, staff, permisoPersonal('AUDITORIA_VER'), auditoria.listar)

// ── ASISTENTE FINANCIERO (chatbot) ───────────────────────────
router.post('/chat/consultar', verificarToken, staff, permisoPersonal('CHAT_CREAR'), chat.consultar)

// ── REPORTES ─────────────────────────────────────────────────
router.get('/reportes/general', verificarToken, staff, permisoPersonal('REPORTES_VER'), reportes.resumenGeneral)
router.get('/reportes/prestamos', verificarToken, staff, permisoPersonal('REPORTES_VER'), reportes.reportePrestamos)
router.get('/reportes/aportaciones', verificarToken, staff, permisoPersonal('REPORTES_VER'), reportes.reporteAportaciones)
router.get('/reportes/alertas', verificarToken, staff, permisoPersonal('REPORTES_VER'), reportes.alertasCuotas)
router.get('/reportes/amortizacion/:id', verificarToken, staff, permisoPersonal('REPORTES_VER'), reportes.tablaAmortizacion)

module.exports = router
