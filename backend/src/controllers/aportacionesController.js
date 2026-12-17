const pool = require('../db/pool')

const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const listar = async (req, res) => {
  try {
    const { socio_id, anio } = req.query
    let q = `SELECT a.*, s.nombres, s.apellidos, s.codigo FROM aportaciones a JOIN socios s ON s.id=a.socio_id`
    const params = []; const where = []
    if (req.usuario.rol === 'socio') {
      params.push(req.usuario.id)
      where.push('a.socio_id IN (SELECT id FROM socios WHERE usuario_id=$1)')
    }
    if (socio_id) {
      if (!uuidRe.test(String(socio_id))) return res.status(400).json({ error: 'Socio inválido' })
      params.push(socio_id); where.push(`a.socio_id=$${params.length}`)
    }
    if (anio) { params.push(parseInt(anio, 10)); where.push(`a.anio=$${params.length}`) }
    if (where.length) q += ' WHERE ' + where.join(' AND ')
    q += ' ORDER BY a.anio DESC, a.mes DESC'
    const r = await pool.query(q, params)
    res.json(r.rows)
  } catch { res.status(500).json({ error: 'Error al listar aportaciones' }) }
}

const crear = async (req, res) => {
  const { socio_id, monto, fecha_pago, observaciones } = req.body
  if (!socio_id || !uuidRe.test(String(socio_id))) return res.status(400).json({ error: 'Socio inválido' })
  if (!monto || !fecha_pago) return res.status(400).json({ error: 'Socio, monto y fecha son requeridos' })
  const m = parseFloat(monto)
  if (!Number.isFinite(m) || m <= 0 || m > 999999999.99) return res.status(400).json({ error: 'Monto inválido' })
  const fecha = new Date(fecha_pago)
  if (Number.isNaN(fecha.getTime())) return res.status(400).json({ error: 'Fecha inválida' })
  const mes = fecha.getMonth() + 1
  const anio = fecha.getFullYear()
  const soc = await pool.query(
    `SELECT s.id FROM socios s
     JOIN estados_generales eg ON eg.id=s.estado_id AND eg.codigo='ACTIVO'
     WHERE s.id=$1`, [socio_id]
  )
  if (!soc.rows[0]) return res.status(400).json({ error: 'Socio no encontrado o inactivo' })
  try {
    const domRes = await pool.query('SELECT fn_es_segundo_domingo($1::date)', [fecha_pago])
    const esDomingo = domRes.rows[0].fn_es_segundo_domingo
    const yaExiste = await pool.query('SELECT id FROM aportaciones WHERE socio_id=$1 AND mes=$2 AND anio=$3', [socio_id, mes, anio])
    if (yaExiste.rows.length > 0) return res.status(400).json({ error: `Ya existe una aportación registrada para ${mes}/${anio}` })
    const r = await pool.query(
      `INSERT INTO aportaciones (socio_id,monto,mes,anio,fecha_pago,es_segundo_domingo,registrado_por,observaciones)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [socio_id, m, mes, anio, fecha_pago, esDomingo, req.usuario.id, observaciones ? String(observaciones).slice(0, 500) : null]
    )
    res.status(201).json({
      ...r.rows[0],
      advertencia: esDomingo ? null : 'El pago no fue registrado en el segundo domingo del mes'
    })
  } catch (err) {
    if (err.code === '23505') return res.status(400).json({ error: 'Ya existe una aportación para ese mes y año' })
    res.status(500).json({ error: 'Error al registrar aportación' })
  }
}

const resumenAnual = async (req, res) => {
  try {
    const anio = parseInt(req.params.anio, 10)
    if (!Number.isInteger(anio) || anio < 2020 || anio > 2100) return res.status(400).json({ error: 'Año inválido' })
    const r = await pool.query('SELECT * FROM v_aportaciones_anuales WHERE anio=$1 AND ($2::boolean OR socio_id IN (SELECT id FROM socios WHERE usuario_id=$3)) ORDER BY apellidos,nombres', [anio,req.usuario.rol !== 'socio',req.usuario.id])
    const detalle = await pool.query(
      `SELECT a.socio_id, a.mes, a.monto, a.fecha_pago, a.es_segundo_domingo
       FROM aportaciones a WHERE a.anio=$1 AND ($2::boolean OR a.socio_id IN (SELECT id FROM socios WHERE usuario_id=$3))`, [anio,req.usuario.rol !== 'socio',req.usuario.id]
    )
    const porSocio = {}
    detalle.rows.forEach(d => {
      if (!porSocio[d.socio_id]) porSocio[d.socio_id] = {}
      porSocio[d.socio_id][d.mes] = d
    })
    res.json(r.rows.map(s => ({ ...s, meses: porSocio[s.socio_id] || {} })))
  } catch { res.status(500).json({ error: 'Error al obtener resumen' }) }
}

module.exports = { listar, crear, resumenAnual }
