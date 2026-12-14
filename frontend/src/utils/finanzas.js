export function nombreSocio(s) {
  if (!s) return ''
  const n = s.nombres ?? s.nombre ?? ''
  const a = s.apellidos ?? s.apellido ?? ''
  return `${n} ${a}`.trim()
}

export function socioActivo(s) {
  if (!s) return false
  if (typeof s.activo === 'boolean') return s.activo
  if (s.estado == null || s.estado === '') return true
  return String(s.estado).toUpperCase() === 'ACTIVO'
}

export function normEstado(c) {
  return String(c || '').toLowerCase()
}

export function tasaMensualPct(tasaDecimal) {
  const x = Number(tasaDecimal)
  if (!Number.isFinite(x)) return '0'
  return (x <= 1 ? x * 100 : x).toFixed(2)
}
