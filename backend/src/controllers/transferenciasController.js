const { esPersonal } = require('../middleware/roles')
const pool = require('../db/pool')
const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

// ── Realizar transferencia entre cuentas ────────────────────
const transferir = async (req, res) => {
  const {
    cuenta_origen_id, tipo_origen,
    cuenta_destino_id, tipo_destino,
    monto, descripcion
  } = req.body

  if (typeof cuenta_origen_id !== 'string' || !uuidRe.test(cuenta_origen_id))
    return res.status(400).json({ error: 'Cuenta origen inválida' })
  if (typeof cuenta_destino_id !== 'string' || !uuidRe.test(cuenta_destino_id))
    return res.status(400).json({ error: 'Cuenta destino inválida' })
  if (cuenta_origen_id.toLowerCase() === cuenta_destino_id.toLowerCase())
    return res.status(400).json({ error: 'Las cuentas origen y destino no pueden ser la misma' })
  if (typeof tipo_origen !== 'string' || !['AHORRO', 'CORRIENTE'].includes(tipo_origen.toUpperCase()))
    return res.status(400).json({ error: 'Tipo de cuenta origen inválido' })
  if (typeof tipo_destino !== 'string' || !['AHORRO', 'CORRIENTE'].includes(tipo_destino.toUpperCase()))
    return res.status(400).json({ error: 'Tipo de cuenta destino inválido' })

  const importe = ['string', 'number'].includes(typeof monto) ? String(monto).trim() : ''
  const m = /^\d+(?:\.\d{1,2})?$/.test(importe) ? Number(importe) : NaN
  if (!Number.isFinite(m) || m <= 0 || m > 999999999.99)
    return res.status(400).json({ error: 'Monto inválido' })
  if (!descripcion || !String(descripcion).trim())
    return res.status(400).json({ error: 'La descripción es obligatoria' })

  const tipoOrigen = tipo_origen.toUpperCase()
  const tipoDestino = tipo_destino.toUpperCase()
  const tablaOrigen = tipoOrigen === 'AHORRO' ? 'cuentas_ahorro' : 'cuentas_corriente'
  const tablaDestino = tipoDestino === 'AHORRO' ? 'cuentas_ahorro' : 'cuentas_corriente'

  let client
  let errorDeConexion
  try {
    client = await pool.connect()
    await client.query('BEGIN')

    // Bloquear cuentas en orden consistente para evitar deadlock
    const ids = [cuenta_origen_id.toLowerCase(), cuenta_destino_id.toLowerCase()].sort()
    for (const id of ids) {
      const tabla = id === cuenta_origen_id.toLowerCase() ? tablaOrigen : tablaDestino
      await client.query(`SELECT id FROM ${tabla} WHERE id = $1 FOR UPDATE`, [id])
    }

    // Leer cuenta origen
    const origen = await client.query(
      `SELECT c.*, eg.codigo AS estado_codigo
       FROM ${tablaOrigen} c
       JOIN estados_generales eg ON eg.id = c.estado_id
       WHERE c.id = $1 AND ($2::boolean OR EXISTS (
         SELECT 1 FROM socios s WHERE s.id = c.socio_id AND s.usuario_id = $3
       ))`,
      [cuenta_origen_id, esPersonal(req.usuario), req.usuario.id]
    )
    if (!origen.rows[0]) {
      await client.query('ROLLBACK')
      return res.status(404).json({ error: 'Cuenta origen no encontrada' })
    }
    if (origen.rows[0].estado_codigo !== 'ACTIVO') {
      await client.query('ROLLBACK')
      return res.status(400).json({ error: 'La cuenta origen no está activa' })
    }

    const saldoOrigen = parseFloat(origen.rows[0].saldo)
    const limiteOrigen = tipoOrigen === 'CORRIENTE'
      ? parseFloat(origen.rows[0].limite_sobregiro || 0) : 0
    if (m > saldoOrigen + limiteOrigen) {
      await client.query('ROLLBACK')
      return res.status(400).json({ error: 'Saldo insuficiente en la cuenta origen' })
    }

    // Leer cuenta destino
    const destino = await client.query(
      `SELECT c.*, eg.codigo AS estado_codigo
       FROM ${tablaDestino} c
       JOIN estados_generales eg ON eg.id = c.estado_id
       WHERE c.id = $1`,
      [cuenta_destino_id]
    )
    if (!destino.rows[0]) {
      await client.query('ROLLBACK')
      return res.status(404).json({ error: 'Cuenta destino no encontrada' })
    }
    if (destino.rows[0].estado_codigo !== 'ACTIVO') {
      await client.query('ROLLBACK')
      return res.status(400).json({ error: 'La cuenta destino no está activa' })
    }

    const saldoDestinoAntes = parseFloat(destino.rows[0].saldo)
    const refRes = await client.query('SELECT fn_generar_referencia() AS ref')
    const referencia = refRes.rows[0].ref
    const desc = String(descripcion).trim().slice(0, 300)

    // Movimiento SALIDA en cuenta origen
    await client.query(
      `INSERT INTO movimientos_cuenta
         (cuenta_id, tipo_cuenta, tipo_mov_id, monto, saldo_anterior, saldo_posterior,
          descripcion, referencia, cuenta_destino_id, tipo_cuenta_destino, canal, registrado_por)
       VALUES ($1, $2,
         (SELECT id FROM tipos_movimiento WHERE codigo = 'TRANSFERENCIA'),
         $3, $4, $5, $6, $7, $8, $9, 'PORTAL_WEB', $10)`,
      [cuenta_origen_id, tipoOrigen, m, saldoOrigen, saldoOrigen - m,
       `Transferencia enviada: ${desc}`, referencia,
       cuenta_destino_id, tipoDestino, req.usuario.id]
    )

    // Movimiento ENTRADA en cuenta destino
    await client.query(
      `INSERT INTO movimientos_cuenta
         (cuenta_id, tipo_cuenta, tipo_mov_id, monto, saldo_anterior, saldo_posterior,
          descripcion, referencia, canal, registrado_por)
       VALUES ($1, $2,
         (SELECT id FROM tipos_movimiento WHERE codigo = 'TRANSFERENCIA'),
         $3, $4, $5, $6, $7, 'PORTAL_WEB', $8)`,
      [cuenta_destino_id, tipoDestino, m, saldoDestinoAntes, saldoDestinoAntes + m,
       `Transferencia recibida: ${desc}`, referencia, req.usuario.id]
    )

    // Registrar en tabla transferencias
    await client.query(
      `INSERT INTO transferencias
         (cuenta_origen_id, tipo_origen, cuenta_destino_id, tipo_destino,
          monto, descripcion, referencia, registrado_por)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [cuenta_origen_id, tipoOrigen, cuenta_destino_id, tipoDestino,
       m, desc, referencia, req.usuario.id]
    )

    await client.query('COMMIT')

    // Notificar a emisor y receptor
    try {
      for (const cuentaId of [cuenta_origen_id, cuenta_destino_id]) {
        const userNotif = await pool.query(
          `SELECT u.id FROM cuentas_ahorro ca
           JOIN socios s ON s.id = ca.socio_id
           JOIN usuarios u ON u.id = s.usuario_id
           WHERE ca.id = $1 AND s.usuario_id IS NOT NULL
           UNION
           SELECT u.id FROM cuentas_corriente cc
           JOIN socios s ON s.id = cc.socio_id
           JOIN usuarios u ON u.id = s.usuario_id
           WHERE cc.id = $1 AND s.usuario_id IS NOT NULL`,
          [cuentaId]
        )
        if (userNotif.rows[0]) {
          const esOrigen = cuentaId === cuenta_origen_id
          await pool.query(
            `INSERT INTO notificaciones (usuario_id, tipo, titulo, mensaje, url_accion)
             VALUES ($1, $2, $3, $4, '/cliente')`,
            [userNotif.rows[0].id,
             esOrigen ? 'ADVERTENCIA' : 'EXITO',
             esOrigen ? 'Transferencia enviada' : 'Transferencia recibida',
             esOrigen
               ? `Se transfirió S/ ${m.toFixed(2)} desde su cuenta. Ref: ${referencia}`
               : `Recibió S/ ${m.toFixed(2)} en su cuenta. Ref: ${referencia}`]
          )
        }
      }
    } catch (notifErr) {
      console.error('Error al crear notificaciones de transferencia:', notifErr.message)
    }

    res.json({
      mensaje: 'Transferencia realizada correctamente',
      referencia,
      monto: m,
      saldo_origen: saldoOrigen - m,
      saldo_destino: saldoDestinoAntes + m
    })
  } catch (err) {
    if (client) {
      try { await client.query('ROLLBACK') }
      catch (error) { errorDeConexion = error }
    }
    console.error(err)
    res.status(500).json({ error: 'Error al realizar transferencia' })
  } finally {
    client?.release(errorDeConexion)
  }
}

// ── Historial de transferencias ──────────────────────────────
const historial = async (req, res) => {
  try {
    const { cuenta_id, estado, desde, hasta, limit = 50 } = req.query
    let q = `SELECT t.*,
               COALESCE(ca_o.numero_cuenta, cc_o.numero_cuenta) AS num_origen,
               COALESCE(ca_d.numero_cuenta, cc_d.numero_cuenta) AS num_destino,
               s_o.nombres || ' ' || s_o.apellidos AS titular_origen,
               s_d.nombres || ' ' || s_d.apellidos AS titular_destino,
               u.nombre || ' ' || u.apellido AS registrado_por_nombre
             FROM transferencias t
             LEFT JOIN cuentas_ahorro ca_o ON ca_o.id = t.cuenta_origen_id
             LEFT JOIN cuentas_corriente cc_o ON cc_o.id = t.cuenta_origen_id
             LEFT JOIN cuentas_ahorro ca_d ON ca_d.id = t.cuenta_destino_id
             LEFT JOIN cuentas_corriente cc_d ON cc_d.id = t.cuenta_destino_id
             LEFT JOIN socios s_o ON s_o.id = COALESCE(ca_o.socio_id, cc_o.socio_id)
             LEFT JOIN socios s_d ON s_d.id = COALESCE(ca_d.socio_id, cc_d.socio_id)
             LEFT JOIN usuarios u ON u.id = t.registrado_por
             WHERE ($1::boolean OR $2 IN (s_o.usuario_id, s_d.usuario_id))`
    const params = [esPersonal(req.usuario), req.usuario.id]
    if (cuenta_id) {
      params.push(cuenta_id)
      q += ` AND (t.cuenta_origen_id = $${params.length} OR t.cuenta_destino_id = $${params.length})`
    }
    if (estado) { params.push(estado); q += ` AND t.estado = $${params.length}` }
    if (desde) { params.push(desde); q += ` AND t.creado_en >= $${params.length}` }
    if (hasta) { params.push(hasta); q += ` AND t.creado_en <= $${params.length}` }
    q += ` ORDER BY t.creado_en DESC LIMIT $${params.length + 1}`
    params.push(Math.min(parseInt(limit, 10) || 50, 200))
    const r = await pool.query(q, params)
    res.json(r.rows)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Error al obtener historial' })
  }
}

// ── Buscar cuenta destino por número ────────────────────────
const buscarCuenta = async (req, res) => {
  const { numero } = req.query
  if (!numero || String(numero).trim().length < 5)
    return res.status(400).json({ error: 'Número de cuenta inválido' })
  try {
    const num = String(numero).trim()
    const ahorro = await pool.query(
      `SELECT ca.id, ca.numero_cuenta, 'AHORRO' AS tipo,
              s.nombres || ' ' || s.apellidos AS titular, s.codigo
       FROM cuentas_ahorro ca
       JOIN socios s ON s.id = ca.socio_id
       JOIN estados_generales eg ON eg.id = ca.estado_id AND eg.codigo = 'ACTIVO'
       WHERE ca.numero_cuenta = $1`,
      [num]
    )
    if (ahorro.rows[0]) return res.json(ahorro.rows[0])

    const corriente = await pool.query(
      `SELECT cc.id, cc.numero_cuenta, 'CORRIENTE' AS tipo,
              s.nombres || ' ' || s.apellidos AS titular, s.codigo
       FROM cuentas_corriente cc
       JOIN socios s ON s.id = cc.socio_id
       JOIN estados_generales eg ON eg.id = cc.estado_id AND eg.codigo = 'ACTIVO'
       WHERE cc.numero_cuenta = $1`,
      [num]
    )
    if (corriente.rows[0]) return res.json(corriente.rows[0])

    res.status(404).json({ error: 'Cuenta no encontrada' })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Error al buscar cuenta' })
  }
}

// ── Obtener detalle de una transferencia ─────────────────────
const obtener = async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT t.*,
              COALESCE(ca_o.numero_cuenta, cc_o.numero_cuenta) AS num_origen,
              COALESCE(ca_d.numero_cuenta, cc_d.numero_cuenta) AS num_destino,
              s_o.nombres || ' ' || s_o.apellidos AS titular_origen,
              s_d.nombres || ' ' || s_d.apellidos AS titular_destino,
              s_o.codigo AS codigo_origen,
              s_d.codigo AS codigo_destino,
              s_o.telefono AS telefono_origen,
              s_d.telefono AS telefono_destino,
              u.nombre || ' ' || u.apellido AS registrado_por_nombre,
              u.correo AS registrado_por_correo
       FROM transferencias t
       LEFT JOIN cuentas_ahorro ca_o ON ca_o.id = t.cuenta_origen_id
       LEFT JOIN cuentas_corriente cc_o ON cc_o.id = t.cuenta_origen_id
       LEFT JOIN cuentas_ahorro ca_d ON ca_d.id = t.cuenta_destino_id
       LEFT JOIN cuentas_corriente cc_d ON cc_d.id = t.cuenta_destino_id
       LEFT JOIN socios s_o ON s_o.id = COALESCE(ca_o.socio_id, cc_o.socio_id)
       LEFT JOIN socios s_d ON s_d.id = COALESCE(ca_d.socio_id, cc_d.socio_id)
       LEFT JOIN usuarios u ON u.id = t.registrado_por
       WHERE t.id = $1 AND ($2::boolean OR $3 IN (s_o.usuario_id, s_d.usuario_id))`,
      [req.params.id, esPersonal(req.usuario), req.usuario.id]
    )
    if (!r.rows[0]) return res.status(404).json({ error: 'Transferencia no encontrada' })
    res.json(r.rows[0])
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Error al obtener transferencia' })
  }
}

