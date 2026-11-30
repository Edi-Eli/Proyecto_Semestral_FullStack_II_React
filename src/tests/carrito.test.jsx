import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import CartProvider from '../context/CartProvider.jsx'
import Carrito from '../pages/shop/Carrito.jsx'
import { useCart } from '../context/cartContext.js'
import * as productosApi from '../api/productos.js'
import * as carritoApi from '../api/carrito.js'

vi.mock('../api/productos.js', () => ({
  detalle: vi.fn(),
  listar: vi.fn(),
  listarCategorias: vi.fn(),
}))

vi.mock('../api/carrito.js', () => ({
  obtener: vi.fn(),
  agregar: vi.fn(),
  actualizarCantidad: vi.fn(),
  eliminar: vi.fn(),
  vaciar: vi.fn(),
  extraerItems: (datos) => datos?.items ?? [],
}))

function producto(overrides = {}) {
  return {
    id: 1,
    nombre: 'Cemento Polpaico',
    precio: 5000,
    enOferta: false,
    precioOferta: 0,
    stock: 5,
    imagen: '/x.png',
    ...overrides,
  }
}

function Escenario({ producto: p, cantidad = 1 }) {
  const { agregarAlCarrito, cantidadTotalItems, sincronizarConServidor } = useCart()
  return (
    <>
      <button type="button" onClick={() => agregarAlCarrito(p, cantidad)}>Agregar</button>
      <button type="button" onClick={() => sincronizarConServidor()}>Sincronizar</button>
      <div data-testid="cantidad">{cantidadTotalItems}</div>
    </>
  )
}

function iniciarSesion() {
  localStorage.setItem('ferreteria_token', 'token-de-prueba')
}

