function esPersonal(usuario) {
  return ['administrador', 'operador'].includes(usuario?.rol?.toLowerCase())
}

module.exports = { esPersonal }
