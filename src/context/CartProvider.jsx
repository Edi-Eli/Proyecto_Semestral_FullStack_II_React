import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import CartContext from './cartContext.js'
import Toast from '../components/common/Toast.jsx'
import * as carritoApi from '../api/carrito.js'
import { leerSesion } from '../api/client.js'
import { precioFinal, esGratis } from '../utils/productoHelpers.js'

const MAX_PRODUCTOS_GRATIS = 2
const DURACION_TOAST_MS = 3000
const CLAVE_CARRITO = 'ferreteria_carrito'

function haySesion() {
  return Boolean(leerSesion().token)
}

function itemDesdeServidor(item) {
  return {
    productoId: Number(item.productoId),
    nombre: item.nombre,
    precio: Number(item.precio ?? 0),
    imagen: item.imagen,
    stock: Number(item.stock ?? 0),
    cantidad: Number(item.cantidad ?? 0),
  }
}

function leerCarritoGuardado() {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE_CARRITO) || '[]')
    return Array.isArray(guardado) ? guardado : []
  } catch {
    return []
  }
}

export default function CartProvider({ children }) {
  const [carrito, setCarrito] = useState(leerCarritoGuardado)
  const [toast, setToast] = useState(null)
  const temporizador = useRef(null)
  const carritoActual = useRef(carrito)

  useEffect(() => () => clearTimeout(temporizador.current), [])

  useEffect(() => {
    carritoActual.current = carrito
  }, [carrito])

  useEffect(() => {
    try {
      if (carrito.length) localStorage.setItem(CLAVE_CARRITO, JSON.stringify(carrito))
      else localStorage.removeItem(CLAVE_CARRITO)
    } catch {
      return
    }
  }, [carrito])

  const mostrarToast = useCallback((mensaje, tipo = 'exito') => {
    setToast({ mensaje, tipo })
    clearTimeout(temporizador.current)
    temporizador.current = setTimeout(() => setToast(null), DURACION_TOAST_MS)
  }, [])

  const cerrarToast = useCallback(() => {
    clearTimeout(temporizador.current)
    setToast(null)
  }, [])

  const aplicarCarritoServidor = useCallback((datos) => {
    setCarrito(carritoApi.extraerItems(datos).map(itemDesdeServidor))
  }, [])

  const enviarAlServidor = useCallback(
    (peticion) => {
      if (!haySesion()) return
      peticion().catch((error) => {
        mostrarToast(error.message || 'No se pudo actualizar el carrito.', 'error')
        carritoApi
          .obtener()
          .then(aplicarCarritoServidor)
          .catch(() => {})
      })
    },
    [aplicarCarritoServidor, mostrarToast],
  )

  const sincronizarConServidor = useCallback(async () => {
    if (!haySesion()) return
    try {
      const remotos = carritoApi.extraerItems(await carritoApi.obtener())
      let rechazados = 0
      for (const local of carritoActual.current) {
        const remoto = remotos.find((i) => Number(i.productoId) === local.productoId)
        const faltante = local.cantidad - (remoto ? Number(remoto.cantidad) : 0)
        if (faltante <= 0) continue
        try {
          await carritoApi.agregar(local.productoId, faltante)
        } catch {
          rechazados += 1
        }
      }
      aplicarCarritoServidor(await carritoApi.obtener())
      if (rechazados > 0) {
        mostrarToast('Algunos productos no se agregaron por falta de stock.', 'error')
      }
    } catch {
      return
    }
  }, [aplicarCarritoServidor, mostrarToast])

  const agregarAlCarrito = useCallback(
    (producto, cantidad = 1) => {
      const cantidadFinal = Math.max(1, Number(cantidad) || 1)
      const stock = Number(producto.stock ?? 0)

      if (stock <= 0) {
        mostrarToast('Producto sin stock disponible.', 'error')
        return false
      }

      const existente = carrito.find((i) => i.productoId === producto.id)
      const cantidadNueva = (existente ? existente.cantidad : 0) + cantidadFinal

      if (esGratis(producto) && cantidadNueva > MAX_PRODUCTOS_GRATIS) {
        mostrarToast(`Máximo ${MAX_PRODUCTOS_GRATIS} unidades de productos gratis.`, 'error')
        return false
      }
      if (cantidadNueva > stock) {
        mostrarToast(`Solo hay ${stock} unidades disponibles.`, 'error')
        return false
      }

      const item = {
        productoId: producto.id,
        nombre: producto.nombre,
        precio: precioFinal(producto),
        imagen: producto.imagen,
        stock,
        cantidad: cantidadNueva,
      }

      setCarrito(
        existente
          ? carrito.map((i) => (i.productoId === producto.id ? item : i))
          : [...carrito, item],
      )
      enviarAlServidor(() => carritoApi.agregar(producto.id, cantidadFinal))
      mostrarToast('Producto agregado al carrito ✓')
      return true
    },
    [carrito, mostrarToast, enviarAlServidor],
  )

  const cambiarCantidad = useCallback(
    (id, nuevaCantidad) => {
      const numero = Number(nuevaCantidad)
      const item = carrito.find((i) => i.productoId === Number(id))
      if (!item) return

      if (numero <= 0) {
        setCarrito(carrito.filter((i) => i.productoId !== Number(id)))
        enviarAlServidor(() => carritoApi.eliminar(Number(id)))
        return
      }
      if (item.precio === 0 && numero > MAX_PRODUCTOS_GRATIS) {
        mostrarToast(`Máximo ${MAX_PRODUCTOS_GRATIS} unidades de productos gratis.`, 'error')
        return
      }
      if (item.stock > 0 && numero > item.stock) {
        mostrarToast(`Solo hay ${item.stock} unidades disponibles.`, 'error')
        return
      }
      setCarrito(carrito.map((i) => (i.productoId === Number(id) ? { ...i, cantidad: numero } : i)))
      enviarAlServidor(() => carritoApi.actualizarCantidad(Number(id), numero))
    },
    [carrito, mostrarToast, enviarAlServidor],
  )

  const eliminarDelCarrito = useCallback(
    (id) => {
      setCarrito((prev) => prev.filter((i) => i.productoId !== Number(id)))
      enviarAlServidor(() => carritoApi.eliminar(Number(id)))
    },
    [enviarAlServidor],
  )

  const limpiarCarrito = useCallback(() => {
    setCarrito([])
    enviarAlServidor(() => carritoApi.vaciar())
  }, [enviarAlServidor])

  const totalCarrito = useMemo(
    () => carrito.reduce((suma, item) => suma + item.precio * item.cantidad, 0),
    [carrito],
  )

  const cantidadTotalItems = useMemo(
    () => carrito.reduce((suma, item) => suma + item.cantidad, 0),
    [carrito],
  )

  return (
    <CartContext.Provider
      value={{
        carrito,
        agregarAlCarrito,
        cambiarCantidad,
        eliminarDelCarrito,
        limpiarCarrito,
        sincronizarConServidor,
        totalCarrito,
        cantidadTotalItems,
      }}
    >
      {children}
      <Toast mensaje={toast?.mensaje} tipo={toast?.tipo} onCerrar={cerrarToast} />
    </CartContext.Provider>
  )
}