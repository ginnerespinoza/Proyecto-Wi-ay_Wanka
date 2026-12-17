import test from 'node:test'
import assert from 'node:assert/strict'
import api from '../src/services/api.js'

test('el interceptor conserva la sesión en 403 y redirige una sola vez en 401', async () => {
  const valores = new Map([['ww_token','sintetico'],['ww_usuario','{}']])
  const peticiones = [], avisos = []
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k=>valores.get(k), removeItem:k=>valores.delete(k)
  }})
  globalThis.window = {location:{pathname:'/cliente',replace:p=>peticiones.push(p)},dispatchEvent:e=>avisos.push(e.type)}
  async function respuesta(status) {
    await assert.rejects(api.get('/auth/perfil',{adapter:config=>Promise.reject(Object.assign(new Error(),{config,response:{status}}))}))
  }
  await respuesta(403)
  assert.equal(valores.get('ww_token'),'sintetico')
  assert.deepEqual(avisos,['ww-acceso-denegado'])
  await respuesta(401)
  await respuesta(401)
  assert.equal(valores.size,0)
  assert.deepEqual(peticiones,['/login'])
})
