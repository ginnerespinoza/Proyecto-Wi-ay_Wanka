// Solo estos temas y valores financieros estructurados cruzan el límite del proveedor.
function consultaPrivada(mensaje, contexto) {
  const texto = mensaje.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const temas = [
    [/prestamo|credito/, 'préstamos'], [/mora|vencid|alerta/, 'morosidad'],
    [/cuota|pago/, 'cuotas y pagos'], [/aport/, 'aportaciones'], [/ahorro|saldo|cuenta/, 'saldos'],
    [/caja|ingreso|egreso/, 'caja chica'], [/compar/, 'comparación'], [/mayor|m[aá]ximo|primer|lider|ranking/, 'valores más altos'],
    [/menor|minimo|ultimo/, 'valores más bajos'], [/promedio|media/, 'promedio'],
    [/cuantos|cantidad|conteo/, 'cantidad'], [/total|suma/, 'total'], [/proxim|vencer/, 'próximos vencimientos'],
  ].filter(([patron]) => patron.test(texto)).map(([,tema]) => tema)
  const nombres = new Map()
  const alias = (id, nombre) => {
    if (!nombres.has(id)) nombres.set(id, { etiqueta: '[Socio ' + (nombres.size + 1) + ']', nombre })
    return nombres.get(id).etiqueta
  }
  const alertas = contexto.alertas_cuotas
  const aportes = contexto.aportaciones_del_anio
  const socio = contexto.socio_consultado
  const resumen = {}
  for (const campo of ['total_socios_activos','prestamos_activos','monto_prestamos_activos','aportaciones_anio_actual','ahorro_kids_activo','total_ingresos','total_egresos','saldo_actual']) {
    if (contexto.resumen_general[campo] != null) resumen[campo] = Number(contexto.resumen_general[campo])
  }
  const seguro = {
    fecha: contexto.fecha, resumen_general: resumen, cuentas: contexto.cuentas, caja_chica: contexto.caja_chica,
    alertas_cuotas: {
      total_vencidas: alertas.total_vencidas, total_pendientes: alertas.total_pendientes,
      detalle: alertas.detalle.map(({socio,codigo,cuota,monto,vence,dias_mora,estado}) =>
        ({socio:alias(codigo,socio),cuota,monto,vence,dias_mora,estado})),
    },
    aportaciones_del_anio: {
      anio:aportes.anio, socios:aportes.socios, total_recaudado:aportes.total_recaudado,
      detalle:aportes.detalle.map(a=>({socio:alias(a.codigo,a.nombres+' '+a.apellidos),total_aportado:Number(a.total_aportado),meses_pagados:Number(a.meses_pagados)})),
    },
  }
  if (socio) {
    seguro.socio_consultado = {
      socio:alias(socio.codigo,socio.nombre), estado_financiero:socio.estado_financiero, prestamos:socio.prestamos,
      aportaciones_anio_actual:socio.aportaciones_anio_actual, saldos:socio.saldos,
    }
  }
  const etiquetas = new Map([...nombres.values()].map(n=>[n.etiqueta,n.nombre]))
  return {
    contexto:seguro,
    pregunta:'Explica ' + (temas.join(', ') || 'el resumen financiero') + (socio ? ' del socio consultado.' : ' del conjunto.'),
    restaurar:respuesta=>respuesta.replace(/\[Socio \d+\]/g, etiqueta=>etiquetas.get(etiqueta) || etiqueta),
  }
}
module.exports = { consultaPrivada }
