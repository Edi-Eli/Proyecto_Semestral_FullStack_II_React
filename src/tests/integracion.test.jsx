import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import AdminReportes from '../admin/AdminReportes'
import BoletaModal from '../components/admin/BoletaModal'
import * as reportesApi from '../api/reportes.js'
import * as pedidosApi from '../api/pedidos.js'
import * as usuariosApi from '../api/usuarios.js'
import api, { leerSesion, limpiarSesion } from '../api/client.js'
import { logout } from '../api/auth.js'

vi.mock('../api/reportes.js', () => ({
  resumen: vi.fn(),
  masVendidos: vi.fn(),
  topClientes: vi.fn(),
  stock: vi.fn(),
}))

vi.mock('../api/pedidos.js', () => ({
  listar: vi.fn(),
  boleta: vi.fn(),
}))

vi.mock('../api/productos.js', () => ({
  listar: vi.fn(),
}))

vi.mock('../api/usuarios.js', () => ({
  listarUsuarios: vi.fn(),
}))

vi.mock('../api/client.js', () => ({
  default: { post: vi.fn(() => Promise.resolve(null)) },
  leerSesion: vi.fn(),
  limpiarSesion: vi.fn(),
  guardarSesion: vi.fn(),
}))

const PEDIDO_RESUMEN = {
  id: 7,
  codigo: 'ORDER7',
  nro: '000007',
  fecha: '2026-11-20T10:00:00',
  estado: 'PENDIENTE',
  tipoEntrega: 'DESPACHO',
  metodoPago: 'CONTADO',
  total: 10000,
  cliente: { nombre: 'Maria', apellidos: 'Torres', correo: 'maria.torres@gmail.com' },
  items: [{ productoId: 1, nombre: 'Cemento', precio: 5000, cantidad: 2, subtotal: 10000 }],
}

describe('endpoints conectados', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('AdminReportes muestra los mejores clientes desde /reportes/top-clientes', async () => {
    reportesApi.resumen.mockResolvedValue({ recaudado: 50000, pedidosPorEstado: {} })
    reportesApi.masVendidos.mockResolvedValue([])
    reportesApi.topClientes.mockResolvedValue([
      { usuarioId: 3, nombre: 'Maria Torres', correo: 'maria.torres@gmail.com', cantidadPedidos: 4, total: 50000 },
    ])
    reportesApi.stock.mockResolvedValue({ mayorStock: null, menorStock: null })
    usuariosApi.listarUsuarios.mockResolvedValue([])

    render(<AdminReportes />)

    expect(await screen.findByText('Mejores clientes')).toBeInTheDocument()
    expect(screen.getByText('Maria Torres')).toBeInTheDocument()
    expect(reportesApi.topClientes).toHaveBeenCalledWith(5)
  })

  it('BoletaModal pide la boleta completa y muestra la dirección de despacho', async () => {
    pedidosApi.boleta.mockResolvedValue({
      ...PEDIDO_RESUMEN,
      direccion: { calle: 'Av. Siempre Viva 123', comuna: 'La Serena', region: 'Coquimbo' },
    })

    render(<BoletaModal orden={PEDIDO_RESUMEN} onCerrar={() => {}} />)

    expect(await screen.findByText(/Av\. Siempre Viva 123/)).toBeInTheDocument()
    expect(pedidosApi.boleta).toHaveBeenCalledWith(7)
  })

  it('cerrar sesión avisa al backend y limpia la sesión local', () => {
    leerSesion.mockReturnValue({ token: 'token-de-prueba', usuario: null })

    logout()

    expect(api.post).toHaveBeenCalledWith('/api/v1/auth/logout', undefined, { ignorar401: true })
    expect(limpiarSesion).toHaveBeenCalled()
  })

  it('cerrar sesión sin token no llama al backend', () => {
    leerSesion.mockReturnValue({ token: '', usuario: null })

    logout()

    expect(api.post).not.toHaveBeenCalled()
    expect(limpiarSesion).toHaveBeenCalled()
  })
})
