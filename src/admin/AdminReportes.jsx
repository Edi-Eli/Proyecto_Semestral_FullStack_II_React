import { useEffect, useState } from 'react'
import Loader from '../components/common/Loader.jsx'
import MensajeError from '../components/common/MensajeError.jsx'
import * as pedidosApi from '../api/pedidos.js'
import * as productosApi from '../api/productos.js'
import * as reportesApi from '../api/reportes.js'
import * as usuariosApiReal from '../api/usuarios.js'
import * as usuariosMock from '../utils/mocks/usuarios.mock.js'
import { formatearPrecioCLP } from '../utils/productoHelpers.js'

const USAR_MOCK = (import.meta.env.VITE_USAR_MOCK ?? 'false') !== 'false'
const usuariosApi = USAR_MOCK ? usuariosMock : usuariosApiReal

async function cargarDesdeReportes() {
  const [resumen, masVendidos, topClientes, stock, usuarios] = await Promise.all([
    reportesApi.resumen(),
    reportesApi.masVendidos(5),
    reportesApi.topClientes(5),
    reportesApi.stock(),
    usuariosApi.listarUsuarios(),
  ])
  return {
    totalRecaudado: Number(resumen?.recaudado || 0),
    mayorStock: stock?.mayorStock || null,
    menorStock: stock?.menorStock || null,
    masVendidos,
    topClientes,
    pedidosPorEstado: resumen?.pedidosPorEstado || {},
    usuarios: Array.isArray(usuarios) ? usuarios : [],
  }
}

function topClientesDesdePedidos(pedidos) {
  const porCliente = {}
  pedidos.forEach((p) => {
    const clave = p.usuarioId ?? p.cliente?.correo
    if (clave == null) return
    if (!porCliente[clave]) {
      porCliente[clave] = {
        usuarioId: clave,
        nombre: p.cliente ? `${p.cliente.nombre} ${p.cliente.apellidos || ''}`.trim() : String(clave),
        correo: p.cliente?.correo || '',
        cantidadPedidos: 0,
        total: 0,
      }
    }
    porCliente[clave].cantidadPedidos += 1
    porCliente[clave].total += Number(p.total || 0)
  })
  return Object.values(porCliente).sort((a, b) => b.total - a.total).slice(0, 5)
}

async function cargarDesdeListas() {
  const [pedidos, paginaProductos, usuarios] = await Promise.all([
    pedidosApi.listar(),
    productosApi.listar({ page: 0, size: 1000 }),
    usuariosApi.listarUsuarios(),
  ])
  const listaPedidos = Array.isArray(pedidos) ? pedidos : []
  const productos = paginaProductos?.content || []
  const validos = listaPedidos.filter((p) => p.estado !== 'RECHAZADA')
  const conteo = {}
  validos.forEach((p) => (p.items || []).forEach((it) => {
    if (!conteo[it.productoId]) conteo[it.productoId] = { productoId: it.productoId, nombre: it.nombre, cantidad: 0, total: 0 }
    conteo[it.productoId].cantidad += it.cantidad
    conteo[it.productoId].total += Number(it.subtotal || 0)
  }))
  const pedidosPorEstado = {}
  listaPedidos.forEach((p) => {
    pedidosPorEstado[p.estado] = (pedidosPorEstado[p.estado] || 0) + 1
  })
  return {
    totalRecaudado: validos.reduce((suma, p) => suma + Number(p.total || 0), 0),
    mayorStock: productos.length ? productos.reduce((a, b) => (b.stock > a.stock ? b : a)) : null,
    menorStock: productos.length ? productos.reduce((a, b) => (b.stock < a.stock ? b : a)) : null,
    masVendidos: Object.values(conteo).sort((a, b) => b.cantidad - a.cantidad).slice(0, 5),
    topClientes: topClientesDesdePedidos(validos),
    pedidosPorEstado,
    usuarios: Array.isArray(usuarios) ? usuarios : [],
  }
}

const TIPOS_USUARIO = ['Administrador', 'Vendedor', 'Cliente']
const ESTADOS = ['PENDIENTE', 'APROBADA', 'DESPACHADA', 'ENTREGADA', 'PAGADA', 'RECHAZADA']
const ETIQUETA_ESTADO = {
  PENDIENTE: 'Pendiente', APROBADA: 'Aprobada', DESPACHADA: 'Despachada',
  ENTREGADA: 'Entregada', PAGADA: 'Pagada', RECHAZADA: 'Rechazada',
}