describe('carrito', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    productosApi.detalle.mockResolvedValue(producto())
    carritoApi.obtener.mockResolvedValue({ items: [] })
    carritoApi.agregar.mockResolvedValue({ items: [] })
    carritoApi.actualizarCantidad.mockResolvedValue({ items: [] })
    carritoApi.eliminar.mockResolvedValue({ items: [] })
    carritoApi.vaciar.mockResolvedValue({ items: [] })
  })

  it('conserva el carrito al recargar la página', async () => {
    const { unmount } = render(
      <MemoryRouter>
        <CartProvider>
          <Escenario producto={producto()} />
        </CartProvider>
      </MemoryRouter>,
    )
    fireEvent.click(screen.getByText('Agregar'))
    await waitFor(() => expect(screen.getByTestId('cantidad')).toHaveTextContent('1'))
    unmount()

    render(
      <MemoryRouter>
        <CartProvider>
          <Escenario producto={producto()} />
        </CartProvider>
      </MemoryRouter>,
    )

    expect(screen.getByTestId('cantidad')).toHaveTextContent('1')
  })

  it('no permite superar el stock disponible', async () => {
    render(
      <MemoryRouter>
        <CartProvider>
          <Escenario producto={producto({ stock: 2 })} />
        </CartProvider>
      </MemoryRouter>,
    )

    const boton = screen.getByText('Agregar')
    fireEvent.click(boton)
    fireEvent.click(boton)
    fireEvent.click(boton)

    await waitFor(() => expect(screen.getByTestId('cantidad')).toHaveTextContent('2'))
  })

  it('limita a 2 unidades los productos gratis', async () => {
    render(
      <MemoryRouter>
        <CartProvider>
          <Escenario producto={producto({ id: 5, nombre: 'Arena fina', precio: 0, stock: 20 })} />
        </CartProvider>
      </MemoryRouter>,
    )

    const boton = screen.getByText('Agregar')
    fireEvent.click(boton)
    fireEvent.click(boton)
    fireEvent.click(boton)

    await waitFor(() => expect(screen.getByTestId('cantidad')).toHaveTextContent('2'))
  })

  it('muestra el toast al agregar un producto', async () => {
    render(
      <MemoryRouter>
        <CartProvider>
          <Escenario producto={producto()} />
        </CartProvider>
      </MemoryRouter>,
    )

    fireEvent.click(screen.getByText('Agregar'))
    expect(await screen.findByText('Producto agregado al carrito ✓')).toBeInTheDocument()
  })

  it('Carrito muestra el total y lo actualiza al aumentar la cantidad', async () => {
    render(
      <MemoryRouter>
        <CartProvider>
          <Escenario producto={producto()} />
          <Carrito />
        </CartProvider>
      </MemoryRouter>,
    )

    fireEvent.click(screen.getByText('Agregar'))
    expect(await screen.findByTestId('total-carrito')).toHaveTextContent('$5.000')

    fireEvent.click(screen.getByRole('button', { name: /Aumentar Cemento Polpaico/ }))
    expect(screen.getByTestId('total-carrito')).toHaveTextContent('$10.000')
  })

  it('sin sesión no llama a la API del carrito', async () => {
    render(
      <MemoryRouter>
        <CartProvider>
          <Escenario producto={producto()} />
        </CartProvider>
      </MemoryRouter>,
    )

    fireEvent.click(screen.getByText('Agregar'))
    await waitFor(() => expect(screen.getByTestId('cantidad')).toHaveTextContent('1'))
    expect(carritoApi.agregar).not.toHaveBeenCalled()
  })

  it('con sesión envía al backend agregar, cambiar cantidad, eliminar y limpiar', async () => {
    iniciarSesion()
    render(
      <MemoryRouter>
        <CartProvider>
          <Escenario producto={producto()} />
          <Carrito />
        </CartProvider>
      </MemoryRouter>,
    )

    fireEvent.click(screen.getByText('Agregar'))
    expect(carritoApi.agregar).toHaveBeenCalledWith(1, 1)

    fireEvent.click(await screen.findByRole('button', { name: /Aumentar Cemento Polpaico/ }))
    expect(carritoApi.actualizarCantidad).toHaveBeenCalledWith(1, 2)

    fireEvent.click(screen.getByText('Eliminar'))
    expect(carritoApi.eliminar).toHaveBeenCalledWith(1)

    fireEvent.click(screen.getByText('Agregar'))
    fireEvent.click(await screen.findByText('Limpiar'))
    expect(carritoApi.vaciar).toHaveBeenCalledTimes(1)
  })

  it('al sincronizar fusiona el carrito local con el del servidor', async () => {
    localStorage.setItem(
      'ferreteria_carrito',
      JSON.stringify([
        { productoId: 1, nombre: 'Cemento Polpaico', precio: 5000, imagen: '/x.png', stock: 5, cantidad: 2 },
      ]),
    )
    iniciarSesion()
    carritoApi.obtener
      .mockResolvedValueOnce({
        items: [{ productoId: 1, nombre: 'Cemento Polpaico', precio: 5000, cantidad: 1, stock: 5 }],
      })
      .mockResolvedValueOnce({
        items: [
          { productoId: 1, nombre: 'Cemento Polpaico', precio: 5000, cantidad: 2, stock: 5 },
          { productoId: 2, nombre: 'Martillo', precio: 8000, cantidad: 3, stock: 10 },
        ],
      })

    render(
      <MemoryRouter>
        <CartProvider>
          <Escenario producto={producto()} />
        </CartProvider>
      </MemoryRouter>,
    )

    fireEvent.click(screen.getByText('Sincronizar'))

    await waitFor(() => expect(screen.getByTestId('cantidad')).toHaveTextContent('5'))
    expect(carritoApi.agregar).toHaveBeenCalledTimes(1)
    expect(carritoApi.agregar).toHaveBeenCalledWith(1, 1)
  })

  it('si el backend rechaza el cambio, muestra el error y recarga el carrito del servidor', async () => {
    iniciarSesion()
    carritoApi.agregar.mockRejectedValue(new Error("Solo hay 0 unidades disponibles de 'Cemento Polpaico'."))
    carritoApi.obtener.mockResolvedValue({ items: [] })

    render(
      <MemoryRouter>
        <CartProvider>
          <Escenario producto={producto()} />
        </CartProvider>
      </MemoryRouter>,
    )

    fireEvent.click(screen.getByText('Agregar'))

    expect(
      await screen.findByText("Solo hay 0 unidades disponibles de 'Cemento Polpaico'."),
    ).toBeInTheDocument()
    await waitFor(() => expect(screen.getByTestId('cantidad')).toHaveTextContent('0'))
  })
})