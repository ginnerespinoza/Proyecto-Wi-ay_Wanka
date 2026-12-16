const pool = require('../db/pool')
const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

// ── Listar todas las cuentas de ahorro ──────────────────────
const listar = async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT ca.*, s.nombres, s.apellidos, s.codigo AS codigo_socio, s.dni,
              eg.codigo AS estado_codigo
       FROM cuentas_ahorro ca
       JOIN socios s ON s.id = ca.socio_id
       JOIN estados_generales eg ON eg.id = ca.estado_id
       ORDER BY ca.creado_en DESC`
    )
    res.json(r.rows)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Error al listar cuentas de ahorro' })
  }
}

// ── Obtener una cuenta por ID ────────────────────────────────
const obtener = async (req, res, lector) => {
  if (!uuidRe.test(String(req.params.id)))
    return res.status(400).json({ error: 'ID inválido' })
  try {
    const r = await lector.query(
      `SELECT ca.*, s.nombres, s.apellidos, s.codigo AS codigo_socio, s.dni,
              eg.codigo AS estado_codigo
       FROM cuentas_ahorro ca
       JOIN socios s ON s.id = ca.socio_id
       JOIN estados_generales eg ON eg.id = ca.estado_id
       WHERE ca.id = $1`,
      [req.params.id]
    )
    if (!r.rows[0]) return res.status(404).json({ error: 'Cuenta no encontrada' })
    res.json(r.rows[0])
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Error al obtener cuenta' })
  }
}

// ── Obtener cuenta(s) de un socio ───────────────────────────
const obtenerPorSocio = async (req, res, lector) => {
  if (!uuidRe.test(String(req.params.socioId)))
    return res.status(400).json({ error: 'ID de socio inválido' })
  try {
    const r = await lector.query(
      `SELECT ca.*, eg.codigo AS estado_codigo
       FROM cuentas_ahorro ca
       JOIN estados_generales eg ON eg.id = ca.estado_id
       WHERE ca.socio_id = $1
       ORDER BY ca.creado_en DESC`,
      [req.params.socioId]
    )
    res.json(r.rows)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Error al obtener cuentas del socio' })
  }
}

// ── Crear cuenta de ahorro ───────────────────────────────────
const crear = async (req, res) => {
  const { socio_id, tipo = 'AHORRO', tasa_interes, observaciones } = req.body
  if (!socio_id || !uuidRe.test(String(socio_id)))
    return res.status(400).json({ error: 'Socio inválido' })
  if (!['AHORRO', 'PLAZO_FIJO'].includes(String(tipo).toUpperCase()))
    return res.status(400).json({ error: 'Tipo de cuenta inválido' })

  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    // Verificar que el socio existe y está activo
    const soc = await client.query(
      `SELECT s.id FROM socios s
       JOIN estados_generales eg ON eg.id = s.estado_id AND eg.codigo = 'ACTIVO'
       WHERE s.id = $1`,
      [socio_id]
    )
    if (!soc.rows[0]) {
      await client.query('ROLLBACK')
      return res.status(400).json({ error: 'Socio no encontrado o inactivo' })
    }

    // Verificar que no tenga ya una cuenta del mismo tipo activa
    const yaExiste = await client.query(
      `SELECT id FROM cuentas_ahorro
       WHERE socio_id = $1 AND tipo = $2
       AND estado_id = (SELECT id FROM estados_generales WHERE codigo = 'ACTIVO')`,
      [socio_id, tipo.toUpperCase()]
    )
    if (yaExiste.rows.length > 0) {
      await client.query('ROLLBACK')
      return res.status(400).json({ error: `El socio ya tiene una cuenta de tipo ${tipo} activa` })
    }

    // Generar número de cuenta
    const numRes = await client.query(`SELECT fn_generar_numero_cuenta('AH') AS num`)
    const numero_cuenta = numRes.rows[0].num

    const tasa = tasa_interes ? parseFloat(tasa_interes) : 0.0025

    const r = await client.query(
      `INSERT INTO cuentas_ahorro
         (socio_id, numero_cuenta, tipo, tasa_interes, observaciones, estado_id)
       VALUES ($1, $2, $3, $4, $5,
         (SELECT id FROM estados_generales WHERE codigo = 'ACTIVO'))
       RETURNING *`,
      [socio_id, numero_cuenta, tipo.toUpperCase(), tasa,
       observaciones ? String(observaciones).slice(0, 500) : null]
    )

    // Registrar en auditoría
    await client.query(
      `INSERT INTO auditoria_acciones (usuario_id, accion, entidad, entidad_id, detalle)
       VALUES ($1, 'CREAR_CUENTA_AHORRO', 'cuentas_ahorro', $2, $3)`,
      [req.usuario.id, r.rows[0].id, JSON.stringify({ numero_cuenta, tipo, socio_id })]
    )

    await client.query('COMMIT')
    res.status(201).json(r.rows[0])
  } catch (err) {
    await client.query('ROLLBACK')
    console.error(err)
    res.status(500).json({ error: 'Error al crear cuenta de ahorro' })
  } finally {
    client.release()
  }
}

// ── Depositar en cuenta de ahorro ───────────────────────────
const depositar = async (req, res) => {
  const { monto, descripcion, canal = 'OFICINA' } = req.body
  if (!uuidRe.test(String(req.params.id)))
    return res.status(400).json({ error: 'ID inválido' })
  const m = parseFloat(monto)
  if (!Number.isFinite(m) || m <= 0 || m > 999999999.99)
    return res.status(400).json({ error: 'Monto inválido' })
  if (!descripcion || !String(descripcion).trim())
    return res.status(400).json({ error: 'La descripción es obligatoria' })

  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    const cuenta = await client.query(
      `SELECT ca.*, eg.codigo AS estado_codigo
       FROM cuentas_ahorro ca
       JOIN estados_generales eg ON eg.id = ca.estado_id
       WHERE ca.id = $1 FOR UPDATE`,
      [req.params.id]
    )
    if (!cuenta.rows[0])
      return res.status(404).json({ error: 'Cuenta no encontrada' })
    if (cuenta.rows[0].estado_codigo !== 'ACTIVO') {
      await client.query('ROLLBACK')
      return res.status(400).json({ error: 'La cuenta no está activa' })
    }

    const saldoAnterior = parseFloat(cuenta.rows[0].saldo)
    const saldoPosterior = saldoAnterior + m

    await client.query(
      `INSERT INTO movimientos_cuenta
         (cuenta_id, tipo_cuenta, tipo_mov_id, monto, saldo_anterior, saldo_posterior,
          descripcion, canal, registrado_por)
       VALUES ($1, 'AHORRO',
         (SELECT id FROM tipos_movimiento WHERE codigo = 'DEPOSITO'),
         $2, $3, $4, $5, $6, $7)`,
      [req.params.id, m, saldoAnterior, saldoPosterior,
       String(descripcion).trim().slice(0, 300), canal, req.usuario.id]
    )

    await client.query('COMMIT')
    res.json({ mensaje: 'Depósito realizado correctamente', saldo_actual: saldoPosterior })
  } catch (err) {
    await client.query('ROLLBACK')
    console.error(err)
    res.status(500).json({ error: 'Error al realizar depósito' })
  } finally {
    client.release()
  }
}

// ── Retirar de cuenta de ahorro ──────────────────────────────
const retirar = async (req, res) => {
  const { monto, descripcion, canal = 'OFICINA' } = req.body
  if (!uuidRe.test(String(req.params.id)))
    return res.status(400).json({ error: 'ID inválido' })
  const m = parseFloat(monto)
  if (!Number.isFinite(m) || m <= 0)
    return res.status(400).json({ error: 'Monto inválido' })
  if (!descripcion || !String(descripcion).trim())
    return res.status(400).json({ error: 'La descripción es obligatoria' })

  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    const cuenta = await client.query(
      `SELECT ca.*, eg.codigo AS estado_codigo
       FROM cuentas_ahorro ca
       JOIN estados_generales eg ON eg.id = ca.estado_id
       WHERE ca.id = $1 FOR UPDATE`,
      [req.params.id]
    )
    if (!cuenta.rows[0])
      return res.status(404).json({ error: 'Cuenta no encontrada' })
    if (cuenta.rows[0].estado_codigo !== 'ACTIVO') {
      await client.query('ROLLBACK')
      return res.status(400).json({ error: 'La cuenta no está activa' })
    }

    const saldoAnterior = parseFloat(cuenta.rows[0].saldo)
    if (m > saldoAnterior) {
      await client.query('ROLLBACK')
      return res.status(400).json({ error: 'Saldo insuficiente' })
    }

    const saldoPosterior = saldoAnterior - m

    await client.query(
      `INSERT INTO movimientos_cuenta
         (cuenta_id, tipo_cuenta, tipo_mov_id, monto, saldo_anterior, saldo_posterior,
          descripcion, canal, registrado_por)
       VALUES ($1, 'AHORRO',
         (SELECT id FROM tipos_movimiento WHERE codigo = 'RETIRO'),
         $2, $3, $4, $5, $6, $7)`,
      [req.params.id, m, saldoAnterior, saldoPosterior,
       String(descripcion).trim().slice(0, 300), canal, req.usuario.id]
    )

    await client.query('COMMIT')
    res.json({ mensaje: 'Retiro realizado correctamente', saldo_actual: saldoPosterior })
  } catch (err) {
    await client.query('ROLLBACK')
    console.error(err)
    res.status(500).json({ error: 'Error al realizar retiro' })
  } finally {
    client.release()
  }
}

// ── Extracto / historial de movimientos ─────────────────────
const extracto = async (req, res, lector) => {
  if (!uuidRe.test(String(req.params.id)))
    return res.status(400).json({ error: 'ID inválido' })
  try {
    const { desde, hasta, limit = 50 } = req.query
    let q = `SELECT * FROM v_extracto_cuenta WHERE cuenta_id = $1 AND tipo_cuenta = 'AHORRO'`
    const params = [req.params.id]
    if (desde) { params.push(desde); q += ` AND creado_en >= $${params.length}` }
    if (hasta) { params.push(hasta); q += ` AND creado_en <= $${params.length}` }
    q += ` ORDER BY creado_en DESC LIMIT $${params.length + 1}`
    params.push(Math.min(parseInt(limit, 10) || 50, 200))
    const r = await lector.query(q, params)
    res.json(r.rows)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Error al obtener extracto' })
  }
}

// ── Cambiar estado de cuenta (bloquear/activar/cerrar) ───────
const cambiarEstado = async (req, res) => {
  if (!uuidRe.test(String(req.params.id)))
    return res.status(400).json({ error: 'ID inválido' })
  const { accion, observaciones } = req.body
  if (!['bloquear', 'activar', 'cerrar'].includes(accion))
    return res.status(400).json({ error: 'Acción inválida' })

  const codigoEstado = accion === 'bloquear' ? 'BLOQUEADA'
    : accion === 'cerrar' ? 'CANCELADA' : 'ACTIVO'

  try {
    const r = await pool.query(
      `UPDATE cuentas_ahorro
       SET estado_id = (SELECT id FROM estados_generales WHERE codigo = $1),
           fecha_cierre = CASE WHEN $1 = 'CANCELADA' THEN CURRENT_DATE ELSE fecha_cierre END,
           observaciones = COALESCE($2, observaciones),
           actualizado_en = NOW()
       WHERE id = $3 RETURNING *`,
      [codigoEstado, observaciones || null, req.params.id]
    )
    if (!r.rows[0]) return res.status(404).json({ error: 'Cuenta no encontrada' })
    res.json({ mensaje: `Cuenta ${accion === 'activar' ? 'activada' : accion === 'bloquear' ? 'bloqueada' : 'cerrada'}`, cuenta: r.rows[0] })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Error al cambiar estado' })
  }
}

module.exports = { listar, obtener, obtenerPorSocio, crear, depositar, retirar, extracto, cambiarEstado }
