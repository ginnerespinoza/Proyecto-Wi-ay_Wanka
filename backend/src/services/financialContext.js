const pool = require('../db/pool')

async function resumenGeneral() {
  const r = await pool.query('SELECT * FROM v_dashboard_kpis')
  return r.rows[0]
}

async function alertasCuotas() {
  await pool.query('SELECT fn_marcar_cuotas_vencidas()')
  const r = await pool.query('SELECT * FROM v_alertas_cuotas ORDER BY dias_mora DESC, fecha_vencimiento ASC')
  const rows = r.rows
  return {
    total_vencidas: rows.filter(x => (x.estado_cuota || '').toUpperCase() === 'VENCIDO').length,
    total_pendientes: rows.filter(x => (x.estado_cuota || '').toUpperCase() === 'PENDIENTE').length,
    detalle: rows.slice(0, 8).map(c => ({
      socio: `${c.nombres} ${c.apellidos}`,
      codigo: c.codigo_socio,
      cuota: c.numero_cuota,
      monto: Number(c.monto_total),
      vence: c.fecha_vencimiento,
      dias_mora: Number(c.dias_mora),
      estado: c.estado_cuota,
    })),
  }
}

async function aportacionesAnio() {
  const anio = new Date().getFullYear()
  const r = await pool.query(
    `SELECT socio_id, nombres, apellidos, codigo, total_aportado, meses_pagados
     FROM v_aportaciones_anuales WHERE anio=$1 ORDER BY total_aportado DESC`, [anio]
  )
  const total = r.rows.reduce((s, x) => s + Number(x.total_aportado), 0)
  return { anio, socios: r.rows.length, total_recaudado: total, detalle: r.rows.slice(0, 8) }
}

async function saldosCuentas() {
  const ca = await pool.query(
    `SELECT COALESCE(SUM(saldo),0) AS saldo, COUNT(*) AS cuentas FROM cuentas_ahorro
     WHERE estado_id=(SELECT id FROM estados_generales WHERE codigo='ACTIVO')`
  )
  const cc = await pool.query(
    `SELECT COALESCE(SUM(saldo),0) AS saldo, COUNT(*) AS cuentas FROM cuentas_corriente
     WHERE estado_id=(SELECT id FROM estados_generales WHERE codigo='ACTIVO')`
  )
  return {
    ahorro: { saldo: Number(ca.rows[0].saldo), cuentas: Number(ca.rows[0].cuentas) },
    corriente: { saldo: Number(cc.rows[0].saldo), cuentas: Number(cc.rows[0].cuentas) },
  }
}

async function cajaChica() {
  const r = await pool.query('SELECT * FROM v_saldo_caja_chica')
  return r.rows[0]
}

async function identificarSocio(mensaje) {
  const texto = ' ' + mensaje.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') + ' '
  const socios = await pool.query('SELECT id, codigo, nombres, apellidos, dni FROM socios')
  let mejor = null
  let mejorPuntos = 0

  for (const s of socios.rows) {
    const nombreLimpio = `${s.nombres} ${s.apellidos}`.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    const tokens = nombreLimpio.split(/\s+/).filter(w => w.length >= 4)
    const nameHits = tokens.filter(w => texto.includes(' ' + w + ' ')).length
    const puntos = nameHits +
      (s.codigo && texto.includes(String(s.codigo).toLowerCase()) ? 5 : 0) +
      (s.dni && texto.includes(String(s.dni)) ? 5 : 0)

    if (puntos > 0 && puntos > mejorPuntos) { mejor = s; mejorPuntos = puntos }
  }

  if (!mejor || mejorPuntos < 1) return null
  return { id: mejor.id, codigo: mejor.codigo, nombres: mejor.nombres, apellidos: mejor.apellidos, dni: mejor.dni }
}

async function contextoPorSocio(socioId) {
  const estado = await pool.query(
    'SELECT prestamos_activos, total_prestamos_activos, ahorro_kids_saldo FROM v_estado_financiero_socio WHERE socio_id=$1', [socioId])

  const prestamos = await pool.query(
    `SELECT p.id, p.monto, p.monto_cuota, p.num_cuotas, p.tasa_interes*100 AS tasa_pct,
       p.fecha_desembolso, ep.codigo AS estado,
       (SELECT COUNT(*) FROM cuotas c JOIN estados_cuota ec ON ec.id=c.estado_id
         WHERE c.prestamo_id=p.id AND ec.codigo='VENCIDO') AS cuotas_vencidas,
       (SELECT COUNT(*) FROM cuotas c JOIN estados_cuota ec ON ec.id=c.estado_id
         WHERE c.prestamo_id=p.id AND ec.codigo='PENDIENTE') AS cuotas_pendientes
     FROM prestamos p JOIN estados_prestamo ep ON ep.id=p.estado_id
     WHERE p.socio_id=$1 AND ep.codigo IN ('ACTIVO','PENDIENTE')
     ORDER BY p.creado_en DESC`, [socioId]
  )
  const aportaciones = await pool.query(
    `SELECT COUNT(*) AS pagos, COALESCE(SUM(monto),0) AS total
     FROM aportaciones WHERE socio_id=$1 AND anio=EXTRACT(YEAR FROM NOW())`, [socioId]
  )
  const cuentas = await pool.query(
    `SELECT
       (SELECT COALESCE(SUM(saldo),0) FROM cuentas_ahorro WHERE socio_id=$1 AND estado_id=(SELECT id FROM estados_generales WHERE codigo='ACTIVO')) AS ahorro,
       (SELECT COALESCE(SUM(saldo),0) FROM cuentas_corriente WHERE socio_id=$1 AND estado_id=(SELECT id FROM estados_generales WHERE codigo='ACTIVO')) AS corriente`,
    [socioId]
  )
  return {
    estado_financiero: estado.rows[0] || null,
    prestamos: prestamos.rows.map(p => ({
      monto: Number(p.monto), cuota: Number(p.monto_cuota), num_cuotas: p.num_cuotas,
      tasa_pct: Number(p.tasa_pct), estado: p.estado,
      cuotas_pendientes: Number(p.cuotas_pendientes), cuotas_vencidas: Number(p.cuotas_vencidas),
    })),
    aportaciones_anio_actual: { pagos: Number(aportaciones.rows[0].pagos), total: Number(aportaciones.rows[0].total) },
    saldos: { ahorro: Number(cuentas.rows[0].ahorro), corriente: Number(cuentas.rows[0].corriente) },
  }
}

async function generarContexto(mensaje) {
  const [general, alertas, aportes, cuentas, caja, socio] = await Promise.all([
    resumenGeneral(),
    alertasCuotas(),
    aportacionesAnio(),
    saldosCuentas(),
    cajaChica(),
    identificarSocio(mensaje),
  ])

  const contexto = {
    fecha: new Date().toISOString().split('T')[0],
    resumen_general: general,
    alertas_cuotas: alertas,
    aportaciones_del_anio: aportes,
    cuentas: cuentas,
    caja_chica: Number(caja.saldo_actual),
  }

  if (socio) {
    contexto.socio_consultado = {
      codigo: socio.codigo,
      nombre: `${socio.nombres} ${socio.apellidos}`,
      ...(await contextoPorSocio(socio.id)),
    }
  }

  return contexto
}

module.exports = { generarContexto, identificarSocio, contextoPorSocio }