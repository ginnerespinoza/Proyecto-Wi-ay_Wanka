const pool = require('../db/pool')

const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const listarCandidatosCuenta = async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT u.id, u.nombre, u.apellido, u.correo
       FROM usuarios u
       JOIN usuarios_roles ur ON ur.usuario_id = u.id
       JOIN roles ro ON ro.id = ur.rol_id AND ro.codigo = 'SOCIO'
       JOIN estados_generales eg ON eg.id = u.estado_id AND eg.codigo = 'ACTIVO'
       LEFT JOIN socios s ON s.usuario_id = u.id
       WHERE s.id IS NULL
       ORDER BY u.apellido, u.nombre`
    )
    res.json(r.rows)
  } catch { res.status(500).json({ error: 'Error al listar candidatos' }) }
}

const listar = async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT s.*, eg.codigo AS estado FROM socios s
       JOIN estados_generales eg ON eg.id = s.estado_id
       WHERE ($1::boolean OR s.usuario_id=$2) ORDER BY s.apellidos, s.nombres`, [req.usuario.rol !== 'socio', req.usuario.id]
    )
    res.json(r.rows)
  } catch { res.status(500).json({ error: 'Error al listar socios' }) }
}

const obtener = async (req, res, lector) => {
  try {
    const r = await lector.query(
      `SELECT s.*, eg.codigo AS estado FROM socios s
       JOIN estados_generales eg ON eg.id = s.estado_id
       WHERE s.id=$1`, [req.params.id]
    )
    if (!r.rows[0]) return res.status(404).json({ error: 'Socio no encontrado' })
    res.json(r.rows[0])
  } catch { res.status(500).json({ error: 'Error al obtener socio' }) }
}

const crear = async (req, res) => {
  const { codigo, nombres, apellidos, dni, telefono, direccion, fecha_nacimiento, fecha_ingreso, usuario_id } = req.body
  if (!codigo || !nombres || !apellidos || !dni) return res.status(400).json({ error: 'Código, nombres, apellidos y DNI son requeridos' })
  const dniClean = String(dni).replace(/\D/g, '')
  if (dniClean.length < 8 || dniClean.length > 15) return res.status(400).json({ error: 'DNI inválido' })
  if (usuario_id) {
    if (!uuidRe.test(String(usuario_id))) return res.status(400).json({ error: 'Identificador de usuario inválido' })
    const u = await pool.query(
      `SELECT u.id FROM usuarios u
       JOIN estados_generales eg ON eg.id = u.estado_id AND eg.codigo = 'ACTIVO'
       WHERE u.id=$1`, [usuario_id]
    )
    if (!u.rows[0]) return res.status(400).json({ error: 'Usuario no encontrado o inactivo' })
    const ya = await pool.query('SELECT id FROM socios WHERE usuario_id=$1', [usuario_id])
    if (ya.rows.length > 0) return res.status(400).json({ error: 'Ese usuario ya está vinculado a otro socio' })
  }
  try {
    const r = await pool.query(
      `INSERT INTO socios (codigo,nombres,apellidos,dni,telefono,direccion,fecha_nacimiento,fecha_ingreso,estado_id,usuario_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,(SELECT id FROM estados_generales WHERE codigo='ACTIVO'),$9)
       RETURNING *`,
      [String(codigo).trim(), String(nombres).trim(), String(apellidos).trim(), dniClean, telefono || null, direccion || null, fecha_nacimiento || null, fecha_ingreso || new Date(), usuario_id || null]
    )
    res.status(201).json(r.rows[0])
  } catch (err) {
    if (err.code === '23505') return res.status(400).json({ error: 'Código, DNI o vínculo de usuario ya registrado' })
    res.status(500).json({ error: 'Error al crear socio' })
  }
}

