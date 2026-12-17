const pool = require('../db/pool')

const listar = async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT ak.*, eg.codigo AS estado, s.nombres AS nombres_socio, s.apellidos AS apellidos_socio, s.codigo AS codigo_socio
       FROM ahorro_kids ak
       JOIN estados_generales eg ON eg.id=ak.estado_id
       JOIN socios s ON s.id=ak.socio_id
       WHERE eg.codigo='ACTIVO' AND ($1::boolean OR s.usuario_id=$2) ORDER BY s.apellidos`, [req.usuario.rol !== 'socio',req.usuario.id]
    )
    res.json(r.rows)
  } catch { res.status(500).json({ error: 'Error al listar ahorros' }) }
}

const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const crear = async (req, res) => {
  const { socio_id, nombre_menor, fecha_nacimiento } = req.body
  if (!socio_id || !uuidRe.test(String(socio_id))) return res.status(400).json({ error: 'Socio inválido' })
  if (!nombre_menor || !String(nombre_menor).trim()) return res.status(400).json({ error: 'Socio y nombre del menor son requeridos' })
  const soc = await pool.query(
    `SELECT s.id FROM socios s
     JOIN estados_generales eg ON eg.id=s.estado_id AND eg.codigo='ACTIVO'
     WHERE s.id=$1`, [socio_id]
  )
  if (!soc.rows[0]) return res.status(400).json({ error: 'Socio no encontrado o inactivo' })
  try {
    const r = await pool.query(
      `INSERT INTO ahorro_kids (socio_id,nombre_menor,fecha_nacimiento,estado_id)
       VALUES ($1,$2,$3,(SELECT id FROM estados_generales WHERE codigo='ACTIVO')) RETURNING *`,
      [socio_id, String(nombre_menor).trim().slice(0, 120), fecha_nacimiento || null]
    )
    res.status(201).json(r.rows[0])
  } catch { res.status(500).json({ error: 'Error al crear cuenta' }) }
}

const depositar = async (req, res) => {
  const { monto, descripcion, fecha } = req.body
  if (!descripcion || !String(descripcion).trim()) return res.status(400).json({ error: 'La glosa del movimiento es obligatoria' })
  if (!monto || monto <= 0) return res.status(400).json({ error: 'Monto inválido' })
  const m = parseFloat(monto)
  if (!Number.isFinite(m) || m <= 0 || m > 999999999.99) return res.status(400).json({ error: 'Monto inválido' })
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const ex = await client.query(`SELECT ak.id FROM ahorro_kids ak JOIN socios s ON s.id=ak.socio_id WHERE ak.id=$1 AND ($2::boolean OR s.usuario_id=$3) FOR UPDATE OF ak,s`, [req.params.id,req.usuario.rol !== 'socio',req.usuario.id])
    if (!ex.rows[0]) {
      await client.query('ROLLBACK')
      return res.status(404).json({ error: 'Cuenta no encontrada' })
    }
    const fechaStr = fecha ? String(fecha).slice(0, 10) : new Date().toISOString().slice(0, 10)
    const mov = await client.query(
      `INSERT INTO movimientos_ahorro (ahorro_id,tipo_id,monto,saldo_anterior,saldo_posterior,descripcion,fecha,registrado_por)
       SELECT $1,(SELECT id FROM tipos_movimiento WHERE codigo='DEPOSITO'),$2,0,0,$3,$4::date,$5
       RETURNING *`,
      [req.params.id, m, String(descripcion).trim().slice(0, 300), fechaStr, req.usuario.id]
    )
    const ahorro = await client.query('SELECT saldo FROM ahorro_kids WHERE id=$1', [req.params.id])
    await client.query('COMMIT')
    res.json({ movimiento: mov.rows[0], saldo_actual: ahorro.rows[0].saldo })
  } catch (err) {
    await client.query('ROLLBACK')
    console.error('Error al registrar depósito de ahorro infantil', err.code)
    res.status(500).json({ error: 'Error al registrar depósito' })
  } finally { client.release() }
}

const historial = async (req, res, lector) => {
  try {
    const r = await lector.query(
      `SELECT ma.*, tm.codigo AS tipo_codigo, tm.nombre AS tipo_nombre
       FROM movimientos_ahorro ma
       JOIN tipos_movimiento tm ON tm.id=ma.tipo_id
       WHERE ma.ahorro_id=$1 ORDER BY ma.fecha DESC, ma.creado_en DESC`,
      [req.params.id]
    )
    res.json(r.rows)
  } catch { res.status(500).json({ error: 'Error al obtener historial' }) }
}

module.exports = { listar, crear, depositar, historial }
