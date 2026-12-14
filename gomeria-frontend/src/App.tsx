import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import MaestrosPage from './pages/maestros/MaestrosPage'
import RecetasPage from './pages/recetas/RecetasPage'
import RecetaEditor from './pages/recetas/RecetaEditor'
import ComprasPage from './pages/compras/ComprasPage'
import CargaComprobante from './pages/compras/CargaComprobante'
import NuevoPago from './pages/compras/NuevoPago'
import VentasPage from './pages/ventas/VentasPage'
import StockPage from './pages/stock/StockPage'

const Pronto = ({ name }: { name: string }) => (
  <div className="card card-pad"><h1>{name}</h1><p className="muted">Pantalla pendiente de diseño en Figma.</p></div>
)

export default function App() {
  return (
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Navigate to="/maestros" replace />} />
          <Route path="maestros" element={<MaestrosPage />} />
          <Route path="recetas" element={<RecetasPage />} />
          <Route path="recetas/:id" element={<RecetaEditor />} />
          <Route path="compras" element={<ComprasPage />} />
          <Route path="compras/nuevo" element={<CargaComprobante />} />
          <Route path="compras/pagos/nuevo" element={<NuevoPago />} />
          <Route path="ventas" element={<VentasPage />} />
          <Route path="stock" element={<StockPage />} />
          {['caja', 'bancos', 'reportes'].map((p) => (
            <Route key={p} path={p} element={<Pronto name={p[0].toUpperCase() + p.slice(1)} />} />
          ))}
        </Route>
      </Routes>
  )
}
