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
  const {rows:[sesion]} = await pool.query('SELECT version_sesion FROM usuarios WHERE id=$1',[u.id])
  return { id: u.id, correo, password, token: jwt.sign({ id: u.id, version:sesion.version_sesion, rol: rol?.toLowerCase() }, process.env.JWT_SECRET) }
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
  await pool.query(`INSERT INTO roles_permisos(rol_id,permiso_id) SELECT r.id,p.id FROM roles r CROSS JOIN permisos p WHERE r.codigo='OPERADOR' ON CONFLICT DO NOTHING`)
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

test('bloqueo temporal caduca y la baja administrativa permanece', async () => {
  const u = await usuario('temporal','SOCIO')
  const login = password => api('/auth/login',null,{email:u.correo,password})
  for(let i=0;i<5;i++) assert.equal((await login('incorrecta')).status,401)
  assert.equal((await login(u.password)).status,403)
  await pool.query("UPDATE usuarios SET bloqueado_hasta=now()-interval '1 minute' WHERE id=$1",[u.id])
  assert.equal((await login(u.password)).status,200)
  await pool.query("UPDATE usuarios SET estado_id=(SELECT id FROM estados_generales WHERE codigo='INACTIVO'), bloqueado_hasta=now()-interval '1 minute' WHERE id=$1",[u.id])
  assert.equal((await login(u.password)).status,403)
})

test('retirar y restaurar el rol no rehabilita la sesión anterior', async () => {
  const u = await usuario('sesion','OPERADOR')
  const login = async () => (await (await api('/auth/login',null,{email:u.correo,password:u.password})).json()).token
  u.token = await login()
  assert.equal((await api('/reportes/prestamos',u)).status,200)
  await pool.query('DELETE FROM usuarios_roles WHERE usuario_id=$1',[u.id])
  await pool.query("INSERT INTO usuarios_roles(usuario_id,rol_id) SELECT $1,id FROM roles WHERE codigo='OPERADOR'",[u.id])
  assert.equal((await api('/reportes/prestamos',u)).status,401)
  assert.equal((await api('/auth/registro',u,{})).status,401)
  u.token = await login()
  assert.equal((await api('/reportes/prestamos',u)).status,200)
})

test('el chat resuelve al socio localmente sin compartir sus identificadores',async t=>{
  const original=global.fetch
  let enviado
  t.mock.method(global,'fetch',(url,opts)=>{
    if (!String(url).startsWith('https://generativelanguage.googleapis.com/')) return original(url,opts)
    enviado=opts.body
    return Response.json({candidates:[{content:{parts:[{text:'Resumen de [Socio 1]'}]}}]})
  })
  process.env.GEMINI_API_KEY='solo-prueba'
  const r=await api('/chat/consultar',operador,{mensaje:'Préstamos de 00000001, contacto falso@example.invalid'})
  assert.equal(r.status,200)
  assert.ok(enviado.includes('socio_consultado'))
  for(const privado of ['00000001','falso@example.invalid',titular.id,prestamo]) assert.ok(!enviado.includes(privado))
  assert.match((await r.json()).respuesta,/00000001/)
})

test('cambiar permisos del rol invalida sus sesiones activas', async () => {
  const u = await usuario('permiso','OPERADOR')
  assert.equal((await api('/reportes/prestamos',u)).status,200)
  const {rows:[p]}=await pool.query("INSERT INTO permisos(codigo,nombre,modulo,accion) VALUES ('TEST_LECTURA','Sintético','prueba','VER') RETURNING id")
  await pool.query("INSERT INTO roles_permisos(rol_id,permiso_id) SELECT id,$1 FROM roles WHERE codigo='OPERADOR'",[p.id])
  assert.equal((await api('/reportes/prestamos',u)).status,401)
})

const tablasCuenta = { AHORRO: 'cuentas_ahorro', CORRIENTE: 'cuentas_corriente' }

