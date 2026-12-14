const pool = require('../db/pool')

const listar = async (req, res) => {
  try {
    const { desde, hasta } = req.query
    let q = `SELECT cc.*, tm.codigo AS tipo_codigo, tm.nombre AS tipo_nombre,
               cat.nombre AS categoria_nombre, u.nombre || ' ' || u.apellido AS registrado_por_nombre
             FROM caja_chica cc
             JOIN tipos_movimiento tm ON tm.id=cc.tipo_id
             JOIN categorias_caja cat ON cat.id=cc.categoria_id
             LEFT JOIN usuarios u ON u.id=cc.registrado_por`
    const params = []; const where = []
    if (desde) { params.push(desde); where.push(`cc.fecha>=$${params.length}`) }
    if (hasta) { params.push(hasta); where.push(`cc.fecha<=$${params.length}`) }
    if (where.length) q += ' WHERE ' + where.join(' AND ')
    q += ' ORDER BY cc.fecha DESC, cc.creado_en DESC'
    res.json((await pool.query(q, params)).rows)
  } catch { res.status(500).json({ error: 'Error al listar caja chica' }) }
}

const crear = async (req, res) => {
  const { tipo, categoria_id, monto, descripcion, comprobante, fecha } = req.body
  if (!tipo || monto === undefined || monto === null || !String(descripcion).trim()) {
    return res.status(400).json({ error: 'Tipo, monto y descripción son requeridos' })
  }
  const tipoUp = String(tipo).toUpperCase()
  if (!['INGRESO', 'EGRESO'].includes(tipoUp)) return res.status(400).json({ error: 'Tipo de movimiento inválido' })
  const m = parseFloat(monto)
  if (!Number.isFinite(m) || m <= 0 || m > 999999999.99) return res.status(400).json({ error: 'Monto inválido' })
  const catId = parseInt(categoria_id, 10)
  if (!catId || catId < 1) return res.status(400).json({ error: 'Categoría requerida' })
  try {
    const cat = await pool.query('SELECT id, nombre, aplica FROM categorias_caja WHERE id=$1', [catId])
    if (!cat.rows[0]) return res.status(400).json({ error: 'Categoría no existe' })
    const aplica = cat.rows[0].aplica
    if (aplica !== 'AMBOS' && aplica !== tipoUp) {
      return res.status(400).json({ error: 'La categoría no corresponde al tipo de movimiento' })
    }
    const r = await pool.query(
      `INSERT INTO caja_chica (tipo_id,categoria_id,monto,descripcion,comprobante,fecha,registrado_por)
       SELECT (SELECT id FROM tipos_movimiento WHERE codigo=$1),$2,$3,$4,$5,$6,$7 RETURNING *`,
      [tipoUp, catId, m, String(descripcion).trim().slice(0, 300), comprobante ? String(comprobante).slice(0, 100) : null, fecha || new Date(), req.usuario.id]
    )
    res.status(201).json(r.rows[0])
  } catch { res.status(500).json({ error: 'Error al registrar movimiento' }) }
}

const saldo = async (req, res) => {
  try {
    res.json((await pool.query('SELECT * FROM v_saldo_caja_chica')).rows[0])
  } catch { res.status(500).json({ error: 'Error al calcular saldo' }) }
}

const categorias = async (req, res) => {
  try {
    const { tipo } = req.query
    let q = 'SELECT id, nombre, aplica FROM categorias_caja WHERE 1=1'
    const p = []
    if (tipo) {
      const t = String(tipo).toUpperCase()
      p.push(t)
      q += ` AND (aplica = $${p.length} OR aplica = 'AMBOS')`
    }
    q += ' ORDER BY nombre'
    res.json((await pool.query(q, p)).rows)
  } catch { res.status(500).json({ error: 'Error al obtener categorías' }) }
}

const resumenCategoria = async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT cat.nombre AS categoria, tm.codigo AS tipo, SUM(cc.monto) AS total, COUNT(*) AS cantidad
       FROM caja_chica cc
       JOIN tipos_movimiento tm ON tm.id=cc.tipo_id
       JOIN categorias_caja cat ON cat.id=cc.categoria_id
       WHERE EXTRACT(YEAR FROM cc.fecha)=EXTRACT(YEAR FROM NOW())
       GROUP BY cat.nombre, tm.codigo ORDER BY total DESC`
    )
    res.json(r.rows)
  } catch { res.status(500).json({ error: 'Error al obtener resumen' }) }
}

const eliminar = async (req, res) => {
  try {
    const { id } = req.params
    const movimiento = await pool.query('SELECT * FROM caja_chica WHERE id = $1', [id])
    
    if (movimiento.rows.length === 0) {
      return res.status(404).json({ error: 'Movimiento no encontrado' })
    }

    await pool.query('DELETE FROM caja_chica WHERE id = $1', [id])
    
    // Registrar en auditoría
    await pool.query(
      `INSERT INTO auditoria_acciones (usuario_id, accion, entidad, entidad_id, detalle)
       VALUES ($1, 'ANULAR_MOVIMIENTO_CAJA', 'caja_chica', $2, $3)`,
      [req.usuario.id, id, JSON.stringify(movimiento.rows[0])]
    )

    res.json({ mensaje: 'Movimiento anulado correctamente' })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Error al anular movimiento' })
  }
}

module.exports = { listar, crear, saldo, categorias, resumenCategoria, eliminar }
