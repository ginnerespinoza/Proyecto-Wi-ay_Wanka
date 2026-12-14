const pool = require('../db/pool')

// ── Listar notificaciones del usuario autenticado ────────────
const listar = async (req, res) => {
  try {
    const { solo_no_leidas } = req.query
    let q = `SELECT * FROM notificaciones WHERE usuario_id = $1`
    if (solo_no_leidas === 'true') q += ` AND leida = FALSE`
    q += ` ORDER BY creado_en DESC LIMIT 50`
    const r = await pool.query(q, [req.usuario.id])
    res.json(r.rows)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Error al obtener notificaciones' })
  }
}

// ── Contar no leídas ─────────────────────────────────────────
const contarNoLeidas = async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT COUNT(*) AS total FROM notificaciones
       WHERE usuario_id = $1 AND leida = FALSE`,
      [req.usuario.id]
    )
    res.json({ total: parseInt(r.rows[0].total, 10) })
  } catch (err) {
    res.status(500).json({ error: 'Error al contar notificaciones' })
  }
}

// ── Marcar como leída ────────────────────────────────────────
const marcarLeida = async (req, res) => {
  try {
    await pool.query(
      `UPDATE notificaciones SET leida = TRUE
       WHERE id = $1 AND usuario_id = $2`,
      [req.params.id, req.usuario.id]
    )
    res.json({ mensaje: 'Notificación marcada como leída' })
  } catch (err) {
    res.status(500).json({ error: 'Error al actualizar notificación' })
  }
}

// ── Marcar todas como leídas ─────────────────────────────────
const marcarTodasLeidas = async (req, res) => {
  try {
    await pool.query(
      `UPDATE notificaciones SET leida = TRUE WHERE usuario_id = $1`,
      [req.usuario.id]
    )
    res.json({ mensaje: 'Todas las notificaciones marcadas como leídas' })
  } catch (err) {
    res.status(500).json({ error: 'Error al actualizar notificaciones' })
  }
}

// ── Crear notificación (solo staff) ──────────────────────────
const crear = async (req, res) => {
  try {
    const { usuario_id, tipo, titulo, mensaje, url_accion } = req.body
    
    if (!usuario_id || !titulo || !mensaje) {
      return res.status(400).json({ error: 'Faltan campos obligatorios' })
    }

    const result = await pool.query(
      `INSERT INTO notificaciones (usuario_id, tipo, titulo, mensaje, url_accion)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [usuario_id, tipo || 'INFO', titulo, mensaje, url_accion || null]
    )

    res.status(201).json(result.rows[0])
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Error al crear notificación' })
  }
}

module.exports = { listar, contarNoLeidas, marcarLeida, marcarTodasLeidas, crear }
