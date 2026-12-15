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
router.post('/auth/login',                  opcionalToken, auth.login)
router.get ('/auth/perfil',                 verificarToken, auth.perfil)
router.put ('/auth/perfil',                 verificarToken, auth.actualizarPerfil)
router.post('/auth/cambiar-password',       verificarToken, auth.cambiarPassword)
router.post('/auth/registro',               opcionalToken, auth.registrar)
router.get ('/auth/usuarios',               verificarToken, soloAdministrador, auth.listarUsuarios)
router.get ('/auth/usuarios/:id',           verificarToken, soloAdministrador, auth.obtenerUsuario)
router.put ('/auth/usuarios/:id',           verificarToken, soloAdministrador, auth.actualizarUsuario)
router.patch('/auth/usuarios/:id/estado',   verificarToken, soloAdministrador, auth.cambiarEstadoUsuario)

// ── SOCIOS ───────────────────────────────────────────────────
router.get ('/socios/candidatos-cuenta',    verificarToken, staff, socios.listarCandidatosCuenta)
router.get ('/socios',                      verificarToken, socios.listar)
router.get ('/socios/:id',                  verificarToken, socios.obtener)
router.post('/socios',                      verificarToken, staff, socios.crear)
router.put ('/socios/:id',                  verificarToken, staff, socios.actualizar)
router.get ('/socios/:id/resumen',          verificarToken, socios.resumenFinanciero)

// ── PRÉSTAMOS ────────────────────────────────────────────────
router.get ('/prestamos/simular',           verificarToken, prestamos.simularCuota)
router.get ('/prestamos',                   verificarToken, prestamos.listar)
router.get ('/prestamos/:id',               verificarToken, prestamos.obtener)
router.post('/prestamos',                   verificarToken, staff, prestamos.crear)
router.post('/prestamos/pago',              verificarToken, staff, prestamos.registrarPago)

// ── SOLICITUDES DE PRÉSTAMO ──────────────────────────────────
router.get ('/solicitudes',                 verificarToken, solicitudes.listar)
router.post('/solicitudes',                 verificarToken, solicitudes.crear)
router.patch('/solicitudes/:id/revisar',    verificarToken, staff, solicitudes.revisar)

// ── APORTACIONES ─────────────────────────────────────────────
router.get ('/aportaciones',                verificarToken, aportaciones.listar)
router.post('/aportaciones',                verificarToken, staff, aportaciones.crear)
router.get ('/aportaciones/resumen/:anio',  verificarToken, aportaciones.resumenAnual)

// ── AHORRO KIDS ──────────────────────────────────────────────
router.get ('/ahorro-kids',                 verificarToken, ahorroKids.listar)
router.post('/ahorro-kids',                 verificarToken, staff, ahorroKids.crear)
router.post('/ahorro-kids/:id/depositar',   verificarToken, ahorroKids.depositar)
router.get ('/ahorro-kids/:id/historial',   verificarToken, ahorroKids.historial)

// ── CAJA CHICA ───────────────────────────────────────────────
router.get ('/caja-chica',                  verificarToken, cajaChica.listar)
router.post('/caja-chica',                  verificarToken, staff, cajaChica.crear)
router.delete('/caja-chica/:id',            verificarToken, staff, cajaChica.eliminar)
router.get ('/caja-chica/saldo',            verificarToken, cajaChica.saldo)
router.get ('/caja-chica/categorias',       verificarToken, cajaChica.categorias)
router.get ('/caja-chica/resumen',          verificarToken, cajaChica.resumenCategoria)

// ── CUENTAS DE AHORRO ────────────────────────────────────────
router.get ('/cuentas-ahorro',              verificarToken, staff, cuentasAhorro.listar)
router.get ('/cuentas-ahorro/socio/:socioId', verificarToken, cuentasAhorro.obtenerPorSocio)
router.get ('/cuentas-ahorro/:id',          verificarToken, cuentasAhorro.obtener)
router.post('/cuentas-ahorro',              verificarToken, staff, cuentasAhorro.crear)
router.post('/cuentas-ahorro/:id/depositar', verificarToken, staff, cuentasAhorro.depositar)
router.post('/cuentas-ahorro/:id/retirar',  verificarToken, staff, cuentasAhorro.retirar)
router.get ('/cuentas-ahorro/:id/extracto', verificarToken, cuentasAhorro.extracto)
router.patch('/cuentas-ahorro/:id/estado',  verificarToken, staff, cuentasAhorro.cambiarEstado)

// ── CUENTAS CORRIENTE ────────────────────────────────────────
router.get ('/cuentas-corriente',           verificarToken, staff, cuentasCorriente.listar)
router.get ('/cuentas-corriente/socio/:socioId', verificarToken, cuentasCorriente.obtenerPorSocio)
router.get ('/cuentas-corriente/:id',       verificarToken, cuentasCorriente.obtener)
router.post('/cuentas-corriente',           verificarToken, staff, cuentasCorriente.crear)
router.post('/cuentas-corriente/:id/depositar', verificarToken, staff, cuentasCorriente.depositar)
router.post('/cuentas-corriente/:id/retirar', verificarToken, staff, cuentasCorriente.retirar)
router.get ('/cuentas-corriente/:id/extracto', verificarToken, cuentasCorriente.extracto)
router.patch('/cuentas-corriente/:id/estado', verificarToken, staff, cuentasCorriente.cambiarEstado)

// ── TRANSFERENCIAS ───────────────────────────────────────────
router.post('/transferencias',              verificarToken, transferencias.transferir)
router.get ('/transferencias',              verificarToken, transferencias.historial)
router.get ('/transferencias/buscar-cuenta', verificarToken, transferencias.buscarCuenta)
router.get ('/transferencias/:id',          verificarToken, transferencias.obtener)
router.patch('/transferencias/:id/estado',  verificarToken, staff, transferencias.actualizarEstado)

// ── TARJETAS ─────────────────────────────────────────────────
router.get ('/tarjetas',                    verificarToken, staff, tarjetas.listar)
router.get ('/tarjetas/socio/:socioId',     verificarToken, tarjetas.obtenerPorSocio)
router.post('/tarjetas',                    verificarToken, staff, tarjetas.emitir)
router.patch('/tarjetas/:id/estado',        verificarToken, staff, tarjetas.cambiarEstado)

// ── NOTIFICACIONES ───────────────────────────────────────────
router.get ('/notificaciones',              verificarToken, notificaciones.listar)
router.post('/notificaciones',              verificarToken, staff, notificaciones.crear)
router.get ('/notificaciones/no-leidas',    verificarToken, notificaciones.contarNoLeidas)
router.patch('/notificaciones/:id/leer',    verificarToken, notificaciones.marcarLeida)
router.patch('/notificaciones/leer-todas',  verificarToken, notificaciones.marcarTodasLeidas)

// ── AUDITORÍA ────────────────────────────────────────────────
router.get ('/auditoria',                   verificarToken, staff, auditoria.listar)

// ── ASISTENTE FINANCIERO (chatbot) ───────────────────────────
router.post('/chat/consultar',              verificarToken, staff, chat.consultar)

// ── REPORTES ─────────────────────────────────────────────────
router.get ('/reportes/general',            verificarToken, staff, reportes.resumenGeneral)
router.get ('/reportes/prestamos',          verificarToken, staff, reportes.reportePrestamos)
router.get ('/reportes/aportaciones',       verificarToken, staff, reportes.reporteAportaciones)
router.get ('/reportes/alertas',            verificarToken, staff, reportes.alertasCuotas)
router.get ('/reportes/amortizacion/:id',   verificarToken, staff, reportes.tablaAmortizacion)

module.exports = router
