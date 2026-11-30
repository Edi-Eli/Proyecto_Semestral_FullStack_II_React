import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import CartProvider from '../context/CartProvider.jsx'
import AuthProvider from '../context/AuthProvider.jsx'
import Login from '../pages/shop/Login.jsx'
import Registro from '../pages/shop/Registro.jsx'
import * as authApi from '../api/auth.js'
import * as carritoApi from '../api/carrito.js'


vi.mock('../api/auth.js', () => ({
  login: vi.fn(),
  registro: vi.fn(),
  logout: vi.fn(),
  validarSesion: vi.fn(),
  usuarioMinimo: (usuario) => usuario,
}))

vi.mock('../api/carrito.js', () => ({
  obtener: vi.fn(() => Promise.resolve({ items: [] })),
  agregar: vi.fn(() => Promise.resolve({ items: [] })),
  actualizarCantidad: vi.fn(() => Promise.resolve({ items: [] })),
  eliminar: vi.fn(() => Promise.resolve({ items: [] })),
  vaciar: vi.fn(() => Promise.resolve({ items: [] })),
  extraerItems: (datos) => datos?.items ?? [],
}))

function renderConProviders(ui) {
  return render(
    <MemoryRouter>
      <CartProvider>
        <AuthProvider>{ui}</AuthProvider>
      </CartProvider>
    </MemoryRouter>,
  )
}

describe('Login', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
  })

  it('no llama a la API y muestra error si el dominio del correo no está permitido', () => {
    renderConProviders(<Login />)

    fireEvent.change(screen.getByLabelText(/Correo/), {
      target: { value: 'test@yahoo.com' },
    })
    fireEvent.change(screen.getByLabelText(/Contraseña/), {
      target: { value: '1234' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Ingresar/ }))

    expect(
      screen.getByText(/dominio @duoc\.cl, @profesor\.duoc\.cl o @gmail\.com/i),
    ).toBeInTheDocument()
    expect(authApi.login).not.toHaveBeenCalled()
  })

  it('llama una sola vez a la API de login con credenciales válidas', async () => {
    authApi.login.mockResolvedValue({
      token: 'token-de-prueba',
      usuario: {
        run: '19011022k',
        nombre: 'Eduardo',
        correo: 'eduardo@duoc.cl',
        tipoUsuario: 'Cliente',
      },
    })

    renderConProviders(<Login />)

    fireEvent.change(screen.getByLabelText(/Correo/), {
      target: { value: 'eduardo@duoc.cl' },
    })
    fireEvent.change(screen.getByLabelText(/Contraseña/), {
      target: { value: '1234' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Ingresar/ }))

    await waitFor(() => expect(authApi.login).toHaveBeenCalledTimes(1))
    expect(authApi.login).toHaveBeenCalledWith('eduardo@duoc.cl', '1234')
  })

  it('al iniciar sesión sincroniza el carrito con el backend', async () => {
    authApi.login.mockImplementation(async () => {
      localStorage.setItem('ferreteria_token', 'token-de-prueba')
      return {
        token: 'token-de-prueba',
        usuario: { run: '19011022k', nombre: 'Eduardo', correo: 'eduardo@duoc.cl', tipoUsuario: 'Cliente' },
      }
    })

    renderConProviders(<Login />)

    fireEvent.change(screen.getByLabelText(/Correo/), {
      target: { value: 'eduardo@duoc.cl' },
    })
    fireEvent.change(screen.getByLabelText(/Contraseña/), {
      target: { value: '1234' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Ingresar/ }))

    await waitFor(() => expect(carritoApi.obtener).toHaveBeenCalled())
  })
})

describe('Registro', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
  })

  it('actualiza el valor del input y filtra comunas según la región', () => {
    renderConProviders(<Registro />)

    fireEvent.change(screen.getByLabelText(/^Nombre/), {
      target: { value: 'Juan' },
    })
    expect(screen.getByLabelText(/^Nombre/).value).toBe('Juan')

    fireEvent.change(screen.getByLabelText(/^Región/), {
      target: { value: '7' },
    })
    const selectComuna = screen.getByLabelText(/^Comuna/)
    expect(selectComuna.disabled).toBe(false)
    expect(screen.getByRole('option', { name: 'Providencia' })).toBeInTheDocument()
  })
})

describe('Sesión persistida', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
  })

  it('revalida el token guardado contra el backend al recargar', async () => {
    localStorage.setItem('ferreteria_token', 'token-guardado')
    localStorage.setItem('ferreteria_usuario', JSON.stringify({ correo: 'maria.torres@gmail.com', tipoUsuario: 'Cliente' }))
    authApi.validarSesion.mockResolvedValue({ correo: 'maria.torres@gmail.com', tipoUsuario: 'Cliente' })

    renderConProviders(<Login />)

    await waitFor(() => expect(authApi.validarSesion).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(carritoApi.obtener).toHaveBeenCalled())
  })

  it('no consulta el backend si no hay sesión guardada', () => {
    renderConProviders(<Login />)

    expect(authApi.validarSesion).not.toHaveBeenCalled()
    expect(carritoApi.obtener).not.toHaveBeenCalled()
  })
})
