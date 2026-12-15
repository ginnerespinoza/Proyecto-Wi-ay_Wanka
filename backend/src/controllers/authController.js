const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')
const pool = require('../db/pool')

const emailValido = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e || '').trim())
const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const login = async (req, res) => {
  const { email, password } = req.body
  if (!email || !password) return res.status(400).json({ error: 'Email y contraseña requeridos' })
  try {
    const correo = email.trim().toLowerCase()
    await pool.query(
      `UPDATE usuarios SET intentos_fallidos=0, bloqueado_hasta=NULL,
         estado_id=(SELECT id FROM estados_generales WHERE codigo='ACTIVO')
       WHERE correo=$1 AND bloqueado_hasta <= now()
         AND estado_id=(SELECT id FROM estados_generales WHERE codigo='BLOQUEADO')`, [correo])
    const r = await pool.query(
      `SELECT u.id, u.nombre, u.apellido, u.correo, u.password_hash,
              u.version_sesion, u.estado_id, u.bloqueado_hasta,
              eg.codigo AS estado_codigo,
              array_agg(ro.codigo) AS roles
       FROM usuarios u
       JOIN estados_generales eg ON eg.id = u.estado_id
       LEFT JOIN usuarios_roles ur ON ur.usuario_id = u.id
       LEFT JOIN roles ro ON ro.id = ur.rol_id AND ro.estado_id=(SELECT id FROM estados_generales WHERE codigo='ACTIVO')
       WHERE u.correo = $1
       GROUP BY u.id, eg.codigo`, [correo]
    )
    if (r.rows.length === 0) return res.status(401).json({ error: 'Credenciales inválidas' })
    const u = r.rows[0]

    if (u.estado_codigo !== 'ACTIVO') {
      return res.status(403).json({ error: `Cuenta ${u.estado_codigo.toLowerCase()}. No puede iniciar sesión.` })
    }

    if (u.bloqueado_hasta && new Date(u.bloqueado_hasta) > new Date()) {
      return res.status(403).json({ error: 'Cuenta temporalmente bloqueada por intentos fallidos. Intente más tarde.' })
    }

    const valido = await bcrypt.compare(password, u.password_hash)
    if (!valido) {
      await pool.query(
        `UPDATE usuarios
         SET intentos_fallidos = intentos_fallidos + 1,
             bloqueado_hasta = CASE WHEN intentos_fallidos + 1 >= 5
               THEN NOW() + INTERVAL '30 minutes' ELSE bloqueado_hasta END,
             estado_id = CASE WHEN intentos_fallidos + 1 >= 5
               THEN (SELECT id FROM estados_generales WHERE codigo = 'BLOQUEADO')
               ELSE estado_id END
         WHERE id = $1::uuid AND version_sesion=$2`,
        [u.id, u.version_sesion]
      )
      return res.status(401).json({ error: 'Credenciales inválidas' })
    }

    const acceso = await pool.query(
      `UPDATE usuarios
       SET intentos_fallidos = 0,
           bloqueado_hasta = NULL,
           ultimo_acceso = NOW()
       WHERE id = $1::uuid AND version_sesion=$2`,
      [u.id, u.version_sesion]
    )

    if (!acceso.rowCount) return res.status(401).json({ error: 'Vuelva a iniciar sesión' })
    const rol = u.roles?.find(x => ['ADMINISTRADOR', 'OPERADOR', 'SOCIO'].includes(x))
    if (!rol) return res.status(403).json({ error: 'Cuenta sin rol autorizado' })
    const token = jwt.sign(
      { id: u.id, version: u.version_sesion, correo: u.correo, rol: rol.toLowerCase(), nombre: u.nombre, apellido: u.apellido },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES || '8h' }
    )

    res.json({ token, usuario: { id: u.id, nombre: u.nombre, apellido: u.apellido, correo: u.correo, rol: rol.toLowerCase() } })
  } catch (err) {
    console.error('Error en login:', err)
    res.status(500).json({ error: 'Error en el servidor' })
  }
}

