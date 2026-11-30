import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import MetricCard from '../components/admin/MetricCard'
import AdminCriticos from '../admin/AdminCriticos'
import AdminProductos from '../admin/AdminProductos'
import AdminSubcategorias from '../admin/AdminSubcategorias'
import AuthContext from '../context/authContext.js'
import * as productosApi from '../api/productos.js'

vi.mock('../api/productos.js', () => ({
  listar: vi.fn(),
  listarCriticos: vi.fn(),
  listarCategorias: vi.fn(),
  listarSubcategorias: vi.fn(),
  crearSubcategoria: vi.fn(),
  actualizarSubcategoria: vi.fn(),
  eliminarSubcategoria: vi.fn(),
  crearProducto: vi.fn(),
  actualizarProducto: vi.fn(),
  eliminarProducto: vi.fn(),
  actualizarStock: vi.fn(),
}))

function producto(numero, stock, stockCritico) {
  return {
    id: numero,
    codigo: `PROD${numero}`,
    nombre: `Producto ${numero}`,
    descripcion: '',
    precio: 1000,
    enOferta: false,
    precioOferta: 0,
    stock,
    stockCritico,
    categoriaId: 1,
    imagen: '',
  }
}

describe('admin', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    productosApi.listarCategorias.mockResolvedValue([{ id: 1, nombre: 'Mat. Construcción' }])
    productosApi.listarSubcategorias.mockResolvedValue([
      { id: 10, categoriaId: 1, nombre: 'Cementos' },
    ])
  })

  function renderAdminProductos() {
    return render(
      <AuthContext.Provider value={{ tieneRol: () => true }}>
        <MemoryRouter>
          <AdminProductos />
        </MemoryRouter>
      </AuthContext.Provider>,
    )
  }

  it('MetricCard muestra las props titulo y valor', () => {
    render(<MetricCard titulo="Compras" valor={1234} />)
    expect(screen.getByText('Compras')).toBeInTheDocument()
    expect(screen.getByText('1234')).toBeInTheDocument()
  })

  it('AdminCriticos solo muestra productos con stock <= stockCritico', async () => {
    productosApi.listarCriticos.mockResolvedValue([producto(2, 2, 5)])

    render(
      <MemoryRouter>
        <AdminCriticos />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Producto 2')).toBeInTheDocument()
    expect(screen.queryByText('Producto 1')).not.toBeInTheDocument()
  })

  it('AdminCriticos permite al administrador reponer stock con la API', async () => {
    productosApi.listarCriticos.mockResolvedValue([producto(2, 2, 5)])
    productosApi.actualizarStock.mockResolvedValue({})

    render(
      <AuthContext.Provider value={{ tieneRol: (rol) => rol === 'Administrador' }}>
        <MemoryRouter>
          <AdminCriticos />
        </MemoryRouter>
      </AuthContext.Provider>,
    )

    fireEvent.change(await screen.findByLabelText('Cantidad a reponer de Producto 2'), {
      target: { value: '10' },
    })
    fireEvent.click(screen.getByText('Reponer'))

    await waitFor(() =>
      expect(productosApi.actualizarStock).toHaveBeenCalledWith(2, { accion: 'AGREGAR', cantidad: 10 }),
    )
  })

  it('AdminCriticos no muestra reponer stock al vendedor', async () => {
    productosApi.listarCriticos.mockResolvedValue([producto(2, 2, 5)])

    render(
      <AuthContext.Provider value={{ tieneRol: (rol) => rol === 'Vendedor' }}>
        <MemoryRouter>
          <AdminCriticos />
        </MemoryRouter>
      </AuthContext.Provider>,
    )

    expect(await screen.findByText('Producto 2')).toBeInTheDocument()
    expect(screen.queryByText('Reponer')).not.toBeInTheDocument()
  })

  it('AdminSubcategorias lista y crea subcategorías con la API', async () => {
    productosApi.listarSubcategorias.mockResolvedValue([
      { id: 10, categoriaId: 1, categoriaNombre: 'Mat. Construcción', nombre: 'Cementos' },
    ])
    productosApi.crearSubcategoria.mockResolvedValue({})

    render(<AdminSubcategorias />)

    expect(await screen.findByText('Cementos')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Categoría'), { target: { value: '1' } })
    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Áridos' } })
    fireEvent.click(screen.getByText('Guardar subcategoría'))

    await waitFor(() =>
      expect(productosApi.crearSubcategoria).toHaveBeenCalledWith({ categoriaId: 1, nombre: 'Áridos' }),
    )
  })

  it('AdminSubcategorias no permite repetir el nombre en la misma categoría', async () => {
    productosApi.listarSubcategorias.mockResolvedValue([
      { id: 10, categoriaId: 1, categoriaNombre: 'Mat. Construcción', nombre: 'Cementos' },
    ])

    render(<AdminSubcategorias />)

    await screen.findByText('Cementos')
    fireEvent.change(screen.getByLabelText('Categoría'), { target: { value: '1' } })
    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'cementos' } })
    fireEvent.click(screen.getByText('Guardar subcategoría'))

    expect(
      await screen.findByText('Ya existe una subcategoría con ese nombre en la categoría.'),
    ).toBeInTheDocument()
    expect(productosApi.crearSubcategoria).not.toHaveBeenCalled()
  })

  it('AdminProductos envía subcategoriaId y precioCompra como exige el backend', async () => {
    productosApi.listar.mockResolvedValue({ content: [], totalElements: 0, totalPages: 1 })
    productosApi.crearProducto.mockResolvedValue({})

    renderAdminProductos()

    fireEvent.change(await screen.findByLabelText('Código producto'), { target: { value: 'FER100' } })
    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Producto Test' } })
    fireEvent.change(screen.getByLabelText('Precio de compra'), { target: { value: '9000' } })
    fireEvent.change(screen.getByLabelText('Precio'), { target: { value: '15000' } })
    fireEvent.change(screen.getByLabelText('Stock'), { target: { value: '10' } })
    fireEvent.change(screen.getByLabelText('Categoría'), { target: { value: '1' } })
    await screen.findByRole('option', { name: 'Cementos' })
    fireEvent.change(screen.getByLabelText('Subcategoría'), { target: { value: '10' } })
    fireEvent.click(screen.getByText('Guardar producto'))

    expect(productosApi.listarSubcategorias).toHaveBeenCalledWith('1')
    expect(productosApi.crearProducto).toHaveBeenCalledTimes(1)
    expect(productosApi.crearProducto).toHaveBeenCalledWith(
      expect.objectContaining({
        codigo: 'FER100',
        nombre: 'Producto Test',
        subcategoriaId: 10,
        precioCompra: 9000,
        precio: 15000,
      }),
    )
  })

  it('AdminProductos no envía el producto si falta la subcategoría', async () => {
    productosApi.listar.mockResolvedValue({ content: [], totalElements: 0, totalPages: 1 })

    renderAdminProductos()

    fireEvent.change(await screen.findByLabelText('Código producto'), { target: { value: 'FER100' } })
    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Producto Test' } })
    fireEvent.change(screen.getByLabelText('Precio de compra'), { target: { value: '9000' } })
    fireEvent.change(screen.getByLabelText('Precio'), { target: { value: '15000' } })
    fireEvent.change(screen.getByLabelText('Stock'), { target: { value: '10' } })
    fireEvent.change(screen.getByLabelText('Categoría'), { target: { value: '1' } })
    fireEvent.click(screen.getByText('Guardar producto'))

    expect(await screen.findByText('Debe seleccionar una subcategoría.')).toBeInTheDocument()
    expect(productosApi.crearProducto).not.toHaveBeenCalled()
  })

  it('AdminProductos al editar conserva oferta, marca y unidad', async () => {
    productosApi.listar.mockResolvedValue({
      content: [
        {
          ...producto(7, 20, 5),
          precioCompra: 700,
          enOferta: true,
          precioOferta: 800,
          marca: 'Bosch',
          unidad: 'Unidad',
          subcategoriaId: 10,
        },
      ],
      totalElements: 1,
      totalPages: 1,
    })
    productosApi.actualizarProducto.mockResolvedValue({})

    renderAdminProductos()

    fireEvent.click(await screen.findByText('Editar'))
    await screen.findByRole('option', { name: 'Cementos' })
    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Producto editado' } })
    fireEvent.click(screen.getByText('Guardar producto'))

    expect(productosApi.actualizarProducto).toHaveBeenCalledWith(
      7,
      expect.objectContaining({
        nombre: 'Producto editado',
        subcategoriaId: 10,
        precioCompra: 700,
        enOferta: true,
        precioOferta: 800,
        marca: 'Bosch',
        unidad: 'Unidad',
      }),
    )
  })
})