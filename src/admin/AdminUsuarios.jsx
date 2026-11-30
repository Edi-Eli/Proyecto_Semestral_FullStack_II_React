import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { regiones, getComunas } from "../data/regiones";
import {
    listarUsuarios,
    crearUsuario,
    actualizarUsuario,
    eliminarUsuario,
    cambiarEstado,
    listarRoles,
} from "../api/usuarios";
import { requerido, maxCaracteres, esCorreoValido, validarRun } from "../utils/validaciones";

const TIPOS_USUARIO = ["Administrador", "Vendedor", "Cliente"];

const FORM_VACIO = {
    run: "",
    nombre: "",
    apellidos: "",
    correo: "",
    fechaNacimiento: "",
    tipoUsuario: "",
    region: "",
    comuna: "",
    direccion: "",
};

function validarCampo(campo, valor) {
    const v = String(valor).trim();
    switch (campo) {
        case "run":
            if (!requerido(v)) return "El RUN es requerido.";
            if (v.length < 7 || v.length > 9) return "El RUN debe tener entre 7 y 9 caracteres.";
            if (!validarRun(v)) return "El RUN no es válido, revise el dígito verificador.";
            return "";
        case "nombre":
            if (!requerido(v)) return "El nombre es requerido.";
            if (!maxCaracteres(v, 50)) return "El nombre no puede superar los 50 caracteres.";
            return "";
        case "apellidos":
            if (!requerido(v)) return "Los apellidos son requeridos.";
            if (!maxCaracteres(v, 100)) return "Los apellidos no pueden superar los 100 caracteres.";
            return "";
        case "correo":
            if (!requerido(v)) return "El correo es requerido.";
            if (!maxCaracteres(v, 100)) return "El correo no puede superar los 100 caracteres.";
            if (!esCorreoValido(v)) return "Solo se permiten correos @duoc.cl, @profesor.duoc.cl o @gmail.com.";
            return "";
        case "tipoUsuario":
            if (!requerido(v)) return "Debe seleccionar un tipo de usuario.";
            return "";
        case "region":
            if (!requerido(v)) return "Debe seleccionar una región.";
            return "";
        case "comuna":
            if (!requerido(v)) return "Debe seleccionar una comuna.";
            return "";
        case "direccion":
            if (!requerido(v)) return "La dirección es requerida.";
            if (!maxCaracteres(v, 300)) return "La dirección no puede superar los 300 caracteres.";
            return "";
        default:
            return "";
    }
}

/** Un usuario está activo salvo que el backend indique explícitamente `activo === false`. */
const estaActivo = (usuario) => usuario.activo !== false;

