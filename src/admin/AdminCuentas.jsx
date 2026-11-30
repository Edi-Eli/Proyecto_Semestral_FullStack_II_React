import { useEffect, useState } from 'react'
import * as cuentasApi from '../api/cuentasCorrientes.js'
import * as usuariosApiReal from '../api/usuarios.js'
import * as usuariosMock from '../utils/mocks/usuarios.mock.js'
import Loader from '../components/common/Loader.jsx'
import MensajeError from '../components/common/MensajeError.jsx'
import { formatearPrecioCLP } from '../utils/productoHelpers.js'
import { soloDecimales } from '../utils/validaciones.js'

const USAR_MOCK = (import.meta.env.VITE_USAR_MOCK ?? 'false') !== 'false'
const usuariosApi = USAR_MOCK ? usuariosMock : usuariosApiReal

const DETALLE_VACIO = { clienteId: '', cuenta: null, movimientos: [], sinCuenta: false, error: null }

function validarMonto(valor, { permitirCero = false } = {}) {
  const v = String(valor).trim()
  if (v === '') return 'El monto es requerido.'
  if (!soloDecimales(v)) return 'Ingrese un número válido.'
  const numero = Number(v.replace(',', '.'))
  if (permitirCero ? numero < 0 : numero <= 0) {
    return permitirCero ? 'El monto no puede ser negativo.' : 'El monto debe ser mayor que 0.'
  }
  return ''
}

function aNumero(valor) {
  return Number(String(valor).trim().replace(',', '.'))
}

