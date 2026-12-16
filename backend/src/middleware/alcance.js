const pool = require('../db/pool')
const { esPersonal } = require('./roles')

// El permiso pertenece al rol activo de la sesión, nunca a un rol enviado por el cliente.
const permisoPersonal = codigo => async (req, res, next) => {
  if (req.usuario.rol === 'socio') return next()
  if (!esPersonal(req.usuario)) return res.sendStatus(403)
  try {
    const permiso = await pool.query(
      `SELECT 1 FROM usuarios_roles ur JOIN roles r ON r.id=ur.rol_id
       JOIN roles_permisos rp ON rp.rol_id=r.id JOIN permisos p ON p.id=rp.permiso_id
       WHERE ur.usuario_id=$1 AND lower(r.codigo)=$2 AND p.codigo=$3`,
      [req.usuario.id, req.usuario.rol, codigo])
    if (!permiso.rowCount) return res.status(403).json({error:'Permiso insuficiente'})
    return next()
  } catch (err) { return next(err) }
}

const recursos = {
  socio: 'SELECT 1 FROM socios s WHERE s.id=$1 AND ($3::boolean OR s.usuario_id=$2)',
  ahorro: 'SELECT 1 FROM cuentas_ahorro c JOIN socios s ON s.id=c.socio_id WHERE c.id=$1 AND ($3::boolean OR s.usuario_id=$2)',
  corriente: 'SELECT 1 FROM cuentas_corriente c JOIN socios s ON s.id=c.socio_id WHERE c.id=$1 AND ($3::boolean OR s.usuario_id=$2)',
  kids: 'SELECT 1 FROM ahorro_kids c JOIN socios s ON s.id=c.socio_id WHERE c.id=$1 AND ($3::boolean OR s.usuario_id=$2)'
}
const titular = (tipo, parametro, leer) => async (req, res, next) => {
  const id = req.params[parametro]
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))
    return res.status(400).json({error:'Identificador inválido'})
  let client
  let liberarConError
  try {
    client = await pool.connect()
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')
    const recurso = await client.query(recursos[tipo], [id, req.usuario.id, esPersonal(req.usuario)])
    if (!recurso.rowCount) return res.status(404).json({error:'Recurso no disponible'})
    await leer(req, res, client)
  } catch (err) {
    return next(err)
  } finally {
    if (client) {
      try { await client.query('ROLLBACK') } catch (err) { liberarConError = err }
      client.release(liberarConError)
    }
  }
}
module.exports = { permisoPersonal, titular }