const registrar = async (req, res) => {
  const { nombre, apellido, correo, password, rol } = req.body
  if (!nombre || !apellido || !correo || !password) return res.status(400).json({ error: 'Todos los campos son requeridos' })
  if (!emailValido(correo)) return res.status(400).json({ error: 'Correo electrónico no válido' })
  if (String(password).length < 8) return res.status(400).json({ error: 'La contraseña debe tener al menos 8 caracteres' })

  let codigoRol = 'SOCIO'
  if (req.usuario) {
    const r = (req.usuario.rol || '').toLowerCase()
    if (r !== 'administrador') return res.status(403).json({ error: 'No autorizado a crear usuarios' })
    codigoRol = (rol || 'OPERADOR').toUpperCase()
    if (!['ADMINISTRADOR', 'OPERADOR', 'SOCIO'].includes(codigoRol)) {
      return res.status(400).json({ error: 'Rol no permitido' })
    }
  } else {
    codigoRol = 'SOCIO'
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const correoNorm = correo.trim().toLowerCase()
    const existe = await client.query('SELECT id FROM usuarios WHERE LOWER(correo)=LOWER($1)', [correoNorm])
    if (existe.rows.length > 0) {
      await client.query('ROLLBACK')
      return res.status(400).json({ error: 'El correo ya está registrado' })
    }
    const hash = await bcrypt.hash(password, 12)
    const uRes = await client.query(
      `INSERT INTO usuarios (nombre,apellido,correo,password_hash,estado_id)
       VALUES ($1,$2,$3,$4,1)
       RETURNING id,nombre,apellido,correo`, [nombre.trim(), apellido.trim(), correoNorm, hash]
    )
    const rolRow = await client.query('SELECT id FROM roles WHERE codigo=$1', [codigoRol])
    if (rolRow.rows.length === 0) {
      await client.query('ROLLBACK')
      return res.status(400).json({ error: `El rol '${codigoRol}' no existe en el sistema` })
    }
    const asignadoPor = req.usuario?.id || null
    await client.query(
      `INSERT INTO usuarios_roles (usuario_id,rol_id,asignado_por)
       VALUES ($1,$2,$3)`,
      [uRes.rows[0].id, rolRow.rows[0].id, asignadoPor]
    )
    await client.query('COMMIT')
    res.status(201).json({ ...uRes.rows[0], rol: codigoRol.toLowerCase() })
  } catch (err) {
    await client.query('ROLLBACK')
    console.error('Error en registro:', err)
    res.status(500).json({ error: 'Error al registrar usuario' })
  } finally { client.release() }
}

const perfil = async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT u.id, u.nombre, u.apellido, u.correo, u.ultimo_acceso,
              eg.codigo AS estado, array_agg(ro.codigo) AS roles
       FROM usuarios u
       JOIN estados_generales eg ON eg.id = u.estado_id
       LEFT JOIN usuarios_roles ur ON ur.usuario_id = u.id
       LEFT JOIN roles ro ON ro.id = ur.rol_id
       WHERE u.id=$1 GROUP BY u.id, eg.codigo`, [req.usuario.id]
    )
    if (!r.rows[0]) return res.status(404).json({ error: 'No encontrado' })
    const u = r.rows[0]
    res.json({ ...u, rol: u.roles?.find(x => x && x !== 'null')?.toLowerCase() || 'operador' })
  } catch { res.status(500).json({ error: 'Error al obtener perfil' }) }
}

const listarUsuarios = async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT u.id, u.nombre, u.apellido, u.correo, u.creado_en, u.ultimo_acceso,
              u.baja_en, u.baja_observaciones,
              eg.codigo AS estado, array_agg(ro.codigo) AS roles
       FROM usuarios u
       JOIN estados_generales eg ON eg.id = u.estado_id
       LEFT JOIN usuarios_roles ur ON ur.usuario_id = u.id
       LEFT JOIN roles ro ON ro.id = ur.rol_id
       GROUP BY u.id, eg.codigo
       ORDER BY u.creado_en DESC`
    )
    res.json(r.rows.map(u => ({ ...u, rol: u.roles?.find(x => x && x !== 'null')?.toLowerCase() || 'operador' })))
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Error al listar usuarios' })
  }
}

