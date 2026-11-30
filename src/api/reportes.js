import api from './client.js'

const RUTA_BASE = '/api/v1/reportes'

export async function resumen() {
  return api.get(`${RUTA_BASE}/resumen`)
}

export async function masVendidos(limite = 5) {
  const datos = await api.get(`${RUTA_BASE}/mas-vendidos?limite=${encodeURIComponent(limite)}`)
  return Array.isArray(datos) ? datos : []
}

export async function topClientes(limite = 5) {
  const datos = await api.get(`${RUTA_BASE}/top-clientes?limite=${encodeURIComponent(limite)}`)
  return Array.isArray(datos) ? datos : []
}

export async function stock() {
  return api.get(`${RUTA_BASE}/stock`)
}
