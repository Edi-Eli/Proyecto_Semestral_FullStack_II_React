import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import AppProviders from './context/AppProviders.jsx'
import PublicLayout from './components/common/PublicLayout.jsx'
import AdminLayout from './components/admin/AdminLayout.jsx'
import ProtectedRoute from './components/common/ProtectedRoute.jsx'
import RoleRoute from './components/common/RoleRoute.jsx'
import Home from './pages/shop/Home.jsx'
import Productos from './pages/shop/Productos.jsx'
import ProductoDetalle from './pages/shop/ProductoDetalle.jsx'
import Categorias from './pages/shop/Categorias.jsx'
import Ofertas from './pages/shop/Ofertas.jsx'
import Carrito from './pages/shop/Carrito.jsx'
import Checkout from './pages/shop/Checkout.jsx'
import PagoExitoso from './pages/shop/PagoExitoso.jsx'
import PagoError from './pages/shop/PagoError.jsx'
import Login from './pages/shop/Login.jsx'
import Registro from './pages/shop/Registro.jsx'
import Contacto from './pages/shop/Contacto.jsx'
import Nosotros from './pages/shop/Nosotros.jsx'
import Blogs from './pages/shop/Blogs.jsx'
import BlogDetalle from './pages/shop/BlogDetalle.jsx'
import MisPedidos from './pages/shop/MisPedidos.jsx'
import AdminDashboard from './admin/AdminDashboard.jsx'
import AdminOrdenes from './admin/AdminOrdenes.jsx'
import AdminProductos from './admin/AdminProductos.jsx'
import AdminCriticos from './admin/AdminCriticos.jsx'
import AdminCategorias from './admin/AdminCategorias.jsx'
import AdminSubcategorias from './admin/AdminSubcategorias.jsx'
import AdminCuentas from './admin/AdminCuentas.jsx'
import AdminUsuarios from './admin/AdminUsuarios.jsx'
import AdminHistorial from './admin/AdminHistorial.jsx'
import AdminReportes from './admin/AdminReportes.jsx'
import AdminPerfil from './admin/AdminPerfil.jsx'
import AdminContactos from './admin/AdminContactos.jsx'

function App() {
  return (
    <AppProviders>
      <BrowserRouter>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/productos" element={<Productos />} />
            <Route path="/producto/:id" element={<ProductoDetalle />} />
            <Route path="/categorias" element={<Categorias />} />
            <Route path="/categorias/:id" element={<Categorias />} />
            <Route path="/ofertas" element={<Ofertas />} />
            <Route path="/carrito" element={<Carrito />} />
            <Route path="/pago-exitoso" element={<PagoExitoso />} />
            <Route path="/pago-error" element={<PagoError />} />
            <Route path="/login" element={<Login />} />
            <Route path="/registro" element={<Registro />} />
            <Route path="/nosotros" element={<Nosotros />} />
            <Route path="/blogs" element={<Blogs />} />
            <Route path="/blogs/:id" element={<BlogDetalle />} />
            <Route path="/contacto" element={<Contacto />} />

            <Route element={<ProtectedRoute />}>
              <Route path="/checkout" element={<Checkout />} />
              <Route path="/mis-pedidos" element={<MisPedidos />} />
            </Route>
          </Route>

          <Route
            path="/admin"
            element={
              <RoleRoute roles={['Administrador', 'Vendedor']}>
                <AdminLayout />
              </RoleRoute>
            }
          >
            <Route
              index
              element={
                <RoleRoute roles={['Administrador']}>
                  <AdminDashboard />
                </RoleRoute>
              }
            />
            <Route path="ordenes" element={<AdminOrdenes />} />
            <Route path="productos" element={<AdminProductos />} />
            <Route path="productos/criticos" element={<AdminCriticos />} />
            <Route
              path="categorias"
              element={
                <RoleRoute roles={['Administrador']}>
                  <AdminCategorias />
                </RoleRoute>
              }
            />
            <Route
              path="subcategorias"
              element={
                <RoleRoute roles={['Administrador']}>
                  <AdminSubcategorias />
                </RoleRoute>
              }
            />
            <Route
              path="cuentas"
              element={
                <RoleRoute roles={['Administrador']}>
                  <AdminCuentas />
                </RoleRoute>
              }
            />
            <Route
              path="usuarios"
              element={
                <RoleRoute roles={['Administrador']}>
                  <AdminUsuarios />
                </RoleRoute>
              }
            />
            <Route
              path="usuarios/:id/historial"
              element={
                <RoleRoute roles={['Administrador']}>
                  <AdminHistorial />
                </RoleRoute>
              }
            />
            <Route
              path="reportes"
              element={
                <RoleRoute roles={['Administrador']}>
                  <AdminReportes />
                </RoleRoute>
              }
            />
            <Route
              path="contacto"
              element={
                <RoleRoute roles={['Administrador']}>
                  <AdminContactos />
                </RoleRoute>
              }
            />
            <Route path="perfil" element={<AdminPerfil />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AppProviders>
  )
}

export default App