const obtenerUsuario = async (req, res) => {
  if (!uuidRe.test(String(req.params.id))) return res.status(400).json({ error: 'Identificador inválido' })
  try {
    const r = await pool.query(
      `SELECT u.id, u.nombre, u.apellido, u.correo, u.creado_en, u.ultimo_acceso,
              u.baja_en, u.baja_observaciones,
              eg.codigo AS estado, array_agg(ro.codigo) AS roles
       FROM usuarios u
       JOIN estados_generales eg ON eg.id = u.estado_id
       LEFT JOIN usuarios_roles ur ON ur.usuario_id = u.id
       LEFT JOIN roles ro ON ro.id = ur.rol_id
       WHERE u.id=$1
       GROUP BY u.id, eg.codigo`,
      [req.params.id]
    )
    if (!r.rows[0]) return res.status(404).json({ error: 'No encontrado' })
    const u = r.rows[0]
    res.json({ ...u, rol: u.roles?.find(x => x && x !== 'null')?.toLowerCase() || 'operador' })
  } catch { res.status(500).json({ error: 'Error al obtener usuario' }) }
}

const actualizarUsuario = async (req, res) => {
  if (!uuidRe.test(String(req.params.id))) return res.status(400).json({ error: 'Identificador inválido' })
  const { nombre, apellido, correo, rol, password } = req.body
  if (!nombre || !apellido || !correo) return res.status(400).json({ error: 'Nombre, apellido y correo son requeridos' })
  if (!emailValido(correo)) return res.status(400).json({ error: 'Correo no válido' })
  const codigoRol = (rol || 'OPERADOR').toUpperCase()
  if (!['ADMINISTRADOR', 'OPERADOR', 'SOCIO'].includes(codigoRol)) return res.status(400).json({ error: 'Rol no permitido' })
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const otro = await client.query('SELECT id FROM usuarios WHERE LOWER(correo)=LOWER($1) AND id<>$2', [correo.trim().toLowerCase(), req.params.id])
    if (otro.rows.length > 0) {
      await client.query('ROLLBACK')
      return res.status(400).json({ error: 'El correo ya está en uso' })
    }
    if (password && String(password).length < 8) {
      await client.query('ROLLBACK')
      return res.status(400).json({ error: 'La contraseña debe tener al menos 8 caracteres' })
    }
    if (password) {
      const hash = await bcrypt.hash(password, 12)
      await client.query(
        'UPDATE usuarios SET nombre=$1, apellido=$2, correo=$3, password_hash=$4 WHERE id=$5::uuid',
        [nombre.trim(), apellido.trim(), correo.trim().toLowerCase(), hash, req.params.id]
      )
    } else {
      await client.query(
        'UPDATE usuarios SET nombre=$1, apellido=$2, correo=$3 WHERE id=$4::uuid',
        [nombre.trim(), apellido.trim(), correo.trim().toLowerCase(), req.params.id]
      )
    }
    const rolRow = await client.query('SELECT id FROM roles WHERE codigo=$1', [codigoRol])
    await client.query('DELETE FROM usuarios_roles WHERE usuario_id=$1::uuid', [req.params.id])
    await client.query(
      'INSERT INTO usuarios_roles (usuario_id,rol_id,asignado_por) VALUES ($1::uuid,$2,$3::uuid)',
      [req.params.id, rolRow.rows[0].id, req.usuario.id]
    )
    await client.query('COMMIT')
    res.json({ mensaje: 'Usuario actualizado' })
  } catch (err) {
    await client.query('ROLLBACK')
    console.error(err)
    res.status(500).json({ error: 'Error al actualizar usuario' })
  } finally { client.release() }
}

