const { esPersonal } = require('../middleware/roles')
const pool = require('../db/pool')

const calcularCuotaFrancesa = (monto, tasa, cuotas) => {
  if (tasa === 0) return parseFloat((monto / cuotas).toFixed(2))
  const c = monto * (tasa * Math.pow(1 + tasa, cuotas)) / (Math.pow(1 + tasa, cuotas) - 1)
  return parseFloat(c.toFixed(2))
}

const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const listar = async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT p.*, ep.codigo AS estado, s.nombres, s.apellidos, s.codigo AS codigo_socio,
         COUNT(c.id) FILTER (WHERE ec.codigo='PENDIENTE') AS cuotas_pendientes,
         COUNT(c.id) FILTER (WHERE ec.codigo='VENCIDO')  AS cuotas_vencidas,
         COUNT(c.id) FILTER (WHERE ec.codigo='PAGADO')   AS cuotas_pagadas
       FROM prestamos p
       JOIN estados_prestamo ep ON ep.id=p.estado_id
       JOIN socios s ON s.id=p.socio_id
       LEFT JOIN cuotas c ON c.prestamo_id=p.id
       LEFT JOIN estados_cuota ec ON ec.id=c.estado_id
       WHERE ($1::boolean OR s.usuario_id = $2)
       GROUP BY p.id, ep.codigo, s.nombres, s.apellidos, s.codigo
       ORDER BY p.creado_en DESC`, [esPersonal(req.usuario), req.usuario.id]
    )
    res.json(r.rows)
  } catch (err) { console.error('Error listar préstamos:', err.message); res.status(500).json({ error: 'Error al listar préstamos' }) }
}

const obtener = async (req, res) => {
  try {
    const p = await pool.query(
      `SELECT p.*, ep.codigo AS estado, s.nombres, s.apellidos, s.codigo AS codigo_socio, s.telefono
       FROM prestamos p
       JOIN estados_prestamo ep ON ep.id=p.estado_id
       JOIN socios s ON s.id=p.socio_id
       WHERE p.id=$1 AND ($2::boolean OR s.usuario_id=$3)`, [req.params.id, esPersonal(req.usuario), req.usuario.id]
    )
    if (!p.rows[0]) return res.status(404).json({ error: 'Préstamo no encontrado' })
    const c = await pool.query(
      `SELECT c.id, c.prestamo_id, c.numero_cuota, c.monto_capital, c.monto_interes, c.monto_total,
              c.fecha_vencimiento, c.estado_id, ec.codigo AS estado,
              COALESCE(SUM(pc.monto_pagado),0)::numeric AS total_pagado
       FROM cuotas c
       JOIN estados_cuota ec ON ec.id=c.estado_id
       LEFT JOIN pagos_cuota pc ON pc.cuota_id=c.id
       WHERE c.prestamo_id=$1
       GROUP BY c.id, ec.codigo
        ORDER BY c.numero_cuota`, [req.params.id]
    )
    res.json({ ...p.rows[0], cuotas: c.rows })
  } catch (err) { console.error('Error obtener préstamo:', err.message, err.stack); res.status(500).json({ error: 'Error al obtener préstamo' }) }
}

const crear = async (req, res) => {
  const { socio_id, monto, tasa_interes, num_cuotas, fecha_desembolso, observaciones } = req.body
  if (!socio_id || !uuidRe.test(String(socio_id))) return res.status(400).json({ error: 'Socio inválido' })
  if (!monto || !num_cuotas) return res.status(400).json({ error: 'Socio, monto y número de cuotas son requeridos' })
  const tasa = Number(tasa_interes ?? 2) / 100
  if (!Number.isFinite(tasa) || tasa < 0 || tasa > 1) return res.status(400).json({ error: 'Tasa inválida' })
  const montoNum = Number(monto)
  const cuotasNum = Number(num_cuotas)
  if (!Number.isFinite(montoNum) || montoNum <= 0 || montoNum > 999999999.99) return res.status(400).json({ error: 'Monto inválido' })
  if (!Number.isInteger(cuotasNum) || cuotasNum < 1 || cuotasNum > 120) return res.status(400).json({ error: 'Número de cuotas inválido' })
  const soc = await pool.query(
    `SELECT s.id FROM socios s
     JOIN estados_generales eg ON eg.id=s.estado_id AND eg.codigo='ACTIVO'
     WHERE s.id=$1`, [socio_id]
  )
  if (!soc.rows[0]) return res.status(400).json({ error: 'Socio no encontrado o inactivo' })
  const monto_cuota = calcularCuotaFrancesa(montoNum, tasa, cuotasNum)
  const total_pagar = parseFloat((monto_cuota * cuotasNum).toFixed(2))
  const total_interes = parseFloat((total_pagar - montoNum).toFixed(2))
  const fechaInicio = fecha_desembolso ? new Date(fecha_desembolso) : new Date()
  const fechaFin = new Date(fechaInicio)
  fechaFin.setMonth(fechaFin.getMonth() + cuotasNum)
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const r = await client.query(
      `INSERT INTO prestamos (socio_id,monto,tasa_interes,num_cuotas,monto_cuota,total_interes,total_pagar,
         fecha_desembolso,fecha_fin_estimada,observaciones,aprobado_por,estado_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,(SELECT id FROM estados_prestamo WHERE codigo='ACTIVO'))
       RETURNING *`,
      [socio_id, montoNum, tasa, cuotasNum, monto_cuota, total_interes, total_pagar,
       fechaInicio, fechaFin, observaciones ? String(observaciones).slice(0, 2000) : null, req.usuario.id]
    )
    // Depositar el monto del préstamo en la cuenta del socio
    const ctaAhorro = await client.query(
      `SELECT id, saldo FROM cuentas_ahorro
       WHERE socio_id = $1 AND estado_id = (SELECT id FROM estados_generales WHERE codigo='ACTIVO')
       LIMIT 1`, [socio_id]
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
        [ctaAhorro.rows[0].id, montoNum, saldoAnt, saldoAnt + montoNum,
         'Desembolso de préstamo', r.rows[0].id, req.usuario.id]
      )
    } else {
      const ctaCorriente = await client.query(
        `SELECT id, saldo FROM cuentas_corriente
         WHERE socio_id = $1 AND estado_id = (SELECT id FROM estados_generales WHERE codigo='ACTIVO')
         LIMIT 1`, [socio_id]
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
          [ctaCorriente.rows[0].id, montoNum, saldoAnt, saldoAnt + montoNum,
           'Desembolso de préstamo', r.rows[0].id, req.usuario.id]
        )
      }
    }

    await client.query('COMMIT')
    res.status(201).json(r.rows[0])
  } catch (err) {
    await client.query('ROLLBACK')
    console.error(err)
    res.status(500).json({ error: 'Error al crear préstamo' })
  } finally { client.release() }
}

const registrarPago = async (req, res) => {
  const { cuota_id, monto_pagado, fecha_pago } = req.body
  if (!cuota_id || !uuidRe.test(String(cuota_id))) return res.status(400).json({ error: 'Cuota inválida' })
  const montoPag = parseFloat(monto_pagado)
  if (!Number.isFinite(montoPag) || montoPag <= 0) return res.status(400).json({ error: 'Monto inválido' })
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const cuota = await client.query(
      `SELECT c.id, c.monto_total, c.fecha_vencimiento, ec.codigo AS estado FROM cuotas c
       JOIN estados_cuota ec ON ec.id=c.estado_id WHERE c.id=$1 FOR UPDATE OF c`, [cuota_id]
    )
    if (!cuota.rows[0]) {
      await client.query('ROLLBACK')
      return res.status(404).json({ error: 'Cuota no encontrada' })
    }
    if (cuota.rows[0].estado === 'PAGADO') {
      await client.query('ROLLBACK')
      return res.status(400).json({ error: 'La cuota ya fue pagada' })
    }
    const montoCuota = parseFloat(cuota.rows[0].monto_total)
    const sumRes = await client.query(
      'SELECT COALESCE(SUM(monto_pagado),0)::numeric AS t FROM pagos_cuota WHERE cuota_id=$1', [cuota_id]
    )
    const yaPagado = parseFloat(sumRes.rows[0].t)
    if (yaPagado + montoPag > montoCuota + 0.02) {
      await client.query('ROLLBACK')
      return res.status(400).json({ error: 'El monto excede el saldo pendiente de la cuota' })
    }
    const fecha = fecha_pago ? new Date(fecha_pago) : new Date()
    const esDomingo = await client.query('SELECT fn_es_segundo_domingo($1::date)', [fecha])
    const moraDias = Math.max(0, Math.floor((fecha - new Date(cuota.rows[0].fecha_vencimiento)) / 86400000))
    await client.query(
      `INSERT INTO pagos_cuota (cuota_id,monto_pagado,fecha_pago,es_segundo_domingo,mora_dias,registrado_por)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [cuota_id, montoPag, fecha, esDomingo.rows[0].fn_es_segundo_domingo, moraDias, req.usuario.id]
    )
    const nuevoTotal = yaPagado + montoPag
    const codigoEstado = nuevoTotal >= montoCuota - 0.02 ? 'PAGADO' : 'PARCIAL'
    await client.query(
      `UPDATE cuotas SET estado_id=(SELECT id FROM estados_cuota WHERE codigo=$1) WHERE id=$2`,
      [codigoEstado, cuota_id]
    )
    await client.query('COMMIT')
    res.json({ mensaje: 'Pago registrado correctamente', mora_dias: moraDias, estado_cuota: codigoEstado })
  } catch (err) {
    await client.query('ROLLBACK')
    res.status(500).json({ error: 'Error al registrar pago' })
  } finally { client.release() }
}

const simularCuota = (req, res) => {
  const { monto, tasa_interes, num_cuotas } = req.query
  if (!monto || !num_cuotas) return res.status(400).json({ error: 'Monto y número de cuotas requeridos' })
  const tasa = Number(tasa_interes ?? 2) / 100
  if (!Number.isFinite(tasa) || tasa < 0 || tasa > 1) return res.status(400).json({ error: "Tasa inválida" })
  const nc = Number(num_cuotas)
  const mn = Number(monto)
  if (!Number.isFinite(mn) || mn <= 0) return res.status(400).json({ error: 'Monto inválido' })
  if (!Number.isInteger(nc) || nc < 1 || nc > 120) return res.status(400).json({ error: 'Cuotas inválidas' })
  const monto_cuota = calcularCuotaFrancesa(mn, tasa, nc)
  const total_pagar = parseFloat((monto_cuota * nc).toFixed(2))
  const total_interes = parseFloat((total_pagar - mn).toFixed(2))
  res.json({ monto_cuota, total_pagar, total_interes })
}

module.exports = { listar, obtener, crear, registrarPago, simularCuota }