async function prepararReversion(tipoOrigen, tipoDestino) {
  const personal = await usuario(randomUUID(), 'OPERADOR')
  const cuentas = []
  for (const tipo of [tipoOrigen, tipoDestino]) {
    const numero = randomUUID().slice(0, 18)
    const { rows } = await pool.query(
      `INSERT INTO ${tablasCuenta[tipo]}(socio_id,numero_cuenta,saldo,estado_id)
       SELECT id,$1,100,1 FROM socios WHERE usuario_id=$2 RETURNING id`,
      [numero, cuentas.length ? otro.id : titular.id])
    cuentas.push(rows[0].id)
  }
  const [emisor,receptor] = cuentas
  const envio = await api('/transferencias', titular, {
    cuenta_origen_id:emisor, tipo_origen:tipoOrigen, cuenta_destino_id:receptor,
    tipo_destino:tipoDestino, monto:'17.25', descripcion:'Prueba de devolución',
  })
  assert.equal(envio.status,200)
  const {referencia} = await envio.json()
  const {rows:[tx]} = await pool.query('SELECT id FROM transferencias WHERE referencia=$1',[referencia])
  const historial = async () => {
    const respuesta = await api('/transferencias?cuenta_id='+emisor,titular)
    assert.equal(respuesta.status,200)
    const filas = await respuesta.json()
    assert.equal(filas.length,1)
    assert.equal(filas[0].id,tx.id)
    return filas[0].estado
  }
  const balances = async () => {
    const {rows:[r]} = await pool.query(
      `SELECT a.saldo AS emisor,b.saldo AS receptor FROM ${tablasCuenta[tipoOrigen]} a,
       ${tablasCuenta[tipoDestino]} b WHERE a.id=$1 AND b.id=$2`, cuentas)
    return [r.emisor,r.receptor]
  }
  const movimientos = async () => (await pool.query(
    `SELECT m.cuenta_id,m.tipo_cuenta,m.cuenta_destino_id,m.monto,m.saldo_anterior,m.saldo_posterior,
       m.referencia,m.registrado_por,t.codigo FROM movimientos_cuenta m
       JOIN tipos_movimiento t ON t.id=m.tipo_mov_id WHERE m.referencia IN ($1,$2)
       ORDER BY m.referencia,m.cuenta_id`,[referencia,'REV-'+referencia])).rows
  const revertir = (u=personal) => fetch(url+'/transferencias/'+tx.id+'/estado',{
    method:'PATCH', headers:{ Authorization:'Bearer '+u.token,'Content-Type':'application/json' },
    body:JSON.stringify({estado:'REVERTIDA'}),
  })
  assert.equal(await historial(),'COMPLETADA')
  assert.deepEqual(await balances(),['82.75','117.25'])
  assert.equal((await movimientos()).length,2)
  return {tx,emisor,receptor,personal,referencia,historial,balances,movimientos,revertir}
}

for (const tipoOrigen of Object.keys(tablasCuenta)) {
  for (const tipoDestino of Object.keys(tablasCuenta)) {
    test('reversión '+tipoOrigen+' a '+tipoDestino+' restaura los saldos y el diario', async () => {
      const t = await prepararReversion(tipoOrigen,tipoDestino)
      assert.equal((await t.revertir(otro)).status,403)
      assert.equal((await t.revertir()).status,200)
      assert.equal(await t.historial(),'REVERTIDA')
      assert.deepEqual(await t.balances(),['100.00','100.00'])
      assert.equal((await t.revertir()).status,400)
      const diario = await t.movimientos()
      assert.equal(diario.length,4)
      const reversos = diario.filter(m=>m.codigo==='REVERSION')
      assert.equal(reversos.length,2)
      for (const m of reversos) {
        assert.equal(m.referencia,'REV-'+t.referencia)
        assert.equal(m.registrado_por,t.personal.id)
        assert.equal(m.monto,'17.25')
        assert.equal(m.saldo_posterior,'100.00')
        const debito = m.cuenta_id === t.receptor
        assert.equal(m.cuenta_id,debito ? t.receptor : t.emisor)
        assert.equal(m.tipo_cuenta,debito ? tipoDestino : tipoOrigen)
        assert.equal(m.cuenta_destino_id,debito ? t.emisor : null)
        assert.equal(m.saldo_anterior,debito ? '117.25' : '82.75')
      }
      assert.deepEqual(await t.balances(),['100.00','100.00'])
    })
  }
}

test('dos reversiones concurrentes producen una sola devolución', async () => {
  const t = await prepararReversion('CORRIENTE','AHORRO')
  const respuestas = await Promise.all([t.revertir(),t.revertir()])
  assert.deepEqual(respuestas.map(r=>r.status).sort(),[200,400])
  assert.deepEqual(await t.balances(),['100.00','100.00'])
  assert.equal((await t.movimientos()).length,4)
  assert.equal(await t.historial(),'REVERTIDA')
})

test('un error al marcar REVERTIDA revierte los dos movimientos, saldos y estado', async () => {
  const t = await prepararReversion('AHORRO','CORRIENTE')
  const previo = await t.movimientos()
  await pool.query("ALTER TABLE transferencias ADD CONSTRAINT fallo_al_revertir CHECK (estado <> 'REVERTIDA') NOT VALID")
  try {
    assert.equal((await t.revertir()).status,500)
    assert.equal(await t.historial(),'COMPLETADA')
    assert.deepEqual(await t.movimientos(),previo)
    assert.deepEqual(await t.balances(),['82.75','117.25'])
  } finally {
    await pool.query('ALTER TABLE transferencias DROP CONSTRAINT fallo_al_revertir')
  }
  assert.equal((await t.revertir()).status,200)
  assert.deepEqual(await t.balances(),['100.00','100.00'])
})

