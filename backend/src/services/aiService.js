const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models'

async function generarRespuesta({ sistema, mensaje }) {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    const e = new Error('GEMINI_API_KEY no configurada')
    e.codigo = 'SIN_API_KEY'
    throw e
  }
  const modelo = process.env.AI_MODEL || 'gemini-flash-lite-latest'
  const control = new AbortController()
  const timeout = setTimeout(() => control.abort(), 60000)

  try {
    const res = await fetch(`${GEMINI_URL}/${modelo}:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: control.signal,
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: mensaje }] }],
        systemInstruction: { parts: [{ text: sistema }] },
        generationConfig: { temperature: 0.2, maxOutputTokens: 2048 },
      }),
    })

    const data = await res.json()
    if (!res.ok) {
      const errMsg = data?.error?.message || `Gemini respondió ${res.status}`
      const e = new Error(errMsg)
      e.codigo = 'IA_ERROR'
      throw e
    }

    const texto = (data?.candidates?.[0]?.content?.parts || [])
      .map(p => p.text || '')
      .join('')
      .trim()

    if (!texto) {
      const e = new Error('Gemini no devolvió respuesta')
      e.codigo = 'IA_VACIA'
      throw e
    }
    return texto
  } catch (err) {
    if (err.codigo) throw err
    const e = new Error(err.name === 'AbortError' ? 'Tiempo de espera agotado' : 'Error al consultar la IA')
    e.codigo = 'IA_ERROR'
    throw e
  } finally {
    clearTimeout(timeout)
  }
}

module.exports = { generarRespuesta }