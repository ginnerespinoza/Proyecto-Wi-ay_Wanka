const jwt = require('jsonwebtoken')

const verificarToken = (req, res, next) => {
  const authHeader = req.headers['authorization']
  const token = authHeader && authHeader.split(' ')[1]
  if (!token) return res.status(401).json({ error: 'Token requerido' })
  try {
    req.usuario = jwt.verify(token, process.env.JWT_SECRET)
    next()
  } catch {
    return res.status(403).json({ error: 'Token inválido o expirado' })
  }
}

const soloAdministrador = (req, res, next) => {
  const r = (req.usuario?.rol || '').toLowerCase()
  if (r !== 'administrador') return res.status(403).json({ error: 'Acceso restringido a administradores' })
  next()
}

const staff = (req, res, next) => {
  const r = (req.usuario?.rol || '').toLowerCase()
  if (r !== 'administrador' && r !== 'operador') return res.status(403).json({ error: 'Acceso restringido al personal autorizado' })
  next()
}

const opcionalToken = (req, res, next) => {
  const authHeader = req.headers['authorization']
  const token = authHeader && authHeader.split(' ')[1]
  if (!token) return next()
  try {
    req.usuario = jwt.verify(token, process.env.JWT_SECRET)
  } catch {
    req.usuario = undefined
  }
  next()
}

module.exports = { verificarToken, soloAdministrador, staff, opcionalToken }