test('alcance de recursos por sesión, titular y permiso efectivo', async () => {
  const { rows: [s] } = await pool.query('SELECT id FROM socios WHERE usuario_id=$1',[titular.id])
  const { rows: [c] } = await pool.query(
    "INSERT INTO cuentas_corriente(socio_id,numero_cuenta,saldo,estado_id) SELECT $1,$2,100,id FROM estados_generales WHERE codigo='ACTIVO' RETURNING id",
    [s.id,randomUUID().slice(0,15)])
  const autorizado = await usuario('lector-pruebas','OPERADOR')
  const restringido = await usuario('sin-permisos','ADMINISTRADOR')
  const rutas = [
    ['/cuentas-ahorro/',origen,''], ['/cuentas-ahorro/',origen,'/extracto'],
    ['/cuentas-corriente/',c.id,''], ['/cuentas-corriente/',c.id,'/extracto'],
    ['/socios/',s.id,''], ['/socios/',s.id,'/resumen'],
    ['/cuentas-ahorro/socio/',s.id,''], ['/cuentas-corriente/socio/',s.id,''],
    ['/tarjetas/socio/',s.id,''], ['/prestamos/',prestamo,'']
  ]
  for (const [base,id,sufijo] of rutas) {
    const ruta = base + id + sufijo
    for (const [persona,estado] of [[titular,200],[otro,404],[autorizado,200],[restringido,403],[null,401]]) {
      assert.equal((await api(ruta,persona)).status,estado,ruta)
    }
    assert.equal((await api(base+randomUUID()+sufijo,titular)).status,404)
    assert.equal((await api(ruta+'?usuario_id='+titular.id+'&socio_id='+s.id,otro)).status,404)
  }
  await pool.query("DELETE FROM roles_permisos WHERE rol_id=(SELECT id FROM roles WHERE codigo='OPERADOR') AND permiso_id=(SELECT id FROM permisos WHERE codigo='AHORRO_VER')")
  assert.equal((await api('/cuentas-ahorro/'+origen,autorizado)).status,401)
  const sinLectura = await usuario('operador-sin-lectura','OPERADOR')
  assert.equal((await api('/cuentas-ahorro/'+origen,sinLectura)).status,403)
})

test('el cliente HTTP inicia sesión y consulta su cuenta con el token recibido', async () => {
  const {default: cliente} = await import('../../frontend/src/services/api.js')
  const valores = new Map()
  const storage = {getItem:k=>valores.get(k) || null, setItem:(k,v)=>valores.set(k,v),removeItem:k=>valores.delete(k)}
  const anterior = Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:storage})
  try {
    const login = await cliente.post('/auth/login',{email:titular.correo,password:titular.password},{baseURL:url,proxy:false})
    storage.setItem('ww_token',login.data.token)
    const {data} = await cliente.get('/cuentas-ahorro/'+origen,{baseURL:url,proxy:false})
    assert.equal(data.id,origen)
  } finally {
    if (anterior) Object.defineProperty(globalThis,'localStorage',anterior)
    else delete globalThis.localStorage
  }
})

test('las rutas financieras comprueban autenticación y permiso antes del controlador', async () => {
  const personal = await usuario('sin-acceso-global','ADMINISTRADOR')
  const router = require('../src/routes')
  const modulos = new Set(['socios','cuentas-ahorro','cuentas-corriente','aportaciones','prestamos','solicitudes','transferencias','tarjetas','ahorro-kids','reportes','caja-chica','chat','auditoria'])
  for (const {route} of router.stack) {
    if (!route || !modulos.has(route.path.split('/')[1])) continue
    const method = Object.keys(route.methods)[0].toUpperCase()
    const path = route.path.replace(/:\w+/g,randomUUID())
    for (const [headers,esperado] of [[{},401],[{Authorization:'Bearer '+personal.token},403]]) {
      assert.equal((await fetch(url+path,{method,headers})).status,esperado,method+' '+route.path)
    }
  }
})

test('colecciones y filtros mantienen el alcance del socio', async () => {
  const {rows:[s]} = await pool.query('SELECT id FROM socios WHERE usuario_id=$1',[titular.id])
  const kids = await pool.query("INSERT INTO ahorro_kids(socio_id,nombre_menor,estado_id) SELECT $1,'Menor ficticio',id FROM estados_generales WHERE codigo='ACTIVO' RETURNING id",[s.id])
  const ruta = '/ahorro-kids/'+kids.rows[0].id
  assert.equal((await api(ruta+'/historial',titular)).status,200)
  assert.equal((await api(ruta+'/historial',otro)).status,404)
  assert.equal((await api(ruta+'/depositar',otro,{monto:1,descripcion:'Prueba'})).status,404)
  assert.equal((await (await api('/ahorro-kids',otro)).json()).length,0)
  assert.deepEqual((await (await api('/socios',otro)).json()).map(f=>f.usuario_id),[otro.id])
  assert.deepEqual(await (await api('/aportaciones?socio_id='+s.id,otro)).json(),[])
  assert.equal((await api('/caja-chica',otro)).status,403)
})

test('el permiso de abrir cuentas no autoriza depósitos ni retiros', async () => {
  await pool.query("INSERT INTO roles_permisos SELECT r.id,p.id FROM roles r CROSS JOIN permisos p WHERE r.codigo='ADMINISTRADOR' AND p.codigo='AHORRO_CREAR' ON CONFLICT DO NOTHING")
  const apertura = await usuario('solo-apertura','ADMINISTRADOR')
  for (const accion of ['depositar','retirar']) {
    const respuesta = await api('/cuentas-ahorro/'+origen+'/'+accion,apertura,{monto:1})
    assert.equal(respuesta.status,403)
  }
})
