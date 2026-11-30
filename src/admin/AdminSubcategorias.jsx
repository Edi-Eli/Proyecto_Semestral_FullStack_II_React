import { useEffect, useState } from 'react'
import * as productosApi from '../api/productos.js'
import Loader from '../components/common/Loader.jsx'
import MensajeError from '../components/common/MensajeError.jsx'
import { requerido, maxCaracteres } from '../utils/validaciones.js'

const FORM_VACIO = { categoriaId: '', nombre: '' }

function validarSubcategoria(campo, valor) {
  const v = String(valor).trim()
  if (campo === 'categoriaId') {
    if (!requerido(v)) return 'Debe seleccionar una categoría.'
    return ''
  }
  if (campo === 'nombre') {
    if (!requerido(v)) return 'El nombre de la subcategoría es requerido.'
    if (!maxCaracteres(v, 80)) return 'El nombre no puede superar los 80 caracteres.'
    return ''
  }
  return ''
}

export default function AdminSubcategorias() {
  const [subcategorias, setSubcategorias] = useState([])
  const [categorias, setCategorias] = useState([])
  const [filtroCategoria, setFiltroCategoria] = useState('')
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)
  const [errorAccion, setErrorAccion] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [recargar, setRecargar] = useState(0)

  const [form, setForm] = useState(FORM_VACIO)
  const [idEditar, setIdEditar] = useState(null)
  const [errores, setErrores] = useState({})
  const [tocado, setTocado] = useState({})
  const [enviado, setEnviado] = useState(false)

  useEffect(() => {
    let vigente = true
    Promise.all([productosApi.listarSubcategorias(), productosApi.listarCategorias()])
      .then(([subs, cats]) => {
        if (!vigente) return
        setSubcategorias(subs || [])
        setCategorias(cats || [])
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

  const nombreCategoria = (subcategoria) => {
    if (subcategoria.categoriaNombre) return subcategoria.categoriaNombre
    const categoria = categorias.find((c) => Number(c.id) === Number(subcategoria.categoriaId))
    return categoria ? categoria.nombre : '-'
  }

  const visibles = filtroCategoria
    ? subcategorias.filter((s) => Number(s.categoriaId) === Number(filtroCategoria))
    : subcategorias

  const mostrarError = (campo) =>
    (tocado[campo] || enviado) && errores[campo] ? errores[campo] : ''

  const handleChange = (campo) => (evento) => {
    const valor = evento.target.value
    setForm((anterior) => ({ ...anterior, [campo]: valor }))
    setErrores((anterior) => ({ ...anterior, [campo]: validarSubcategoria(campo, valor) }))
  }

  const handleBlur = (campo) => () => setTocado((anterior) => ({ ...anterior, [campo]: true }))

  const limpiarFormulario = () => {
    setForm(FORM_VACIO)
    setIdEditar(null)
    setErrores({})
    setTocado({})
    setEnviado(false)
    setErrorAccion(null)
  }

  const editarSubcategoria = (subcategoria) => {
    setForm({ categoriaId: String(subcategoria.categoriaId), nombre: subcategoria.nombre })
    setIdEditar(subcategoria.id)
    setErrores({})
    setTocado({})
    setEnviado(false)
    setErrorAccion(null)
  }

  const eliminarSubcategoria = async (subcategoria) => {
    if (!window.confirm(`¿Deseas eliminar la subcategoría ${subcategoria.nombre}?`)) return
    try {
      setErrorAccion(null)
      await productosApi.eliminarSubcategoria(subcategoria.id)
      setCargando(true)
      setRecargar((n) => n + 1)
    } catch (err) {
      setErrorAccion(err.message)
    }
  }

  const guardarSubcategoria = async (evento) => {
    evento.preventDefault()
    setEnviado(true)

    const nuevosErrores = {
      categoriaId: validarSubcategoria('categoriaId', form.categoriaId),
      nombre: validarSubcategoria('nombre', form.nombre),
    }
    setErrores(nuevosErrores)
    if (Object.values(nuevosErrores).some((m) => m !== '')) return

    const duplicada = subcategorias.some(
      (s) =>
        Number(s.categoriaId) === Number(form.categoriaId) &&
        s.nombre.toLowerCase() === form.nombre.trim().toLowerCase() &&
        s.id !== idEditar,
    )
    if (duplicada) {
      setErrores((anterior) => ({
        ...anterior,
        nombre: 'Ya existe una subcategoría con ese nombre en la categoría.',
      }))
      return
    }

    const datos = { categoriaId: Number(form.categoriaId), nombre: form.nombre.trim() }
    try {
      setGuardando(true)
      setErrorAccion(null)
      if (idEditar !== null) {
        await productosApi.actualizarSubcategoria(idEditar, datos)
      } else {
        await productosApi.crearSubcategoria(datos)
      }
      setCargando(true)
      setRecargar((n) => n + 1)
      limpiarFormulario()
    } catch (err) {
      setErrorAccion(err.message)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <main className="admin-contenido">
      <h1>Mantenedor de Subcategorías</h1>

      {errorAccion && <MensajeError mensaje={errorAccion} />}

      {cargando && <Loader mensaje="Cargando subcategorías..." />}

      {!cargando && error && <MensajeError mensaje={error} onReintentar={reintentar} />}

      {!cargando && !error && (
        <>
          <section className="seccion-tabla">
            <h2>Listado de subcategorías</h2>
            <div className="campo-form">
              <label htmlFor="filtro-categoria">Filtrar por categoría</label>
              <select
                id="filtro-categoria"
                value={filtroCategoria}
                onChange={(evento) => setFiltroCategoria(evento.target.value)}
              >
                <option value="">Todas</option>
                {categorias.map((categoria) => (
                  <option key={categoria.id} value={categoria.id}>
                    {categoria.nombre}
                  </option>
                ))}
              </select>
            </div>
            <table className="tabla-admin">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Nombre</th>
                  <th>Categoría</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {visibles.length === 0 ? (
                  <tr>
                    <td colSpan="4">No hay subcategorías registradas.</td>
                  </tr>
                ) : (
                  visibles.map((subcategoria) => (
                    <tr key={subcategoria.id}>
                      <td>{subcategoria.id}</td>
                      <td>{subcategoria.nombre}</td>
                      <td>{nombreCategoria(subcategoria)}</td>
                      <td>
                        <button
                          type="button"
                          className="btn-admin btn-editar"
                          onClick={() => editarSubcategoria(subcategoria)}
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          className="btn-admin btn-eliminar"
                          onClick={() => eliminarSubcategoria(subcategoria)}
                        >
                          Eliminar
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </section>

          <section className="seccion-formulario">
            <h2>{idEditar === null ? 'Nueva Subcategoría' : 'Editar Subcategoría'}</h2>

            <form onSubmit={guardarSubcategoria} noValidate>
              <div className="form-admin">
                <div className="campo-form">
                  <label htmlFor="categoria-subcategoria">Categoría</label>
                  <select
                    id="categoria-subcategoria"
                    value={form.categoriaId}
                    onChange={handleChange('categoriaId')}
                    onBlur={handleBlur('categoriaId')}
                    className={mostrarError('categoriaId') ? 'input-error' : ''}
                  >
                    <option value="">Seleccione una categoría</option>
                    {categorias.map((categoria) => (
                      <option key={categoria.id} value={categoria.id}>
                        {categoria.nombre}
                      </option>
                    ))}
                  </select>
                  <p className="mensaje-error">{mostrarError('categoriaId')}</p>
                </div>

                <div className="campo-form">
                  <label htmlFor="nombre-subcategoria">Nombre</label>
                  <input
                    type="text"
                    id="nombre-subcategoria"
                    maxLength="80"
                    value={form.nombre}
                    onChange={handleChange('nombre')}
                    onBlur={handleBlur('nombre')}
                    className={mostrarError('nombre') ? 'input-error' : ''}
                  />
                  <p className="mensaje-error">{mostrarError('nombre')}</p>
                </div>

                <div className="botones-form">
                  <button type="submit" className="btn-admin btn-guardar" disabled={guardando}>
                    {guardando ? 'Guardando...' : 'Guardar subcategoría'}
                  </button>
                  <button
                    type="button"
                    className="btn-admin btn-limpiar"
                    onClick={limpiarFormulario}
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            </form>
          </section>
        </>
      )}
    </main>
  )
}