export default function AdminUsuarios() {
    const [usuarios, setUsuarios] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState("");
    const [guardando, setGuardando] = useState(false);
    const [procesandoRun, setProcesandoRun] = useState(null);
    const [form, setForm] = useState(FORM_VACIO);
    const [runEditar, setRunEditar] = useState(null);
    const [errores, setErrores] = useState({});
    const [tocado, setTocado] = useState({});
    const [enviado, setEnviado] = useState(false);
    const [tiposUsuario, setTiposUsuario] = useState(TIPOS_USUARIO);

    useEffect(() => {
        let vigente = true;
        listarRoles()
            .then((roles) => {
                const nombres = (roles || []).map((rol) => rol.nombre).filter(Boolean);
                if (vigente && nombres.length > 0) setTiposUsuario(nombres);
            })
            .catch(() => {});
        return () => {
            vigente = false;
        };
    }, []);

    /** Trae los usuarios desde la API (área A). */
    const cargarUsuarios = useCallback(async () => {
        try {
            const lista = await listarUsuarios();
            setUsuarios(Array.isArray(lista) ? lista : []);
            setError("");
        } catch (e) {
            setError(e.message || "No se pudieron cargar los usuarios.");
        } finally {
            setCargando(false);
        }
    }, []);

    /** Recarga mostrando el estado de carga (usado tras crear/editar/eliminar). */
    const recargar = useCallback(() => {
        setCargando(true);
        return cargarUsuarios();
    }, [cargarUsuarios]);

    useEffect(() => {
        // Carga inicial de datos externos (API) al montar el componente. El
        // setState ocurre DESPUÉS del `await` (no en el render); la regla no
        // distingue ese caso asíncrono, por eso se silencia de forma puntual.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        cargarUsuarios();
    }, [cargarUsuarios]);

    const comunas = useMemo(
        () => (form.region ? getComunas(form.region) : []),
        [form.region],
    );

    const mostrarError = (campo) =>
        (tocado[campo] || enviado) && errores[campo] ? errores[campo] : "";

    const handleChange = (campo) => (evento) => {
        const valor = evento.target.value;
        if (campo === "region") {
            setForm((anterior) => ({ ...anterior, region: valor, comuna: "" }));
            setErrores((anterior) => ({
                ...anterior,
                region: validarCampo("region", valor),
                comuna: "",
            }));
            return;
        }
        setForm((anterior) => ({ ...anterior, [campo]: valor }));
        setErrores((anterior) => ({ ...anterior, [campo]: validarCampo(campo, valor) }));
    };

    const handleBlur = (campo) => () => setTocado((anterior) => ({ ...anterior, [campo]: true }));

    const limpiarFormulario = () => {
        setForm(FORM_VACIO);
        setRunEditar(null);
        setErrores({});
        setTocado({});
        setEnviado(false);
    };

    const editarUsuario = (run) => {
        const usuario = usuarios.find((u) => String(u.run) === String(run));
        if (!usuario) return;
        const regionEncontrada = regiones.find((r) => r.nombre === usuario.region);
        setForm({
            run: usuario.run,
            nombre: usuario.nombre,
            apellidos: usuario.apellidos,
            correo: usuario.correo,
            fechaNacimiento: usuario.fechaNacimiento || "",
            tipoUsuario: usuario.tipoUsuario,
            region: regionEncontrada ? String(regionEncontrada.id) : "",
            comuna: usuario.comuna,
            direccion: usuario.direccion,
        });
        setRunEditar(usuario.run);
        setErrores({});
        setTocado({});
        setEnviado(false);
    };

    const manejarEliminar = async (run) => {
        const usuario = usuarios.find((u) => String(u.run) === String(run));
        const nombre = usuario ? `${usuario.nombre} ${usuario.apellidos}` : run;
        if (!window.confirm(`¿Desea eliminar al usuario ${nombre}?`)) return;
        setProcesandoRun(run);
        setError("");
        try {
            await eliminarUsuario(run);
            await recargar();
        } catch (e) {
            setError(e.message || "No se pudo eliminar el usuario.");
        } finally {
            setProcesandoRun(null);
        }
    };

    const manejarCambiarEstado = async (usuario) => {
        setProcesandoRun(usuario.run);
        setError("");
        try {
            await cambiarEstado(usuario.run, !estaActivo(usuario));
            await recargar();
        } catch (e) {
            setError(e.message || "No se pudo cambiar el estado del usuario.");
        } finally {
            setProcesandoRun(null);
        }
    };

    const guardarUsuario = async (evento) => {
        evento.preventDefault();
        setEnviado(true);

        const nuevosErrores = {};
        Object.keys(FORM_VACIO).forEach((campo) => {
            if (campo === "fechaNacimiento") return;
            nuevosErrores[campo] = validarCampo(campo, form[campo]);
        });
        setErrores(nuevosErrores);

        if (Object.values(nuevosErrores).some((m) => m !== "")) return;

        const regionEncontrada = regiones.find((r) => r.id === Number(form.region));
        const usuario = {
            run: form.run.trim(),
            nombre: form.nombre.trim(),
            apellidos: form.apellidos.trim(),
            correo: form.correo.trim(),
            fechaNacimiento: form.fechaNacimiento,
            tipoUsuario: form.tipoUsuario,
            region: regionEncontrada ? regionEncontrada.nombre : "",
            comuna: form.comuna,
            direccion: form.direccion.trim(),
        };

        setGuardando(true);
        setError("");
        try {
            if (runEditar !== null) {
                await actualizarUsuario(runEditar, usuario);
            } else {
                await crearUsuario(usuario);
            }
            await recargar();
            limpiarFormulario();
        } catch (e) {
            setError(e.message || "No se pudo guardar el usuario.");
        } finally {
            setGuardando(false);
        }
    };

    return (
        <main className="admin-contenido">
            <h1>Mantenedor de Usuarios</h1>

            {error && (
                <div className="alert alert-danger d-flex justify-content-between align-items-center" role="alert">
                    <span>{error}</span>
                    <button type="button" className="btn-admin btn-limpiar" onClick={recargar}>
                        Reintentar
                    </button>
                </div>
            )}

            <section className="seccion-tabla">
                <h2>Listado de usuarios</h2>
                <div className="table-responsive">
                    <table className="tabla-admin">
                        <thead>
                            <tr>
                                <th>RUN</th>
                                <th>Nombre</th>
                                <th>Apellidos</th>
                                <th>Correo</th>
                                <th>Tipo de usuario</th>
                                <th>Estado</th>
                                <th>Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {cargando ? (
                                <tr>
                                    <td colSpan="7">Cargando usuarios…</td>
                                </tr>
                            ) : usuarios.length === 0 ? (
                                <tr>
                                    <td colSpan="7">No hay usuarios registrados.</td>
                                </tr>
                            ) : (
                                usuarios.map((usuario) => {
                                    const activo = estaActivo(usuario);
                                    const ocupado = String(procesandoRun) === String(usuario.run);
                                    return (
                                        <tr key={usuario.run}>
                                            <td>{usuario.run}</td>
                                            <td>{usuario.nombre}</td>
                                            <td>{usuario.apellidos}</td>
                                            <td>{usuario.correo}</td>
                                            <td>{usuario.tipoUsuario}</td>
                                            <td>
                                                <span className={activo ? "estado-activo" : "estado-inactivo"}>
                                                    {activo ? "Activo" : "Inactivo"}
                                                </span>
                                            </td>
                                            <td>
                                                <button
                                                    type="button"
                                                    className="btn-admin btn-editar"
                                                    onClick={() => editarUsuario(usuario.run)}
                                                    disabled={ocupado}
                                                >
                                                    Editar
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn-admin btn-editar"
                                                    onClick={() => manejarCambiarEstado(usuario)}
                                                    disabled={ocupado}
                                                >
                                                    {activo ? "Desactivar" : "Activar"}
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn-admin btn-eliminar"
                                                    onClick={() => manejarEliminar(usuario.run)}
                                                    disabled={ocupado}
                                                >
                                                    Eliminar
                                                </button>
                                                <Link
                                                    className="btn-admin btn-editar"
                                                    to={`/admin/usuarios/${usuario.run}/historial`}
                                                >
                                                    Historial de Compras
                                                </Link>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </section>

            <section className="seccion-formulario">
                <h2>{runEditar === null ? "Nuevo usuario" : "Editar usuario"}</h2>

                <form onSubmit={guardarUsuario} noValidate>
                    <div className="form-admin">
                        <div className="campo-form">
                            <label htmlFor="run-usuario">RUN</label>
                            <input
                                type="text"
                                id="run-usuario"
                                placeholder="sin puntos ni guion, ej: 19011022K"
                                value={form.run}
                                onChange={handleChange("run")}
                                onBlur={handleBlur("run")}
                                className={mostrarError("run") ? "input-error" : ""}
                            />
                            <p className="mensaje-error">{mostrarError("run")}</p>
                        </div>

                        <div className="campo-form">
                            <label htmlFor="nombre-usuario">Nombre</label>
                            <input
                                type="text"
                                id="nombre-usuario"
                                maxLength="50"
                                value={form.nombre}
                                onChange={handleChange("nombre")}
                                onBlur={handleBlur("nombre")}
                                className={mostrarError("nombre") ? "input-error" : ""}
                            />
                            <p className="mensaje-error">{mostrarError("nombre")}</p>
                        </div>

                        <div className="campo-form">
                            <label htmlFor="apellidos-usuario">Apellidos</label>
                            <input
                                type="text"
                                id="apellidos-usuario"
                                maxLength="100"
                                value={form.apellidos}
                                onChange={handleChange("apellidos")}
                                onBlur={handleBlur("apellidos")}
                                className={mostrarError("apellidos") ? "input-error" : ""}
                            />
                            <p className="mensaje-error">{mostrarError("apellidos")}</p>
                        </div>

                        <div className="campo-form">
                            <label htmlFor="correo-usuario">Correo</label>
                            <input
                                type="email"
                                id="correo-usuario"
                                maxLength="100"
                                placeholder="usuario@duoc.cl"
                                value={form.correo}
                                onChange={handleChange("correo")}
                                onBlur={handleBlur("correo")}
                                className={mostrarError("correo") ? "input-error" : ""}
                            />
                            <p className="mensaje-error">{mostrarError("correo")}</p>
                        </div>

                        <div className="campo-form">
                            <label htmlFor="fecha-nacimiento-usuario">Fecha de nacimiento (opcional)</label>
                            <input
                                type="date"
                                id="fecha-nacimiento-usuario"
                                value={form.fechaNacimiento}
                                onChange={handleChange("fechaNacimiento")}
                            />
                            <p className="mensaje-error"></p>
                        </div>

                        <div className="campo-form">
                            <label htmlFor="tipo-usuario">Tipo de usuario</label>
                            <select
                                id="tipo-usuario"
                                value={form.tipoUsuario}
                                onChange={handleChange("tipoUsuario")}
                                onBlur={handleBlur("tipoUsuario")}
                                className={mostrarError("tipoUsuario") ? "input-error" : ""}
                            >
                                <option value="">Seleccione un tipo de usuario</option>
                                {tiposUsuario.map((tipo) => (
                                    <option key={tipo} value={tipo}>
                                        {tipo}
                                    </option>
                                ))}
                            </select>
                            <p className="mensaje-error">{mostrarError("tipoUsuario")}</p>
                        </div>

                        <div className="campo-form">
                            <label htmlFor="region-usuario">Región</label>
                            <select
                                id="region-usuario"
                                value={form.region}
                                onChange={handleChange("region")}
                                onBlur={handleBlur("region")}
                                className={mostrarError("region") ? "input-error" : ""}
                            >
                                <option value="">Seleccione una región</option>
                                {regiones.map((region) => (
                                    <option key={region.id} value={region.id}>
                                        {region.nombre}
                                    </option>
                                ))}
                            </select>
                            <p className="mensaje-error">{mostrarError("region")}</p>
                        </div>

                        <div className="campo-form">
                            <label htmlFor="comuna-usuario">Comuna</label>
                            <select
                                id="comuna-usuario"
                                value={form.comuna}
                                onChange={handleChange("comuna")}
                                onBlur={handleBlur("comuna")}
                                disabled={form.region === ""}
                                className={mostrarError("comuna") ? "input-error" : ""}
                            >
                                <option value="">
                                    {form.region === "" ? "Seleccione una región primero" : "Seleccione una comuna"}
                                </option>
                                {comunas.map((comuna) => (
                                    <option key={comuna} value={comuna}>
                                        {comuna}
                                    </option>
                                ))}
                            </select>
                            <p className="mensaje-error">{mostrarError("comuna")}</p>
                        </div>

                        <div className="campo-form">
                            <label htmlFor="direccion-usuario">Dirección</label>
                            <input
                                type="text"
                                id="direccion-usuario"
                                maxLength="300"
                                value={form.direccion}
                                onChange={handleChange("direccion")}
                                onBlur={handleBlur("direccion")}
                                className={mostrarError("direccion") ? "input-error" : ""}
                            />
                            <p className="mensaje-error">{mostrarError("direccion")}</p>
                        </div>

                        <div className="botones-form">
                            <button type="submit" className="btn-admin btn-guardar" disabled={guardando}>
                                {guardando ? "Guardando…" : "Guardar usuario"}
                            </button>
                            <button
                                type="button"
                                className="btn-admin btn-limpiar"
                                onClick={limpiarFormulario}
                                disabled={guardando}
                            >
                                Cancelar
                            </button>
                        </div>
                    </div>
                </form>
            </section>
        </main>
    );
}
