import { useContext, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import * as productosApi from '../api/productos.js'
import AuthContext from '../context/authContext.js'
import { formatearPrecioCLP } from '../utils/productoHelpers.js'
import Loader from '../components/common/Loader.jsx'
import MensajeError from '../components/common/MensajeError.jsx'

export default function AdminCriticos() {
  const auth = useContext(AuthContext)
  const esAdmin = Boolean(auth?.tieneRol?.('Administrador'))
  const [criticos, setCriticos] = useState([])
  const [categorias, setCategorias] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)
  const [recargar, setRecargar] = useState(0)
  const [reposicion, setReposicion] = useState({})
  const [errorAccion, setErrorAccion] = useState(null)
  const [reponiendo, setReponiendo] = useState(null)

  useEffect(() => {
    let vigente = true
    Promise.all([productosApi.listarCriticos(), productosApi.listarCategorias()])
      .then(([lista, cats]) => {
        if (!vigente) return
        setCriticos(lista)
        setCategorias(cats)
        setError(null)
        setCargando(false)
      })
      .catch((err) => {
        if (!vigente) return
        setError(err.message)
        setCargando(false)
      })
    return () => {
      vigente = false
    }
  }, [recargar])

  function reintentar() {
    setError(null)
    setCargando(true)
    setRecargar((n) => n + 1)
  }

  function nombreCategoria(id) {
    const cat = categorias.find((c) => Number(c.id) === Number(id))
    return cat ? cat.nombre : '-'
  }

  async function reponerStock(producto) {
    const cantidad = Number(reposicion[producto.id])
    if (!Number.isInteger(cantidad) || cantidad < 1) {
      setErrorAccion('Ingrese una cantidad entera mayor que 0 para reponer.')
      return
    }
    try {
      setReponiendo(producto.id)
      setErrorAccion(null)
      await productosApi.actualizarStock(producto.id, { accion: 'AGREGAR', cantidad })
      setReposicion((anterior) => ({ ...anterior, [producto.id]: '' }))
      setCargando(true)
      setRecargar((n) => n + 1)
    } catch (err) {
      setErrorAccion(err.message)
    } finally {
      setReponiendo(null)
    }
  }

  return (
    <main className="admin-contenido">
      <h1>Productos Críticos</h1>

      {errorAccion && <MensajeError mensaje={errorAccion} />}

      {cargando && <Loader mensaje="Cargando productos críticos..." />}

      {!cargando && error && <MensajeError mensaje={error} onReintentar={reintentar} />}

      {!cargando && !error && (
        <>
          <p className="alerta-stock">
            {criticos.length > 0
              ? `Hay ${criticos.length} producto(s) con stock igual o bajo el stock crítico.`
              : 'No hay productos con stock crítico.'}
          </p>

          <section className="seccion-tabla">
            <table className="tabla-admin">
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Nombre</th>
                  <th>Categoría</th>
                  <th>Stock</th>
                  <th>Stock crítico</th>
                  <th>Precio</th>
                  {esAdmin && <th>Reponer stock</th>}
                </tr>
              </thead>
              <tbody>
                {criticos.length === 0 ? (
                  <tr>
                    <td colSpan={esAdmin ? 7 : 6}>No hay productos críticos.</td>
                  </tr>
                ) : (
                  criticos.map((producto) => (
                    <tr key={producto.id}>
                      <td>{producto.codigo}</td>
                      <td>{producto.nombre}</td>
                      <td>{producto.categoriaNombre || nombreCategoria(producto.categoriaId)}</td>
                      <td className="stock-bajo">{producto.stock}</td>
                      <td>{producto.stockCritico}</td>
                      <td>{formatearPrecioCLP(producto.precio)}</td>
                      {esAdmin && (
                        <td>
                          <input
                            type="number"
                            min="1"
                            aria-label={`Cantidad a reponer de ${producto.nombre}`}
                            value={reposicion[producto.id] ?? ''}
                            onChange={(evento) =>
                              setReposicion((anterior) => ({
                                ...anterior,
                                [producto.id]: evento.target.value,
                              }))
                            }
                            style={{ width: 80 }}
                          />
                          <button
                            type="button"
                            className="btn-admin btn-guardar"
                            disabled={reponiendo === producto.id}
                            onClick={() => reponerStock(producto)}
                          >
                            Reponer
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </section>
        </>
      )}

      <Link className="btn-admin btn-editar" to="/admin/productos">
        Volver a Productos
      </Link>
    </main>
  )
}
