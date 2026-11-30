import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import AdminCuentas from '../admin/AdminCuentas'
import * as cuentasApi from '../api/cuentasCorrientes.js'
import * as usuariosApi from '../api/usuarios.js'

vi.mock('../api/cuentasCorrientes.js', () => ({
  resumenCobros: vi.fn(),
  cuenta: vi.fn(),
  movimientos: vi.fn(),
  abrir: vi.fn(),
  abonar: vi.fn(),
  ajustarLimite: vi.fn(),
}))

vi.mock('../api/usuarios.js', () => ({
  listarUsuarios: vi.fn(),
}))

const CLIENTES = [
  { id: 3, run: '204567891', nombre: 'Maria', apellidos: 'Torres', correo: 'maria.torres@gmail.com', tipoUsuario: 'Cliente' },
  { id: 4, run: '167895433', nombre: 'Pedro', apellidos: 'Rojas', correo: 'pedro@gmail.com', tipoUsuario: 'Cliente' },
  { id: 1, run: '195436789', nombre: 'Sebastian', apellidos: 'Perez', correo: 'sebas@duoc.cl', tipoUsuario: 'Administrador' },
]

const CUENTA_MARIA = {
  id: 1,
  clienteId: 3,
  clienteNombre: 'Maria Torres',
  limiteCredito: 500000,
  saldoActual: 120000,
  disponible: 380000,
  activa: true,
}

describe('AdminCuentas', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    usuariosApi.listarUsuarios.mockResolvedValue(CLIENTES)
    cuentasApi.resumenCobros.mockResolvedValue([CUENTA_MARIA])
    cuentasApi.movimientos.mockResolvedValue([
      { id: 9, tipo: 'CARGO', descripcion: 'Compra con cuenta corriente', monto: 120000, saldoPosterior: 120000, fecha: '2026-11-20T10:00:00' },
    ])
  })

  it('muestra las cuentas con saldo por cobrar y solo clientes en el selector', async () => {
    render(<AdminCuentas />)

    expect(await screen.findByText('Maria Torres')).toBeInTheDocument()
    expect(screen.getByRole('option', { name: /Pedro Rojas/ })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: /Sebastian/ })).not.toBeInTheDocument()
  })

  it('al gestionar una cuenta muestra sus movimientos y registra un abono', async () => {
    cuentasApi.cuenta.mockResolvedValue(CUENTA_MARIA)
    cuentasApi.abonar.mockResolvedValue({})

    render(<AdminCuentas />)

    fireEvent.click(await screen.findByText('Gestionar'))
    expect(await screen.findByText('Compra con cuenta corriente')).toBeInTheDocument()
    expect(cuentasApi.cuenta).toHaveBeenCalledWith('3')

    fireEvent.change(screen.getByLabelText('Monto del abono'), { target: { value: '20000' } })
    fireEvent.click(screen.getByText('Registrar abono'))

    await waitFor(() => expect(cuentasApi.abonar).toHaveBeenCalledWith('3', 20000))
    expect(await screen.findByText('Abono registrado.')).toBeInTheDocument()
  })

  it('si el cliente no tiene cuenta permite abrirla con un límite', async () => {
    const noEncontrada = new Error('El cliente no tiene cuenta corriente.')
    noEncontrada.status = 404
    cuentasApi.cuenta.mockRejectedValue(noEncontrada)
    cuentasApi.abrir.mockResolvedValue({})

    render(<AdminCuentas />)

    fireEvent.change(await screen.findByLabelText('Cliente'), { target: { value: '4' } })
    expect(await screen.findByText('Este cliente no tiene cuenta corriente.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Límite de crédito'), { target: { value: '300000' } })
    fireEvent.click(screen.getByText('Abrir cuenta'))

    await waitFor(() =>
      expect(cuentasApi.abrir).toHaveBeenCalledWith({ clienteId: 4, limiteCredito: 300000 }),
    )
  })

  it('valida que el abono sea mayor que 0 antes de llamar a la API', async () => {
    cuentasApi.cuenta.mockResolvedValue(CUENTA_MARIA)

    render(<AdminCuentas />)

    fireEvent.click(await screen.findByText('Gestionar'))
    await screen.findByText('Compra con cuenta corriente')

    fireEvent.change(screen.getByLabelText('Monto del abono'), { target: { value: '0' } })
    fireEvent.click(screen.getByText('Registrar abono'))

    expect(await screen.findByText('El monto debe ser mayor que 0.')).toBeInTheDocument()
    expect(cuentasApi.abonar).not.toHaveBeenCalled()
  })

  it('ajusta el límite de crédito de la cuenta', async () => {
    cuentasApi.cuenta.mockResolvedValue(CUENTA_MARIA)
    cuentasApi.ajustarLimite.mockResolvedValue({})

    render(<AdminCuentas />)

    fireEvent.click(await screen.findByText('Gestionar'))
    await screen.findByText('Compra con cuenta corriente')

    fireEvent.change(screen.getByLabelText('Nuevo límite de crédito'), { target: { value: '800000' } })
    fireEvent.click(screen.getByText('Ajustar límite'))

    await waitFor(() => expect(cuentasApi.ajustarLimite).toHaveBeenCalledWith('3', 800000))
  })
})
