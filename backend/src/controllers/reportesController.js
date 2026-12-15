const pool = require('../db/pool')

const resumenGeneral = async (req, res) => {
  try {
    await pool.query('SELECT fn_marcar_cuotas_vencidas()')
    const r = await pool.query('SELECT * FROM v_dashboard_kpis')
    res.json(r.rows[0])
  } catch { res.status(500).json({ error: 'Error al obtener resumen' }) }
}

const reportePrestamos = async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT p.id, s.codigo, s.nombres, s.apellidos, s.telefono,
         p.monto, p.tasa_interes*100 AS tasa_pct, p.num_cuotas, p.monto_cuota,
         p.total_interes, p.total_pagar, p.fecha_desembolso, p.fecha_fin_estimada,
         ep.codigo AS estado,
         COUNT(DISTINCT c.id) FILTER (WHERE ec.codigo='PAGADO')   AS cuotas_pagadas,
         COUNT(DISTINCT c.id) FILTER (WHERE ec.codigo='PENDIENTE') AS cuotas_pendientes,
         COUNT(DISTINCT c.id) FILTER (WHERE ec.codigo='VENCIDO')  AS cuotas_vencidas,
         COALESCE(SUM(pc.monto_pagado),0) AS total_cobrado
       FROM prestamos p
       JOIN socios s ON s.id=p.socio_id
       JOIN estados_prestamo ep ON ep.id=p.estado_id
       LEFT JOIN cuotas c ON c.prestamo_id=p.id
       LEFT JOIN estados_cuota ec ON ec.id=c.estado_id
       LEFT JOIN pagos_cuota pc ON pc.cuota_id=c.id
       GROUP BY p.id,s.codigo,s.nombres,s.apellidos,s.telefono,ep.codigo
       ORDER BY p.creado_en DESC`
    )
    res.json(r.rows)
  } catch { res.status(500).json({ error: 'Error al generar reporte' }) }
}

const reporteAportaciones = async (req, res) => {
  const anio = req.query.anio || new Date().getFullYear()
  try {
    const r = await pool.query('SELECT * FROM v_aportaciones_anuales WHERE anio=$1 OR anio IS NULL ORDER BY apellidos,nombres', [anio])
    const detalle = await pool.query('SELECT socio_id,mes,monto,fecha_pago,es_segundo_domingo FROM aportaciones WHERE anio=$1', [anio])
    const porSocio = {}
    detalle.rows.forEach(d => { if (!porSocio[d.socio_id]) porSocio[d.socio_id] = {}; porSocio[d.socio_id][d.mes] = d })
    res.json(r.rows.map(s => ({ ...s, meses: porSocio[s.socio_id] || {} })))
  } catch { res.status(500).json({ error: 'Error al generar reporte' }) }
}

const alertasCuotas = async (req, res) => {
  try {
    await pool.query('SELECT fn_marcar_cuotas_vencidas()')
    const r = await pool.query('SELECT * FROM v_alertas_cuotas')
    res.json(r.rows)
  } catch { res.status(500).json({ error: 'Error al obtener alertas' }) }
}

const tablaAmortizacion = async (req, res) => {
  try {
    const r = await pool.query('SELECT * FROM v_tabla_amortizacion WHERE prestamo_id=$1', [req.params.id])
    res.json(r.rows)
  } catch { res.status(500).json({ error: 'Error al obtener tabla' }) }
}

module.exports = { resumenGeneral, reportePrestamos, reporteAportaciones, alertasCuotas, tablaAmortizacion }
