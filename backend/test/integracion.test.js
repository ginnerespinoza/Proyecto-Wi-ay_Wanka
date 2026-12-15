const { test, before, after } = require('node:test')
const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')

if (process.env.DB_NAME !== 'ww_pruebas' || process.env.DB_HOST !== '127.0.0.1' ||
    process.env.WW_CLUSTER_TEMPORAL !== '1') {
  throw new Error('Ejecute test/integracion.ps1 para crear una base temporal')
}
const pool = require('../src/db/pool')
const express = require('express')
const jwt = require('jsonwebtoken')
const bcrypt = require('bcrypt')
const app = express()
app.use(express.json())
app.use('/api', require('../src/routes'))

let server, url, titular, otro, operador, origen, destino, prestamo
async function usuario(alias, rol) {
  const correo = alias + '@example.invalid'
  const password = randomUUID()
  const hash = await bcrypt.hash(password, 4)
  const { rows: [u] } = await pool.query(
    'INSERT INTO usuarios(nombre,apellido,correo,password_hash) VALUES ($1,$1,$2,$3) RETURNING id',
    [alias, correo, hash])
  if (rol) await pool.query('INSERT INTO usuarios_roles(usuario_id,rol_id) SELECT $1,id FROM roles WHERE codigo=$2', [u.id, rol])
  return { id: u.id, correo, password, token: jwt.sign({ id: u.id, rol: rol?.toLowerCase() }, process.env.JWT_SECRET) }
}
async function socio(u, codigo) {
  const { rows } = await pool.query('INSERT INTO socios(usuario_id,codigo,nombres,apellidos,dni) VALUES ($1,$2,$2,$2,$2) RETURNING id', [u.id,codigo])
  return rows[0].id
}
async function cuenta(socioId, numero) {
  const { rows } = await pool.query("INSERT INTO cuentas_ahorro(socio_id,numero_cuenta,saldo,estado_id) SELECT $1,$2,100,id FROM estados_generales WHERE codigo='ACTIVO' RETURNING id", [socioId,numero])
  return rows[0].id
}
async function api(path, u, body) {
  const headers = { 'Content-Type': 'application/json' }
  if (u) headers.Authorization = 'Bearer ' + u.token
  return fetch(url + path, { headers, method: body ? 'POST' : 'GET', body: body && JSON.stringify(body) })
}
function transferencia(u, monto) {
  return api('/transferencias', u, { cuenta_origen_id: origen, tipo_origen: 'AHORRO', cuenta_destino_id: destino, tipo_destino: 'AHORRO', monto, descripcion: 'Prueba sintética' })
}
async function saldos() {
  return (await pool.query('SELECT saldo::float8 AS saldo FROM cuentas_ahorro WHERE id IN ($1,$2) ORDER BY numero_cuenta',[origen,destino])).rows.map(r => r.saldo)
}
before(async () => {
  assert.equal((await pool.query('SELECT count(*)::int AS n FROM usuarios')).rows[0].n, 0)
  titular = await usuario('titular','SOCIO')
  otro = await usuario('otro','SOCIO')
  operador = await usuario('operador','OPERADOR')
  const id = await socio(titular,'00000001')
  origen = await cuenta(id,'00001')
  destino = await cuenta(await socio(otro,'00000002'),'00002')
  const { rows } = await pool.query("INSERT INTO prestamos(socio_id,monto,tasa_interes,num_cuotas,monto_cuota,total_interes,total_pagar,fecha_desembolso,fecha_fin_estimada) VALUES ($1,100,0,1,100,0,100,current_date,current_date+30) RETURNING id",[id])
  prestamo = rows[0].id
  await new Promise((resolve,reject) => { server = app.listen(0,'127.0.0.1',resolve); server.once('error', reject) })
  url = 'http://127.0.0.1:' + server.address().port + '/api'
})
after(async () => { if (server) await new Promise(r => server.close(r)); await pool.end() })

test('login acepta credenciales válidas y rechaza contraseña o rol incorrectos', async () => {
  const login = (u, password) => api('/auth/login', null, {email:u.correo,password})
  assert.equal((await login(titular,titular.password)).status,200)
  assert.equal((await login(titular,'incorrecta')).status,401)
  const sinRol = await usuario('sinrol')
  assert.equal((await login(sinRol,sinRol.password)).status,403)
})
test('reporte requiere sesión de personal', async () => {
  for (const [u,status] of [[null,401],[otro,403],[operador,200]]) assert.equal((await api('/reportes/prestamos',u)).status,status)
})
test('préstamos y cuotas solo visibles al socio titular o al personal', async () => {
  assert.deepEqual(await (await api('/prestamos',otro)).json(),[])
  assert.equal((await api('/prestamos/'+prestamo,otro)).status,404)
  const detalle = await (await api('/prestamos/'+prestamo,titular)).json()
  assert.equal(detalle.cuotas.length,1)
  assert.equal(Number(detalle.cuotas[0].monto_total),100)
})
test('rechazo de débito ajeno, importe inválido y saldo insuficiente conserva ambos saldos',async () => {
  const antes = await saldos()
  for (const [u,m,status] of [[otro,5,404],[titular,'1abc',400],[titular,101,400]]) assert.equal((await transferencia(u,m)).status,status)
  assert.deepEqual(await saldos(),antes)
  assert.equal((await pool.query('SELECT count(*)::int AS n FROM movimientos_cuenta')).rows[0].n,0)
})
test('transferencia propia contabiliza dos movimientos y conserva el total', async () => {
  assert.equal((await transferencia(titular,12.50)).status,200)
  assert.deepEqual(await saldos(),[87.5,112.5])
  const { rows } = await pool.query('SELECT count(*)::int AS n, count(DISTINCT referencia)::int AS refs FROM movimientos_cuenta')
  assert.deepEqual(rows[0],{ n:2, refs:1 })
})
test('un fallo posterior a los movimientos revierte ambos saldos', async () => {
  await pool.query("ALTER TABLE transferencias ADD CONSTRAINT solo_prueba CHECK (monto <> 7)")
  const antes = await saldos()
  assert.equal((await transferencia(titular,7)).status,500)
  assert.deepEqual(await saldos(),antes)
  assert.equal((await pool.query('SELECT count(*)::int AS n FROM movimientos_cuenta')).rows[0].n,2)
})
test('pagos simultáneos no superan el monto de la cuota', async () => {
  const { rows:[cuota] } = await pool.query('SELECT id FROM cuotas WHERE prestamo_id=$1',[prestamo])
  const pago = () => api('/prestamos/pago',operador,{cuota_id:cuota.id,monto_pagado:70})
  const resultados = await Promise.all([pago(),pago()])
  assert.deepEqual(resultados.map(r=>r.status).sort(),[200,400])
  assert.equal((await pool.query('SELECT sum(monto_pagado)::int AS total FROM pagos_cuota')).rows[0].total,70)
})