const cambiarEstadoUsuario = async (req, res) => {
  if (!uuidRe.test(String(req.params.id))) return res.status(400).json({ error: 'Identificador inválido' })
  const { accion, observaciones } = req.body
  if (!accion || !['inactivar', 'reactivar'].includes(accion)) return res.status(400).json({ error: 'Acción inválida' })
  if (accion === 'inactivar' && (!observaciones || !String(observaciones).trim())) {
    return res.status(400).json({ error: 'Las observaciones son obligatorias para dar de baja' })
  }
  if (String(req.params.id) === String(req.usuario.id) && accion === 'inactivar') {
    return res.status(400).json({ error: 'No puede inactivar su propia cuenta' })
  }
  try {
    if (accion === 'inactivar') {
      await pool.query(
        `UPDATE usuarios SET
           estado_id = (SELECT id FROM estados_generales WHERE codigo = 'INACTIVO'),
           baja_en = NOW(),
           baja_observaciones = $2
         WHERE id = $1::uuid`,
        [req.params.id, String(observaciones).trim().slice(0, 2000)]
      )
    } else {
      await pool.query(
        `UPDATE usuarios SET
           estado_id = (SELECT id FROM estados_generales WHERE codigo = 'ACTIVO'),
           baja_en = NULL,
           baja_observaciones = NULL,
           intentos_fallidos = 0,
           bloqueado_hasta = NULL
         WHERE id = $1::uuid`,
        [req.params.id]
      )
    }
    res.json({ mensaje: accion === 'inactivar' ? 'Usuario inactivado' : 'Usuario reactivado' })
  } catch { res.status(500).json({ error: 'Error al cambiar estado' }) }
}

// ── Cambiar contraseña propia ────────────────────────────────
const cambiarPassword = async (req, res) => {
  const { password_actual, password_nuevo } = req.body
  if (!password_actual || !password_nuevo)
    return res.status(400).json({ error: 'Contraseña actual y nueva son requeridas' })
  if (String(password_nuevo).length < 8)
    return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 8 caracteres' })
  if (password_actual === password_nuevo)
    return res.status(400).json({ error: 'La nueva contraseña debe ser diferente a la actual' })
  try {
    const r = await pool.query('SELECT password_hash FROM usuarios WHERE id = $1', [req.usuario.id])
    if (!r.rows[0]) return res.status(404).json({ error: 'Usuario no encontrado' })
    const valido = await bcrypt.compare(password_actual, r.rows[0].password_hash)
    if (!valido) return res.status(401).json({ error: 'La contraseña actual es incorrecta' })
    const hash = await bcrypt.hash(password_nuevo, 12)
    await pool.query(
      `UPDATE usuarios SET password_hash = $1, debe_cambiar_password = FALSE WHERE id = $2`,
      [hash, req.usuario.id]
    )
    res.json({ mensaje: 'Contraseña actualizada correctamente' })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Error al cambiar contraseña' })
  }
}

// ── Actualizar perfil propio ─────────────────────────────────
const actualizarPerfil = async (req, res) => {
  const { nombre, apellido, telefono } = req.body
  if (!nombre || !apellido)
    return res.status(400).json({ error: 'Nombre y apellido son requeridos' })
  try {
    const r = await pool.query(
      `UPDATE usuarios SET nombre = $1, apellido = $2, telefono = $3
       WHERE id = $4
       RETURNING id, nombre, apellido, correo, telefono`,
      [String(nombre).trim(), String(apellido).trim(),
       telefono ? String(telefono).trim() : null, req.usuario.id]
    )
    res.json(r.rows[0])
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Error al actualizar perfil' })
  }
}

module.exports = {
  login, registrar, perfil, listarUsuarios, obtenerUsuario,
  actualizarUsuario, cambiarEstadoUsuario, cambiarPassword, actualizarPerfil
}
