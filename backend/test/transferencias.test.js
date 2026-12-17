const { test } = require('node:test')
const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')
const pool = require('../src/db/pool')
const { transferir } = require('../src/controllers/transferenciasController')
const router = require('../src/routes')
const { verificarToken, staff } = require('../src/middleware/auth')

test('todas las rutas de reportes comprueban la sesión y el rol antes del controlador', () => {
  const routes = router.stack.filter(layer => layer.route?.path.startsWith('/reportes/'))
  assert.equal(routes.length,5)
  for (const {route} of routes) {
    assert.deepEqual(route.stack.slice(0,2).map(layer => layer.handle),[verificarToken,staff])
  }
})

test('el controlador deniega un origen fuera de alcance antes de escribir', async t => {
  const origen = randomUUID()
  const destino = randomUUID()
  const usuario = { id:randomUUID(), rol:'socio' }
  const consultas = []
  let liberado = false
  t.mock.method(pool,'connect',async () => ({
    async query(sql, params) {
      consultas.push(sql)
      if (sql.includes('AS estado_codigo')) {
        assert.match(sql,/s\.id = c\.socio_id AND s\.usuario_id = \$3/)
        assert.deepEqual(params,[origen,false,usuario.id])
      }
      return { rows:[] }
    },
    release() { liberado = true }
  }))
  const res = { status(code) { this.code=code; return this }, json() {} }
  await transferir({ usuario, body:{cuenta_origen_id:origen, tipo_origen:'AHORRO', cuenta_destino_id:destino, tipo_destino:'CORRIENTE',monto:10,descripcion:'Prueba'} },res)
  assert.equal(res.code,404)
  assert.equal(consultas.at(-1),'ROLLBACK')
  assert.equal(consultas.some(sql=>sql.includes('INSERT') || sql === 'COMMIT'),false)
  assert.equal(liberado,true)
})
