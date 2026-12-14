const pool = require('../db/pool')

exports.listar = async (req, res) => {
  try {
    const { entidad, accion, desde, hasta, limit = 200 } = req.query
    
    let query = `
      SELECT 
        a.id,
        a.usuario_id,
        u.nombre || ' ' || u.apellido as usuario_nombre,
        a.accion,
        a.entidad,
        a.entidad_id,
        a.detalle,
        a.ip,
        a.creado_en
      FROM auditoria_acciones a
      LEFT JOIN usuarios u ON u.id = a.usuario_id
      WHERE 1=1
    `
    const params = []
    let paramCount = 1

    if (entidad) {
      query += ` AND a.entidad = $${paramCount}`
      params.push(entidad)
      paramCount++
    }

    if (accion) {
      query += ` AND a.accion ILIKE $${paramCount}`
      params.push(`%${accion}%`)
      paramCount++
    }

    if (desde) {
      query += ` AND a.creado_en >= $${paramCount}`
      params.push(desde)
      paramCount++
    }

    if (hasta) {
      query += ` AND a.creado_en <= $${paramCount}::date + interval '1 day'`
      params.push(hasta)
      paramCount++
    }

    query += ` ORDER BY a.creado_en DESC LIMIT $${paramCount}`
    params.push(parseInt(limit, 10))

    const result = await pool.query(query, params)
    res.json(result.rows)
  } catch (error) {
    console.error('Error al listar auditoría:', error)
    res.status(500).json({ error: 'Error al obtener registros de auditoría' })
  }
}
