const test = require('node:test')
const assert = require('node:assert/strict')
const { randomBytes } = require('node:crypto')
const pool = require('../src/db/pool')
const jwt = require('jsonwebtoken')
const { verificarToken, staff } = require('../src/middleware/auth')
const { simularCuota } = require('../src/controllers/prestamosController')
const { transferir } = require('../src/controllers/transferenciasController')

function respuesta() {
  return { codigo:200, status(n) { this.codigo=n; return this }, json(valor) { this.valor=valor } }
}

test('firma y expiración del token se validan antes de aceptar la identidad', async t => {
  t.mock.method(pool,'query',async () => ({rowCount:1}))
  process.env.JWT_SECRET = randomBytes(32).toString('hex')
  const valido = jwt.sign({ rol:'socio', version:1 }, process.env.JWT_SECRET)
  const vencido = jwt.sign({ exp:1 }, process.env.JWT_SECRET)
  for (const [token, autorizado] of [[valido,true],[vencido,false],['invalido',false]]) {
    const req = { headers:{ authorization:'Bearer '+token } }
    const res = respuesta()
    let paso = false
    await verificarToken(req,res,()=>{ paso=true })
    assert.equal(paso,autorizado)
    if (autorizado) assert.equal(req.usuario.rol,'socio')
    else assert.equal(res.codigo,401)
  }
})

test('solo los dos roles de personal acceden a los reportes globales', () => {
  for (const rol of ['administrador','operador','socio',undefined]) {
    const res = respuesta()
    let paso = false
    staff({usuario:{rol}},res,()=>{ paso=true })
    assert.equal(paso,['administrador','operador'].includes(rol))
  }
})

test('simulación sin interés devuelve capital dividido entre cuotas', () => {
  const res = respuesta()
  simularCuota({query:{monto:'120',tasa_interes:0,num_cuotas:3}},res)
  assert.deepEqual(res.valor,{monto_cuota:40,total_pagar:120,total_interes:0})
})

test('simulación rechaza tasas, cuotas e importes inválidos', () => {
  for (const valor of [{tasa_interes:'abc'},{num_cuotas:'1.5'},{monto:'50abc'}]) {
    const res = respuesta()
    simularCuota({query:{monto:100,tasa_interes:2,num_cuotas:2,...valor}},res)
    assert.equal(res.codigo,400)
  }
})

test('una cuenta no puede transferirse a sí misma con distinta capitalización de UUID', async () => {
  const id = 'abcdef12-3456-4123-8456-abcdef123456'
  const res = respuesta()
  await transferir({body:{cuenta_origen_id:id,cuenta_destino_id:id.toUpperCase()}},res)
  assert.equal(res.codigo,400)
})