export default function AdminReportes() {
  const [datos, setDatos] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)
  const [recargar, setRecargar] = useState(0)

  useEffect(() => {
    let vigente = true
    const cargar = USAR_MOCK ? cargarDesdeListas : cargarDesdeReportes
    cargar()
      .then((resultado) => {
        if (!vigente) return
        setDatos(resultado)
        setError(null)
        setCargando(false)
      })
      .catch((err) => {
        if (!vigente) return
        setError(err.message || 'No se pudieron cargar los reportes.')
        setCargando(false)
      })
    return () => {
      vigente = false
    }
  }, [recargar])

  function reintentar() {
    setCargando(true)
    setError(null)
    setRecargar((n) => n + 1)
  }

  if (cargando) {
    return (
      <main className="admin-contenido">
        <h1>Reportes</h1>
        <Loader mensaje="Cargando reportes..." />
      </main>
    )
  }

  if (error) {
    return (
      <main className="admin-contenido">
        <h1>Reportes</h1>
        <MensajeError mensaje={error} onReintentar={reintentar} />
      </main>
    )
  }

  return (
    <main className="admin-contenido">
      <h1>Reportes</h1>

      <section className="tarjetas-resumen">
        <article className="tarjeta-resumen">
          <h2>Total recaudado</h2>
          <p>{formatearPrecioCLP(datos.totalRecaudado)}</p>
        </article>
        <article className="tarjeta-resumen">
          <h2>Mayor stock</h2>
          <p>{datos.mayorStock ? `${datos.mayorStock.nombre} (${datos.mayorStock.stock})` : '-'}</p>
        </article>
        <article className="tarjeta-resumen">
          <h2>Menor stock</h2>
          <p>{datos.menorStock ? `${datos.menorStock.nombre} (${datos.menorStock.stock})` : '-'}</p>
        </article>
      </section>

      <section className="seccion-tabla">
        <h2>Productos más vendidos</h2>
        <table className="tabla-admin">
          <thead>
            <tr><th>Producto</th><th>Unidades</th><th>Total</th></tr>
          </thead>
          <tbody>
            {datos.masVendidos.length === 0 ? (
              <tr><td colSpan="3">Sin ventas registradas.</td></tr>
            ) : (
              datos.masVendidos.map((item) => (
                <tr key={item.productoId}>
                  <td>{item.nombre}</td>
                  <td>{item.cantidad}</td>
                  <td>{formatearPrecioCLP(item.total)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>

      <section className="seccion-tabla">
        <h2>Mejores clientes</h2>
        <table className="tabla-admin">
          <thead>
            <tr><th>Cliente</th><th>Correo</th><th>Pedidos</th><th>Total comprado</th></tr>
          </thead>
          <tbody>
            {datos.topClientes.length === 0 ? (
              <tr><td colSpan="4">Sin compras registradas.</td></tr>
            ) : (
              datos.topClientes.map((cliente) => (
                <tr key={cliente.usuarioId}>
                  <td>{cliente.nombre}</td>
                  <td>{cliente.correo}</td>
                  <td>{cliente.cantidadPedidos}</td>
                  <td>{formatearPrecioCLP(cliente.total)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>

      <section className="seccion-tabla">
        <h2>Usuarios por rol</h2>
        <table className="tabla-admin">
          <thead>
            <tr><th>Rol</th><th>Cantidad</th></tr>
          </thead>
          <tbody>
            {TIPOS_USUARIO.map((tipo) => (
              <tr key={tipo}>
                <td>{tipo}</td>
                <td>{datos.usuarios.filter((u) => u.tipoUsuario === tipo).length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="seccion-tabla">
        <h2>Pedidos por estado</h2>
        <table className="tabla-admin">
          <thead>
            <tr><th>Estado</th><th>Cantidad</th></tr>
          </thead>
          <tbody>
            {ESTADOS.map((estado) => (
              <tr key={estado}>
                <td>
                  <span className={`badge badge-${estado.toLowerCase()}`}>{ETIQUETA_ESTADO[estado]}</span>
                </td>
                <td>{datos.pedidosPorEstado[estado] || 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  )
}