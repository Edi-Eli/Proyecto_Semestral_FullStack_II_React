import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import AdminOrdenes from '../admin/AdminOrdenes'
import AuthContext from '../context/authContext.js'
import * as pedidosApi from '../api/pedidos.js'

vi.mock('../api/pedidos.js', () => ({
  listar: vi.fn(),
  cambiarEstado: vi.fn(),
}))

function pedido(id, estado) {
  return {
    id,
    codigo: `ORDER${id}`,
    nro: `${id}`,
    fecha: '2026-11-29T10:00:00',
    estado,
    tipoEntrega: 'DESPACHO',
    metodoPago: 'CONTADO',
    total: 2000,
    usuarioId: 3,
    cliente: { nombre: 'Maria', apellidos: 'Torres', correo: 'maria.torres@gmail.com' },
    items: [{ productoId: 1, nombre: 'Martillo', precio: 1000, cantidad: 2, subtotal: 2000 }],
  }
}

function renderOrdenes() {
  return render(
    <AuthContext.Provider value={{ tieneRol: () => true }}>
      <MemoryRouter>
        <AdminOrdenes />
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

describe('AdminOrdenes', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('muestra cliente y unidades de los pedidos que entrega el listado', async () => {
    pedidosApi.listar.mockResolvedValue([pedido(1, 'APROBADA')])

    renderOrdenes()

    expect(await screen.findByText(/Maria Torres/)).toBeInTheDocument()
  })

  it('ofrece solo el estado actual y las transiciones permitidas', async () => {
    pedidosApi.listar.mockResolvedValue([pedido(1, 'APROBADA'), pedido(2, 'PAGADA')])

    renderOrdenes()

    const selectorAprobada = await screen.findByLabelText('Cambiar estado de ORDER1')
    const opciones = within(selectorAprobada).getAllByRole('option').map((opcion) => opcion.value)
    expect(opciones).toEqual(['APROBADA', 'DESPACHADA', 'RECHAZADA'])
    expect(screen.getByLabelText('Cambiar estado de ORDER2')).toBeDisabled()
  })
})
