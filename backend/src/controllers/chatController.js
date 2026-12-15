const { consultaPrivada } = require('../services/consultaPrivada')
const { generarContexto } = require('../services/financialContext')
const { generarRespuesta } = require('../services/aiService')

const consultar = async (req, res) => {
  const mensaje = String(req.body?.mensaje || '').trim()
  if (!mensaje) return res.status(400).json({ error: 'Ingrese una consulta' })
  if (mensaje.length > 2000) return res.status(400).json({ error: 'Consulta demasiado extensa' })

  try {
    const contexto = await generarContexto(mensaje)

    const privada = consultaPrivada(mensaje, contexto)
    const sistema = `
Eres un asistente financiero del sistema WIÑAY WANKA para personal autorizado (administradores y operadores).
Respondes en español, de forma clara, breve y profesional.

Reglas:
- LA ÚNICA fuente de datos es el JSON "CONTEXTO FINANCIERO". No inventes montos, cifras ni nombres que no estén en él.
- Si la pregunta pide información que el contexto no cubre, responde honestamente que no dispones de ese dato y sugiere la sección del sistema donde revisarla.
- Formatea montos en S/ con separador de miles y 2 decimales (ej. S/ 12,500.00).
- Cuando se consultó por un socio (campo socio_consultado), prioriza SIEMPRE responder con su información.
- Si hay socio_consultado y el contexto incluye alertas suyas o de cuotas, menciónalas.
- Sé concreto: usa listas cortas o viñetas si hay varios datos.

CONTEXTO FINANCIERO:
${JSON.stringify(privada.contexto, null, 2)}
`.trim()

    const respuesta = await generarRespuesta({ sistema, mensaje: privada.pregunta })
    res.json({ respuesta: privada.restaurar(respuesta) })
  } catch (err) {
    if (err.codigo === 'SIN_API_KEY') {
      return res.status(500).json({ error: 'El asistente no está configurado: define GEMINI_API_KEY en backend/.env' })
    }
    res.status(502).json({ error: err.message || 'Error al consultar el asistente' })
  }
}

module.exports = { consultar }