function formatearFecha(fecha) {
  if (!fecha) return ''
  const d = new Date(fecha)
  if (Number.isNaN(d.getTime())) return String(fecha)
  return d.toLocaleString('es-CL', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function AdminCuentas() {
  const [cobros, setCobros] = useState([])
  const [clientes, setClientes] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)
  const [recargar, setRecargar] = useState(0)

  const [clienteId, setClienteId] = useState('')
  const [detalle, setDetalle] = useState(DETALLE_VACIO)
  const [errorAccion, setErrorAccion] = useState(null)
  const [mensaje, setMensaje] = useState(null)
  const [guardando, setGuardando] = useState(false)

  const [limiteApertura, setLimiteApertura] = useState('')
  const [abono, setAbono] = useState('')
  const [limiteNuevo, setLimiteNuevo] = useState('')
  const [erroresForm, setErroresForm] = useState({})

  useEffect(() => {
    let vigente = true
    Promise.all([cuentasApi.resumenCobros(), usuariosApi.listarUsuarios()])
      .then(([lista, usuarios]) => {
        if (!vigente) return
        setCobros(Array.isArray(lista) ? lista : [])
        setClientes((Array.isArray(usuarios) ? usuarios : []).filter((u) => u.tipoUsuario === 'Cliente'))
        setError(null)
        setCargando(false)
      })
      .catch((err) => {
        if (!vigente) return
        setError(err.message || 'No se pudieron cargar las cuentas corrientes.')
        setCargando(false)
      })
    return () => {
      vigente = false
    }
  }, [recargar])

  useEffect(() => {
    if (!clienteId) return undefined
    let vigente = true
    cuentasApi
      .cuenta(clienteId)
      .then((cuenta) =>
        cuentasApi.movimientos(clienteId).then((movimientos) => ({ cuenta, movimientos })),
      )
      .then(({ cuenta, movimientos }) => {
        if (!vigente) return
        setDetalle({
          clienteId,
          cuenta,
          movimientos: Array.isArray(movimientos) ? movimientos : [],
          sinCuenta: false,
          error: null,
        })
      })
      .catch((err) => {
        if (!vigente) return
        if (err.status === 404) {
          setDetalle({ ...DETALLE_VACIO, clienteId, sinCuenta: true })
        } else {
          setDetalle({ ...DETALLE_VACIO, clienteId, error: err.message })
        }
      })
    return () => {
      vigente = false
    }
  }, [clienteId, recargar])

  function reintentar() {
    setError(null)
    setCargando(true)
    setRecargar((n) => n + 1)
  }

  function seleccionarCliente(id) {
    setClienteId(id ? String(id) : '')
    setErrorAccion(null)
    setMensaje(null)
    setErroresForm({})
    setLimiteApertura('')
    setAbono('')
    setLimiteNuevo('')
  }

  const cargandoDetalle = Boolean(clienteId) && detalle.clienteId !== clienteId
  const detalleActual = detalle.clienteId === clienteId ? detalle : DETALLE_VACIO

  async function ejecutar(accion, textoExito) {
    try {
      setGuardando(true)
      setErrorAccion(null)
      setMensaje(null)
      await accion()
      setMensaje(textoExito)
      setErroresForm({})
      setRecargar((n) => n + 1)
      return true
    } catch (err) {
      setErrorAccion(err.message)
      return false
    } finally {
      setGuardando(false)
    }
  }

  async function abrirCuenta(evento) {
    evento.preventDefault()
    const errorLimite = validarMonto(limiteApertura, { permitirCero: true })
    setErroresForm({ apertura: errorLimite })
    if (errorLimite) return
    const ok = await ejecutar(
      () => cuentasApi.abrir({ clienteId: Number(clienteId), limiteCredito: aNumero(limiteApertura) }),
      'Cuenta corriente abierta.',
    )
    if (ok) setLimiteApertura('')
  }

  async function registrarAbono(evento) {
    evento.preventDefault()
    const errorAbono = validarMonto(abono)
    setErroresForm({ abono: errorAbono })
    if (errorAbono) return
    const ok = await ejecutar(() => cuentasApi.abonar(clienteId, aNumero(abono)), 'Abono registrado.')
    if (ok) setAbono('')
  }

  async function cambiarLimite(evento) {
    evento.preventDefault()
    const errorLimite = validarMonto(limiteNuevo, { permitirCero: true })
    setErroresForm({ limite: errorLimite })
    if (errorLimite) return
    const ok = await ejecutar(
      () => cuentasApi.ajustarLimite(clienteId, aNumero(limiteNuevo)),
      'Límite de crédito actualizado.',
    )
    if (ok) setLimiteNuevo('')
  }

  const nombreCliente = (id) => {
    const cliente = clientes.find((c) => String(c.id ?? c.run) === String(id))
    return cliente ? `${cliente.nombre} ${cliente.apellidos || ''}`.trim() : ''
  }

  const cuenta = detalleActual.cuenta

  return (
    <main className="admin-contenido">
      <h1>Cuentas Corrientes</h1>

      {cargando && <Loader mensaje="Cargando cuentas corrientes..." />}

      {!cargando && error && <MensajeError mensaje={error} onReintentar={reintentar} />}

      {!cargando && !error && (
        <>
          <section className="seccion-tabla">
            <h2>Cuentas con saldo por cobrar</h2>
            <table className="tabla-admin">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Límite</th>
                  <th>Saldo</th>
                  <th>Disponible</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {cobros.length === 0 ? (
                  <tr>
                    <td colSpan="5">No hay cuentas con saldo pendiente.</td>
                  </tr>
                ) : (
                  cobros.map((item) => (
                    <tr key={item.id ?? item.clienteId}>
                      <td>{item.clienteNombre || nombreCliente(item.clienteId)}</td>
                      <td>{formatearPrecioCLP(item.limiteCredito)}</td>
                      <td className="stock-bajo">{formatearPrecioCLP(item.saldoActual)}</td>
                      <td>{formatearPrecioCLP(item.disponible)}</td>
                      <td>
                        <button
                          type="button"
                          className="btn-admin btn-editar"
                          onClick={() => seleccionarCliente(item.clienteId)}
                        >
                          Gestionar
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </section>

          <section className="seccion-formulario">
            <h2>Cuenta de un cliente</h2>
            <div className="form-admin">
              <div className="campo-form">
                <label htmlFor="cliente-cuenta">Cliente</label>
                <select
                  id="cliente-cuenta"
                  value={clienteId}
                  onChange={(evento) => seleccionarCliente(evento.target.value)}
                >
                  <option value="">Seleccione un cliente</option>
                  {clientes.map((cliente) => (
                    <option key={cliente.id ?? cliente.run} value={cliente.id ?? cliente.run}>
                      {`${cliente.nombre} ${cliente.apellidos || ''}`.trim()} ({cliente.correo})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {errorAccion && <MensajeError mensaje={errorAccion} />}
            {mensaje && <p className="alerta-stock">{mensaje}</p>}

            {cargandoDetalle && <Loader mensaje="Cargando cuenta..." />}

            {!cargandoDetalle && detalleActual.error && <MensajeError mensaje={detalleActual.error} />}

            {!cargandoDetalle && detalleActual.sinCuenta && (
              <form onSubmit={abrirCuenta} noValidate>
                <p>Este cliente no tiene cuenta corriente.</p>
                <div className="form-admin">
                  <div className="campo-form">
                    <label htmlFor="limite-apertura">Límite de crédito</label>
                    <input
                      type="text"
                      id="limite-apertura"
                      inputMode="decimal"
                      placeholder="0"
                      value={limiteApertura}
                      onChange={(evento) => setLimiteApertura(evento.target.value)}
                      className={erroresForm.apertura ? 'input-error' : ''}
                    />
                    <p className="mensaje-error">{erroresForm.apertura}</p>
                  </div>
                  <div className="botones-form">
                    <button type="submit" className="btn-admin btn-guardar" disabled={guardando}>
                      Abrir cuenta
                    </button>
                  </div>
                </div>
              </form>
            )}

            {!cargandoDetalle && cuenta && (
              <>
                <section className="tarjetas-resumen">
                  <article className="tarjeta-resumen">
                    <h2>Límite</h2>
                    <p>{formatearPrecioCLP(cuenta.limiteCredito)}</p>
                  </article>
                  <article className="tarjeta-resumen">
                    <h2>Saldo</h2>
                    <p>{formatearPrecioCLP(cuenta.saldoActual)}</p>
                  </article>
                  <article className="tarjeta-resumen">
                    <h2>Disponible</h2>
                    <p>{formatearPrecioCLP(cuenta.disponible)}</p>
                  </article>
                </section>

                <form onSubmit={registrarAbono} noValidate>
                  <div className="form-admin">
                    <div className="campo-form">
                      <label htmlFor="monto-abono">Monto del abono</label>
                      <input
                        type="text"
                        id="monto-abono"
                        inputMode="decimal"
                        placeholder="0"
                        value={abono}
                        onChange={(evento) => setAbono(evento.target.value)}
                        className={erroresForm.abono ? 'input-error' : ''}
                      />
                      <p className="mensaje-error">{erroresForm.abono}</p>
                    </div>
                    <div className="botones-form">
                      <button type="submit" className="btn-admin btn-guardar" disabled={guardando}>
                        Registrar abono
                      </button>
                    </div>
                  </div>
                </form>

                <form onSubmit={cambiarLimite} noValidate>
                  <div className="form-admin">
                    <div className="campo-form">
                      <label htmlFor="limite-nuevo">Nuevo límite de crédito</label>
                      <input
                        type="text"
                        id="limite-nuevo"
                        inputMode="decimal"
                        placeholder="0"
                        value={limiteNuevo}
                        onChange={(evento) => setLimiteNuevo(evento.target.value)}
                        className={erroresForm.limite ? 'input-error' : ''}
                      />
                      <p className="mensaje-error">{erroresForm.limite}</p>
                    </div>
                    <div className="botones-form">
                      <button type="submit" className="btn-admin btn-editar" disabled={guardando}>
                        Ajustar límite
                      </button>
                    </div>
                  </div>
                </form>

                <section className="seccion-tabla">
                  <h2>Movimientos</h2>
                  <table className="tabla-admin">
                    <thead>
                      <tr>
                        <th>Fecha</th>
                        <th>Tipo</th>
                        <th>Descripción</th>
                        <th>Monto</th>
                        <th>Saldo posterior</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detalleActual.movimientos.length === 0 ? (
                        <tr>
                          <td colSpan="5">Sin movimientos.</td>
                        </tr>
                      ) : (
                        detalleActual.movimientos.map((movimiento) => (
                          <tr key={movimiento.id}>
                            <td>{formatearFecha(movimiento.fecha)}</td>
                            <td>{movimiento.tipo === 'ABONO' ? 'Abono' : 'Cargo'}</td>
                            <td>{movimiento.descripcion}</td>
                            <td>{formatearPrecioCLP(movimiento.monto)}</td>
                            <td>{formatearPrecioCLP(movimiento.saldoPosterior)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </section>
              </>
            )}
          </section>
        </>
      )}
    </main>
  )
}
