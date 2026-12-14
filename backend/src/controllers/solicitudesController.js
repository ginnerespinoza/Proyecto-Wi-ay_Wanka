const pool = require('../db/pool')
const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

// ── Listar solicitudes (admin ve todas, socio ve las suyas) ──
const listar = async (req, res) => {
  try {
    const esStaff = ['administrador', 'operador'].includes(req.usuario.rol)
    let q = `SELECT sl.*, s.nombres, s.apellidos, s.codigo AS codigo_socio,
               u.nombre || ' ' || u.apellido AS revisado_por_nombre
             FROM solicitudes_prestamo sl
             JOIN socios s ON s.id = sl.socio_id
             LEFT JOIN usuarios u ON u.id = sl.revisado_por`
    const params = []
    if (!esStaff) {
      // El socio solo ve sus propias solicitudes
      const socioRes = await pool.query(
        'SELECT id FROM socios WHERE usuario_id = $1', [req.usuario.id]
      )
      if (!socioRes.rows[0]) return res.json([])
      params.push(socioRes.rows[0].id)
      q += ` WHERE sl.socio_id = $1`
    }
    q += ` ORDER BY sl.creado_en DESC`
    const r = await pool.query(q, params)
    res.json(r.rows)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Error al listar solicitudes' })
  }
}

