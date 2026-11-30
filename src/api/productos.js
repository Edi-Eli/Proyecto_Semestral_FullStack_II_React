import api, { extraerLista } from './client.js'
import * as mock from './mock.js'

const USAR_MOCK = (import.meta.env.VITE_USAR_MOCK ?? 'false') !== 'false'

function construirQuery(ruta, parametros = {}) {
  const query = new URLSearchParams()
  Object.entries(parametros).forEach(([clave, valor]) => {
    if (valor !== undefined && valor !== null && valor !== '') {
      query.append(clave, valor)
    }
  })
  const texto = query.toString()
  return texto ? `${ruta}?${texto}` : ruta
}

function normalizarPagina(datos) {
  if (!datos) return { content: [], totalElements: 0, totalPages: 1, number: 0, size: 0 }
  if (Array.isArray(datos.content)) return datos
  const content = extraerLista(datos)
  const page = datos.page || {}
  return {
    content,
    totalElements: page.totalElements ?? content.length,
    totalPages: page.totalPages ?? 1,
    number: page.number ?? 0,
    size: page.size ?? content.length,
  }
}

export async function listar(opciones = {}) {
  if (USAR_MOCK) return mock.listarProductos(opciones)
  return normalizarPagina(await api.get(construirQuery('/api/v1/productos', opciones)))
}

export async function detalle(id) {
  if (USAR_MOCK) return mock.obtenerProducto(id)
  return api.get(`/api/v1/productos/${id}`)
}

export async function listarOfertas(opciones = {}) {
  if (USAR_MOCK) return mock.listarOfertas(opciones)
  return normalizarPagina(await api.get(construirQuery('/api/v1/productos/ofertas', opciones)))
}

export async function listarCriticos(opciones = {}) {
  if (USAR_MOCK) return mock.listarCriticos(opciones)
  return extraerLista(await api.get(construirQuery('/api/v1/productos/criticos', opciones)))
}

export async function listarCategorias() {
  if (USAR_MOCK) return mock.listarCategorias()
  return extraerLista(await api.get('/api/v1/categorias'))
}

export async function listarSubcategorias(categoriaId) {
  if (USAR_MOCK) return mock.listarSubcategorias(categoriaId)
  return extraerLista(await api.get(construirQuery('/api/v1/subcategorias', { categoriaId })))
}

export async function crearSubcategoria(datos) {
  if (USAR_MOCK) return mock.crearSubcategoria(datos)
  return api.post('/api/v1/subcategorias', datos)
}

export async function actualizarSubcategoria(id, datos) {
  if (USAR_MOCK) return mock.actualizarSubcategoria(id, datos)
  return api.put(`/api/v1/subcategorias/${id}`, datos)
}

export async function eliminarSubcategoria(id) {
  if (USAR_MOCK) return mock.eliminarSubcategoria(id)
  return api.delete(`/api/v1/subcategorias/${id}`)
}

export async function crearCategoria(datos) {
  if (USAR_MOCK) return mock.crearCategoria(datos)
  return api.post('/api/v1/categorias', datos)
}

export async function actualizarCategoria(id, datos) {
  if (USAR_MOCK) return mock.actualizarCategoria(id, datos)
  return api.put(`/api/v1/categorias/${id}`, datos)
}

export async function eliminarCategoria(id) {
  if (USAR_MOCK) return mock.eliminarCategoria(id)
  return api.delete(`/api/v1/categorias/${id}`)
}

export async function crearProducto(datos) {
  if (USAR_MOCK) return mock.crearProducto(datos)
  return api.post('/api/v1/productos', datos)
}

export async function actualizarProducto(id, datos) {
  if (USAR_MOCK) return mock.actualizarProducto(id, datos)
  return api.put(`/api/v1/productos/${id}`, datos)
}

export async function eliminarProducto(id) {
  if (USAR_MOCK) return mock.eliminarProducto(id)
  return api.delete(`/api/v1/productos/${id}`)
}

export async function actualizarStock(id, datos) {
  if (USAR_MOCK) return mock.actualizarStock(id, datos)
  return api.patch(`/api/v1/productos/${id}/stock`, datos)
}
