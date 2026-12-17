const { esPersonal } = require('./roles')
const jwt = require('jsonwebtoken')

const pool = require('../db/pool')

const verificarToken = async (req, res, next) => {
  const [, token] = /^Bearer (\S+)$/i.exec(req.headers.authorization || '') || []
  if (!token) return res.status(401).json({ error: 'Token requerido' })
  let identidad
  try {
    identidad = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] })
  } catch {
    return res.status(401).json({ error: 'Sesión inválida' })
  }
  if (!Number.isInteger(identidad.version)) return res.status(401).json({ error: 'Renueve su sesión' })
  try {
    const actual = await pool.query(
      `SELECT 1 FROM usuarios u JOIN estados_generales e ON e.id=u.estado_id
       JOIN usuarios_roles ur ON ur.usuario_id=u.id JOIN roles r ON r.id=ur.rol_id
       WHERE u.id=$1 AND u.version_sesion=$2 AND e.codigo='ACTIVO' AND LOWER(r.codigo)=$3
         AND r.estado_id=(SELECT id FROM estados_generales WHERE codigo='ACTIVO')`,
      [identidad.id, identidad.version, identidad.rol])
    if (!actual.rowCount) return res.status(401).json({ error: 'Sesión revocada' })
    req.usuario = identidad
    return next()
  } catch (err) { return next(err) }
}

const soloAdministrador = (req, res, next) => {
  const r = (req.usuario?.rol || '').toLowerCase()
  if (r !== 'administrador') return res.status(403).json({ error: 'Acceso restringido a administradores' })
  next()
}

const staff = (req, res, next) => {
  if (!esPersonal(req.usuario)) return res.status(403).json({ error: 'Acceso restringido al personal autorizado' })
  next()
}

const opcionalToken = (req, res, next) => {
  if (!req.headers.authorization) return next()
  return verificarToken(req, res, next)
}

module.exports = { verificarToken, soloAdministrador, staff, opcionalToken }
