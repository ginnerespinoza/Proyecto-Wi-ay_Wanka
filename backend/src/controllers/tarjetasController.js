const pool = require('../db/pool')
const bcrypt = require('bcrypt')
const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

// Genera número de tarjeta tipo Visa (16 dígitos)
const generarNumeroTarjeta = () => {
  const grupos = Array.from({ length: 4 }, () =>
    Math.floor(1000 + Math.random() * 9000).toString()
  )
  return grupos.join(' ')
}

const enmascarar = (numero) => {
  const partes = numero.split(' ')
  return `**** **** **** ${partes[3]}`
}

const generarCVV = () => Math.floor(100 + Math.random() * 900).toString()

// ── Listar tarjetas ──────────────────────────────────────────
const listar = async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT t.id, t.socio_id, t.tipo_tarjeta, t.numero_enmascarado,
              t.titular, t.fecha_vencimiento, t.fecha_emision,
              t.limite_credito, t.saldo_utilizado, t.tipo_cuenta,
              eg.codigo AS estado_codigo,
              s.nombres, s.apellidos, s.codigo AS codigo_socio
       FROM tarjetas t
       JOIN socios s ON s.id = t.socio_id
       JOIN estados_generales eg ON eg.id = t.estado_id
       ORDER BY t.creado_en DESC`
    )
    res.json(r.rows)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Error al listar tarjetas' })
  }
}

// ── Tarjetas de un socio ─────────────────────────────────────
const obtenerPorSocio = async (req, res, lector) => {
  if (!uuidRe.test(String(req.params.socioId)))
    return res.status(400).json({ error: 'ID de socio inválido' })
  try {
    const r = await lector.query(
      `SELECT t.id, t.tipo_tarjeta, t.numero_enmascarado, t.titular,
              t.fecha_vencimiento, t.fecha_emision, t.limite_credito,
              t.saldo_utilizado, t.tipo_cuenta, eg.codigo AS estado_codigo
       FROM tarjetas t
       JOIN estados_generales eg ON eg.id = t.estado_id
       WHERE t.socio_id = $1
       ORDER BY t.creado_en DESC`,
      [req.params.socioId]
    )
    res.json(r.rows)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Error al obtener tarjetas' })
  }
}

// ── Emitir tarjeta ───────────────────────────────────────────
const emitir = async (req, res) => {
  const { socio_id, tipo_tarjeta, cuenta_id, tipo_cuenta, limite_credito = 0 } = req.body

  if (!socio_id || !uuidRe.test(String(socio_id)))
    return res.status(400).json({ error: 'Socio inválido' })
  if (!['DEBITO', 'CREDITO'].includes(String(tipo_tarjeta).toUpperCase()))
    return res.status(400).json({ error: 'Tipo de tarjeta inválido' })
  if (tipo_tarjeta.toUpperCase() === 'DEBITO' && (!cuenta_id || !tipo_cuenta))
    return res.status(400).json({ error: 'Las tarjetas de débito requieren una cuenta asociada' })

  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    // Verificar socio activo
    const soc = await client.query(
      `SELECT s.nombres || ' ' || s.apellidos AS nombre_completo
       FROM socios s
       JOIN estados_generales eg ON eg.id = s.estado_id AND eg.codigo = 'ACTIVO'
       WHERE s.id = $1`,
      [socio_id]
    )
    if (!soc.rows[0]) {
      await client.query('ROLLBACK')
      return res.status(400).json({ error: 'Socio no encontrado o inactivo' })
    }

    // Generar datos de tarjeta
    let numero_tarjeta
    let existe = true
    while (existe) {
      numero_tarjeta = generarNumeroTarjeta()
      const check = await client.query(
        'SELECT id FROM tarjetas WHERE numero_tarjeta = $1', [numero_tarjeta]
      )
      existe = check.rows.length > 0
    }

    const cvv = generarCVV()
    const cvv_hash = await bcrypt.hash(cvv, 10)
    const numero_enmascarado = enmascarar(numero_tarjeta)
    const titular = soc.rows[0].nombre_completo.toUpperCase()

    // Vencimiento: 4 años desde hoy
    const fechaVenc = new Date()
    fechaVenc.setFullYear(fechaVenc.getFullYear() + 4)
    const fecha_vencimiento = fechaVenc.toISOString().split('T')[0]

    const r = await client.query(
      `INSERT INTO tarjetas
         (socio_id, cuenta_id, tipo_cuenta, tipo_tarjeta, numero_tarjeta,
          numero_enmascarado, titular, fecha_vencimiento, cvv_hash,
          limite_credito, estado_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
         (SELECT id FROM estados_generales WHERE codigo = 'ACTIVO'))
       RETURNING id, tipo_tarjeta, numero_enmascarado, titular,
                 fecha_vencimiento, fecha_emision, limite_credito, tipo_cuenta`,
      [socio_id, cuenta_id || null, tipo_cuenta || null,
       tipo_tarjeta.toUpperCase(), numero_tarjeta, numero_enmascarado,
       titular, fecha_vencimiento, cvv_hash,
       parseFloat(limite_credito) || 0]
    )

    await client.query(
      `INSERT INTO auditoria_acciones (usuario_id, accion, entidad, entidad_id, detalle)
       VALUES ($1, 'EMITIR_TARJETA', 'tarjetas', $2, $3)`,
      [req.usuario.id, r.rows[0].id,
       JSON.stringify({ tipo_tarjeta, socio_id, numero_enmascarado })]
    )

    await client.query('COMMIT')

    // Devolver CVV solo en la emisión (nunca más)
    res.status(201).json({
      ...r.rows[0],
      cvv,
      numero_tarjeta,
      aviso: 'Guarde el CVV en un lugar seguro. No se mostrará nuevamente.'
    })
  } catch (err) {
    await client.query('ROLLBACK')
    console.error(err)
    res.status(500).json({ error: 'Error al emitir tarjeta' })
  } finally {
    client.release()
  }
}

// ── Bloquear / desbloquear tarjeta ───────────────────────────
const cambiarEstado = async (req, res) => {
  if (!uuidRe.test(String(req.params.id)))
    return res.status(400).json({ error: 'ID inválido' })
  const { accion, motivo } = req.body
  if (!['bloquear', 'activar', 'cancelar'].includes(accion))
    return res.status(400).json({ error: 'Acción inválida' })

  const codigoEstado = accion === 'bloquear' ? 'BLOQUEADA'
    : accion === 'cancelar' ? 'CANCELADA' : 'ACTIVO'

  try {
    const r = await pool.query(
      `UPDATE tarjetas
       SET estado_id = (SELECT id FROM estados_generales WHERE codigo = $1),
           actualizado_en = NOW()
       WHERE id = $2 RETURNING id, numero_enmascarado, tipo_tarjeta`,
      [codigoEstado, req.params.id]
    )
    if (!r.rows[0]) return res.status(404).json({ error: 'Tarjeta no encontrada' })

    await pool.query(
      `INSERT INTO auditoria_acciones (usuario_id, accion, entidad, entidad_id, detalle)
       VALUES ($1, $2, 'tarjetas', $3, $4)`,
      [req.usuario.id, `TARJETA_${accion.toUpperCase()}`, req.params.id,
       JSON.stringify({ motivo, estado: codigoEstado })]
    )

    res.json({ mensaje: `Tarjeta ${accion === 'activar' ? 'activada' : accion === 'bloquear' ? 'bloqueada' : 'cancelada'}`, tarjeta: r.rows[0] })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Error al cambiar estado de tarjeta' })
  }
}

module.exports = { listar, obtenerPorSocio, emitir, cambiarEstado }