const actualizar = async (req, res) => {
  const { nombres, apellidos, telefono, direccion, fecha_nacimiento, estado, usuario_id } = req.body
  if (!uuidRe.test(String(req.params.id))) return res.status(400).json({ error: 'Identificador inválido' })
  const cur = await pool.query('SELECT usuario_id FROM socios WHERE id=$1', [req.params.id])
  if (!cur.rows[0]) return res.status(404).json({ error: 'Socio no encontrado' })
  let nuevoUsuarioId = cur.rows[0].usuario_id
  if (Object.prototype.hasOwnProperty.call(req.body, 'usuario_id')) {
    if (usuario_id === null || usuario_id === '') nuevoUsuarioId = null
    else {
      if (!uuidRe.test(String(usuario_id))) return res.status(400).json({ error: 'Identificador de usuario inválido' })
      const u = await pool.query(
        `SELECT u.id FROM usuarios u
         JOIN estados_generales eg ON eg.id = u.estado_id AND eg.codigo = 'ACTIVO'
         WHERE u.id=$1`, [usuario_id]
      )
      if (!u.rows[0]) return res.status(400).json({ error: 'Usuario no encontrado o inactivo' })
      const ya = await pool.query('SELECT id FROM socios WHERE usuario_id=$1 AND id<>$2', [usuario_id, req.params.id])
      if (ya.rows.length > 0) return res.status(400).json({ error: 'Ese usuario ya está vinculado a otro socio' })
      nuevoUsuarioId = usuario_id
    }
  }
  try {
    const r = await pool.query(
      `UPDATE socios SET nombres=$1, apellidos=$2, telefono=$3, direccion=$4,
       fecha_nacimiento=$5,
       estado_id=(SELECT id FROM estados_generales WHERE codigo=$6),
       usuario_id=$7,
       actualizado_en=NOW()
       WHERE id=$8 RETURNING *`,
      [nombres, apellidos, telefono, direccion, fecha_nacimiento, (estado || 'ACTIVO').toUpperCase(), nuevoUsuarioId, req.params.id]
    )
    if (!r.rows[0]) return res.status(404).json({ error: 'Socio no encontrado' })
    res.json(r.rows[0])
  } catch (err) {
    if (err.code === '23505') return res.status(400).json({ error: 'El usuario ya está asignado a otro socio' })
    res.status(500).json({ error: 'Error al actualizar socio' })
  }
}

const resumenFinanciero = async (req, res, lector) => {
  try {
    const r = await lector.query('SELECT * FROM v_estado_financiero_socio WHERE socio_id=$1', [req.params.id])
    const prestamos = await lector.query(
      `SELECT p.*, ep.codigo AS estado,
         COUNT(c.id) FILTER (WHERE ec.codigo='VENCIDO') AS cuotas_vencidas,
         COUNT(c.id) FILTER (WHERE ec.codigo='PENDIENTE') AS cuotas_pendientes,
         COUNT(c.id) FILTER (WHERE ec.codigo='PAGADO') AS cuotas_pagadas
       FROM prestamos p
       JOIN estados_prestamo ep ON ep.id=p.estado_id
       LEFT JOIN cuotas c ON c.prestamo_id=p.id
       LEFT JOIN estados_cuota ec ON ec.id=c.estado_id
       WHERE p.socio_id=$1 GROUP BY p.id,ep.codigo ORDER BY p.creado_en DESC`, [req.params.id]
    )
    const aportaciones = await lector.query(
      `SELECT COUNT(*) AS total_pagos, COALESCE(SUM(monto),0) AS total_monto
       FROM aportaciones WHERE socio_id=$1 AND anio=EXTRACT(YEAR FROM NOW())`, [req.params.id]
    )
    const ahorro = await lector.query(
      `SELECT ak.*, eg.codigo AS estado FROM ahorro_kids ak
       JOIN estados_generales eg ON eg.id=ak.estado_id
       WHERE ak.socio_id=$1 AND eg.codigo='ACTIVO'`, [req.params.id]
    )
    res.json({
      resumen: r.rows[0],
      prestamos: prestamos.rows,
      aportaciones: aportaciones.rows[0],
      ahorro_kids: ahorro.rows
    })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Error al obtener resumen' })
  }
}

module.exports = { listar, obtener, crear, actualizar, resumenFinanciero, listarCandidatosCuenta }