// ── Crear solicitud (socio o staff) ─────────────────────────
const crear = async (req, res) => {
  const { socio_id, monto_solicitado, num_cuotas, tasa_interes = 0.02, proposito, observaciones_socio } = req.body

  // Si es socio, obtener su socio_id automáticamente
  let idSocio = socio_id
  const esStaff = ['administrador', 'operador'].includes(req.usuario.rol)

  if (!esStaff) {
    const socioRes = await pool.query(
      'SELECT id FROM socios WHERE usuario_id = $1', [req.usuario.id]
    )
    if (!socioRes.rows[0])
      return res.status(400).json({ error: 'No tiene un perfil de socio asociado' })
    idSocio = socioRes.rows[0].id
  }

  if (!idSocio || !uuidRe.test(String(idSocio)))
    return res.status(400).json({ error: 'Socio inválido' })

  const monto = parseFloat(monto_solicitado)
  if (!Number.isFinite(monto) || monto <= 0 || monto > 999999999.99)
    return res.status(400).json({ error: 'Monto inválido' })

  const cuotas = parseInt(num_cuotas, 10)
  if (!Number.isInteger(cuotas) || cuotas < 1 || cuotas > 120)
    return res.status(400).json({ error: 'Número de cuotas inválido (1-120)' })

  try {
    // Verificar que no tenga solicitud pendiente
    const pendiente = await pool.query(
      `SELECT id FROM solicitudes_prestamo WHERE socio_id = $1 AND estado = 'PENDIENTE'`,
      [idSocio]
    )
    if (pendiente.rows.length > 0)
      return res.status(400).json({ error: 'Ya tiene una solicitud de préstamo pendiente de revisión' })

    const r = await pool.query(
      `INSERT INTO solicitudes_prestamo
         (socio_id, monto_solicitado, num_cuotas, tasa_interes, proposito, observaciones_socio)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [idSocio, monto, cuotas, parseFloat(tasa_interes),
       proposito ? String(proposito).slice(0, 300) : null,
       observaciones_socio ? String(observaciones_socio).slice(0, 1000) : null]
    )
    res.status(201).json(r.rows[0])
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Error al crear solicitud' })
  }
}

// ── Revisar solicitud (aprobar / rechazar) ───────────────────
const revisar = async (req, res) => {
  if (!uuidRe.test(String(req.params.id)))
    return res.status(400).json({ error: 'ID inválido' })

  const { accion, observaciones_admin, tasa_interes, num_cuotas } = req.body
  if (!['aprobar', 'rechazar'].includes(accion))
    return res.status(400).json({ error: 'Acción inválida' })

  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    const sol = await client.query(
      `SELECT * FROM solicitudes_prestamo WHERE id = $1 FOR UPDATE`,
      [req.params.id]
    )
    if (!sol.rows[0]) {
      await client.query('ROLLBACK')
      return res.status(404).json({ error: 'Solicitud no encontrada' })
    }
    if (sol.rows[0].estado !== 'PENDIENTE') {
      await client.query('ROLLBACK')
      return res.status(400).json({ error: 'La solicitud ya fue procesada' })
    }

    const nuevoEstado = accion === 'aprobar' ? 'APROBADA' : 'RECHAZADA'

    await client.query(
      `UPDATE solicitudes_prestamo
       SET estado = $1, revisado_por = $2, revisado_en = NOW(),
           observaciones_admin = $3,
           tasa_interes = COALESCE($4, tasa_interes),
           num_cuotas = COALESCE($5, num_cuotas)
       WHERE id = $6`,
      [nuevoEstado, req.usuario.id,
       observaciones_admin ? String(observaciones_admin).slice(0, 1000) : null,
       tasa_interes ? parseFloat(tasa_interes) : null,
       num_cuotas ? parseInt(num_cuotas, 10) : null,
       req.params.id]
    )

    // Si se aprueba, crear el préstamo automáticamente
    let prestamo = null
    if (accion === 'aprobar') {
      const s = sol.rows[0]
      const tasa = tasa_interes ? parseFloat(tasa_interes) : parseFloat(s.tasa_interes)
      const cuotas = num_cuotas ? parseInt(num_cuotas, 10) : s.num_cuotas
      const monto = parseFloat(s.monto_solicitado)

      // Calcular cuota francesa
      const montoCuota = tasa === 0
        ? parseFloat((monto / cuotas).toFixed(2))
        : parseFloat((monto * (tasa * Math.pow(1 + tasa, cuotas)) / (Math.pow(1 + tasa, cuotas) - 1)).toFixed(2))
      const totalPagar = parseFloat((montoCuota * cuotas).toFixed(2))
      const totalInteres = parseFloat((totalPagar - monto).toFixed(2))
      const fechaFin = new Date()
      fechaFin.setMonth(fechaFin.getMonth() + cuotas)

      const pRes = await client.query(
        `INSERT INTO prestamos
           (socio_id, monto, tasa_interes, num_cuotas, monto_cuota, total_interes,
            total_pagar, fecha_desembolso, fecha_fin_estimada, observaciones,
            aprobado_por, estado_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_DATE, $8, $9, $10,
           (SELECT id FROM estados_prestamo WHERE codigo = 'ACTIVO'))
         RETURNING *`,
        [s.socio_id, monto, tasa, cuotas, montoCuota, totalInteres, totalPagar,
         fechaFin.toISOString().split('T')[0],
         s.proposito || null, req.usuario.id]
      )
      prestamo = pRes.rows[0]

      // Depositar el monto del préstamo en la cuenta del socio
      const ctaAhorro = await client.query(
        `SELECT id, saldo FROM cuentas_ahorro
         WHERE socio_id = $1 AND estado_id = (SELECT id FROM estados_generales WHERE codigo='ACTIVO')
         LIMIT 1`, [s.socio_id]
      )
      if (ctaAhorro.rows[0]) {
        const saldoAnt = parseFloat(ctaAhorro.rows[0].saldo)
        await client.query(
          `INSERT INTO movimientos_cuenta
             (cuenta_id, tipo_cuenta, tipo_mov_id, monto, saldo_anterior, saldo_posterior,
              descripcion, referencia, canal, registrado_por)
           VALUES ($1, 'AHORRO',
             (SELECT id FROM tipos_movimiento WHERE codigo = 'DEPOSITO'),
             $2, $3, $4, $5, $6, 'OFICINA', $7)`,
          [ctaAhorro.rows[0].id, monto, saldoAnt, saldoAnt + monto,
           'Desembolso de préstamo', prestamo.id, req.usuario.id]
        )
      } else {
        const ctaCorriente = await client.query(
          `SELECT id, saldo FROM cuentas_corriente
           WHERE socio_id = $1 AND estado_id = (SELECT id FROM estados_generales WHERE codigo='ACTIVO')
           LIMIT 1`, [s.socio_id]
        )
        if (ctaCorriente.rows[0]) {
          const saldoAnt = parseFloat(ctaCorriente.rows[0].saldo)
          await client.query(
            `INSERT INTO movimientos_cuenta
               (cuenta_id, tipo_cuenta, tipo_mov_id, monto, saldo_anterior, saldo_posterior,
                descripcion, referencia, canal, registrado_por)
             VALUES ($1, 'CORRIENTE',
               (SELECT id FROM tipos_movimiento WHERE codigo = 'DEPOSITO'),
               $2, $3, $4, $5, $6, 'OFICINA', $7)`,
            [ctaCorriente.rows[0].id, monto, saldoAnt, saldoAnt + monto,
             'Desembolso de préstamo', prestamo.id, req.usuario.id]
          )
        }
      }

      // Notificar al socio
      const usuarioSocio = await client.query(
        'SELECT usuario_id FROM socios WHERE id = $1', [s.socio_id]
      )
      if (usuarioSocio.rows[0]?.usuario_id) {
        await client.query(
          `INSERT INTO notificaciones (usuario_id, tipo, titulo, mensaje, url_accion)
           VALUES ($1, 'EXITO', 'Préstamo aprobado',
             'Su solicitud de préstamo por S/ ' || $2 || ' ha sido aprobada y desembolsada.',
             '/cliente')`,
          [usuarioSocio.rows[0].usuario_id, monto]
        )
      }
    } else {
      // Notificar rechazo
      const usuarioSocio = await client.query(
        'SELECT usuario_id FROM socios WHERE id = $1', [sol.rows[0].socio_id]
      )
      if (usuarioSocio.rows[0]?.usuario_id) {
        await client.query(
          `INSERT INTO notificaciones (usuario_id, tipo, titulo, mensaje)
           VALUES ($1, 'ADVERTENCIA', 'Solicitud de préstamo rechazada',
             'Su solicitud de préstamo ha sido rechazada. Motivo: ' || $2)`,
          [usuarioSocio.rows[0].usuario_id,
           observaciones_admin || 'Sin observaciones adicionales']
        )
      }
    }

    await client.query('COMMIT')
    res.json({
      mensaje: accion === 'aprobar' ? 'Solicitud aprobada y préstamo desembolsado' : 'Solicitud rechazada',
      prestamo
    })
  } catch (err) {
    await client.query('ROLLBACK')
    console.error(err)
    res.status(500).json({ error: 'Error al procesar solicitud' })
  } finally {
    client.release()
  }
}

module.exports = { listar, crear, revisar }