// ── Actualizar estado de transferencia (admin) ──────────────
const actualizarEstado = async (req, res) => {
  const { id } = req.params
  const { estado } = req.body

  if (!['REVERTIDA', 'FALLIDA'].includes(estado))
    return res.status(400).json({ error: 'Estado inválido. Use REVERTIDA o FALLIDA' })

  if (!uuidRe.test(String(id)))
    return res.status(400).json({ error: 'ID inválido' })

  let client
  let falloRollback
  let enTransaccion = false
  try {
    client = await pool.connect()
    await client.query('BEGIN')
    enTransaccion = true

    const t = await client.query('SELECT * FROM transferencias WHERE id = $1 FOR UPDATE', [id])
    if (!t.rows[0]) {
      await client.query('ROLLBACK')
      return res.status(404).json({ error: 'Transferencia no encontrada' })
    }

    const transfer = t.rows[0]
    const monto = parseFloat(transfer.monto)
    const tipoOrigen = transfer.tipo_origen
    const tipoDestino = transfer.tipo_destino
    const tablaOrigen = tipoOrigen === 'AHORRO' ? 'cuentas_ahorro' : 'cuentas_corriente'
    const tablaDestino = tipoDestino === 'AHORRO' ? 'cuentas_ahorro' : 'cuentas_corriente'

    // ── REVERTIR ──
    if (estado === 'REVERTIDA') {
      if (transfer.estado !== 'COMPLETADA') {
        await client.query('ROLLBACK')
        return res.status(400).json({ error: 'Solo se puede revertir una transferencia completada' })
      }

      // Bloquear cuentas en orden consistente
      const ids = [transfer.cuenta_origen_id, transfer.cuenta_destino_id].sort()
      for (const cid of ids) {
        const tabla = cid === transfer.cuenta_origen_id ? tablaOrigen : tablaDestino
        await client.query(`SELECT id FROM ${tabla} WHERE id = $1 FOR UPDATE`, [cid])
      }

      // Leer cuenta origen (receptor original, ahora hay que devolverle)
      const origen = await client.query(
        `SELECT c.*, eg.codigo AS estado_codigo
         FROM ${tablaOrigen} c
         JOIN estados_generales eg ON eg.id = c.estado_id
         WHERE c.id = $1`,
        [transfer.cuenta_origen_id]
      )
      if (!origen.rows[0]) {
        await client.query('ROLLBACK')
        return res.status(404).json({ error: 'Cuenta origen no encontrada' })
      }
      if (origen.rows[0].estado_codigo !== 'ACTIVO') {
        await client.query('ROLLBACK')
        return res.status(400).json({ error: 'La cuenta origen ya no está activa' })
      }

      // Leer cuenta destino
      const destino = await client.query(
        `SELECT c.*, eg.codigo AS estado_codigo
         FROM ${tablaDestino} c
         JOIN estados_generales eg ON eg.id = c.estado_id
         WHERE c.id = $1`,
        [transfer.cuenta_destino_id]
      )
      if (!destino.rows[0]) {
        await client.query('ROLLBACK')
        return res.status(404).json({ error: 'Cuenta destino no encontrada' })
      }
      if (destino.rows[0].estado_codigo !== 'ACTIVO') {
        await client.query('ROLLBACK')
        return res.status(400).json({ error: 'La cuenta destino ya no está activa' })
      }

      const saldoOrigen = parseFloat(origen.rows[0].saldo)
      const saldoDestino = parseFloat(destino.rows[0].saldo)
      const refReversion = `REV-${transfer.referencia}`

      // Validar que el receptor tenga saldo suficiente para devolver
      if (monto > saldoDestino) {
        await client.query('ROLLBACK')
        return res.status(400).json({
          error: `La cuenta destino (receptor) no tiene saldo suficiente para revertir. Saldo actual: S/ ${saldoDestino.toFixed(2)}, monto a revertir: S/ ${monto.toFixed(2)}`
        })
      }

      // Movimiento REVERSIÓN: SALIDA del receptor (se debita lo recibido)
      await client.query(
        `INSERT INTO movimientos_cuenta
           (cuenta_id, tipo_cuenta, tipo_mov_id, monto, saldo_anterior, saldo_posterior,
            descripcion, referencia, cuenta_destino_id, tipo_cuenta_destino, canal, registrado_por)
         VALUES ($1, $2,
           (SELECT id FROM tipos_movimiento WHERE codigo = 'REVERSION'),
           $3, $4, $5, $6, $7, $8, $9, 'PORTAL_WEB', $10)`,
        [transfer.cuenta_destino_id, tipoDestino, monto, saldoDestino, saldoDestino - monto,
         `Reversión de transferencia: ${transfer.descripcion || ''}`.trim(), refReversion,
         transfer.cuenta_origen_id, tipoOrigen, req.usuario.id]
      )

      // Movimiento REVERSIÓN: ENTRADA al emisor (se le devuelve)
      await client.query(
        `INSERT INTO movimientos_cuenta
           (cuenta_id, tipo_cuenta, tipo_mov_id, monto, saldo_anterior, saldo_posterior,
            descripcion, referencia, canal, registrado_por)
         VALUES ($1, $2,
           (SELECT id FROM tipos_movimiento WHERE codigo = 'REVERSION'),
           $3, $4, $5, $6, $7, 'PORTAL_WEB', $8)`,
        [transfer.cuenta_origen_id, tipoOrigen, monto, saldoOrigen, saldoOrigen + monto,
         `Devolución por reversión de transferencia: ${transfer.descripcion || ''}`.trim(), refReversion,
         req.usuario.id]
      )

      // Conciliar los dos saldos persistidos antes de confirmar la devolución.
      const { rows: [saldos] } = await client.query(
        `SELECT o.saldo AS origen, d.saldo AS destino
           FROM ${tablaOrigen} o, ${tablaDestino} d
          WHERE o.id=$1 AND d.id=$2 AND o.saldo=$3::numeric+$5::numeric
            AND d.saldo=$4::numeric-$5::numeric`,
        [transfer.cuenta_origen_id, transfer.cuenta_destino_id,
         origen.rows[0].saldo, destino.rows[0].saldo, transfer.monto]
      )
      if (!saldos) throw new Error('Los saldos no concilian con la reversión')

      // Actualizar estado
      await client.query(
        'UPDATE transferencias SET estado = $1 WHERE id = $2',
        ['REVERTIDA', id]
      )

      await client.query('COMMIT')
      enTransaccion = false

      // Notificaciones
      try {
        for (const cuentaId of [transfer.cuenta_origen_id, transfer.cuenta_destino_id]) {
          const userNotif = await client.query(
            `SELECT u.id FROM cuentas_ahorro ca
             JOIN socios s ON s.id = ca.socio_id
             JOIN usuarios u ON u.id = s.usuario_id
             WHERE ca.id = $1 AND s.usuario_id IS NOT NULL
             UNION
             SELECT u.id FROM cuentas_corriente cc
             JOIN socios s ON s.id = cc.socio_id
             JOIN usuarios u ON u.id = s.usuario_id
             WHERE cc.id = $1 AND s.usuario_id IS NOT NULL`,
            [cuentaId]
          )
          if (userNotif.rows[0]) {
            const esOrigen = cuentaId === transfer.cuenta_origen_id
            await client.query(
              `INSERT INTO notificaciones (usuario_id, tipo, titulo, mensaje, url_accion)
               VALUES ($1, $2, $3, $4, '/cliente')`,
              [userNotif.rows[0].id,
               'ADVERTENCIA',
               'Transferencia revertida',
               esOrigen
                 ? `Se devolvió S/ ${monto.toFixed(2)} a su cuenta. Ref: ${transfer.referencia}`
                 : `Se debitó S/ ${monto.toFixed(2)} de su cuenta por reversión. Ref: ${transfer.referencia}`]
            )
          }
        }
      } catch (notifErr) {
        console.error('Error al crear notificaciones de reversión:', notifErr.message)
      }

      res.json({
        mensaje: 'Transferencia revertida correctamente',
        referencia: transfer.referencia,
        monto,
        saldo_origen: Number(saldos.origen),
        saldo_destino: Number(saldos.destino)
      })
      return
    }

    // ── MARCAR COMO FALLIDA ──
    if (estado === 'FALLIDA') {
      if (transfer.estado !== 'PENDIENTE') {
        await client.query('ROLLBACK')
        return res.status(400).json({ error: 'Solo se puede marcar como fallida una transferencia pendiente' })
      }

      await client.query(
        'UPDATE transferencias SET estado = $1 WHERE id = $2',
        ['FALLIDA', id]
      )

      await client.query('COMMIT')
      enTransaccion = false

      // Notificaciones
      try {
        for (const cuentaId of [transfer.cuenta_origen_id, transfer.cuenta_destino_id]) {
          const userNotif = await client.query(
            `SELECT u.id FROM cuentas_ahorro ca
             JOIN socios s ON s.id = ca.socio_id
             JOIN usuarios u ON u.id = s.usuario_id
             WHERE ca.id = $1 AND s.usuario_id IS NOT NULL
             UNION
             SELECT u.id FROM cuentas_corriente cc
             JOIN socios s ON s.id = cc.socio_id
             JOIN usuarios u ON u.id = s.usuario_id
             WHERE cc.id = $1 AND s.usuario_id IS NOT NULL`,
            [cuentaId]
          )
          if (userNotif.rows[0]) {
            await client.query(
              `INSERT INTO notificaciones (usuario_id, tipo, titulo, mensaje, url_accion)
               VALUES ($1, 'ADVERTENCIA', 'Transferencia fallida',
                       $2, '/cliente')`,
              [userNotif.rows[0].id,
               `La transferencia Ref: ${transfer.referencia} por S/ ${monto.toFixed(2)} fue marcada como fallida.`]
            )
          }
        }
      } catch (notifErr) {
        console.error('Error al crear notificaciones de fallida:', notifErr.message)
      }

      const actualizada = await client.query('SELECT * FROM transferencias WHERE id = $1', [id])
      res.json(actualizada.rows[0])
      return
    }
  } catch (err) {
    if (enTransaccion) {
      try { await client.query('ROLLBACK') }
      catch (error) { falloRollback = error; console.error('Error al deshacer la transacción:', error) }
    }
    console.error(err)
    res.status(500).json({ error: 'Error al actualizar estado de transferencia' })
  } finally {
    client?.release(falloRollback)
  }
}

module.exports = { transferir, historial, buscarCuenta, obtener, actualizarEstado }
