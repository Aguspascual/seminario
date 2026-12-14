import { useState } from 'react'
import { Link } from 'react-router-dom'
import { DataTable, ExportButton } from '../../components/ui'
import { exportCsv, fmtDate, fmtNum } from '../../lib/format'
import { productosVenta } from '../../data/maestros'
import { recetas } from '../../data/recetas'
import { importaciones, lineasVivas, norm, pendientesDeReproceso, reprocesar } from '../../data/ventas'

export default function SinReceta() {
  const productos = productosVenta.use()
  const rs = recetas.use().filter((r) => r.tipo === 'Plato')
  const imps = importaciones.use()
  const [sel, setSel] = useState<Record<string, string>>({})
  const [msg, setMsg] = useState('')

  const vivas = lineasVivas(imps)
  const filas = productos.filter((p) => !p.receta).map((p) => {
    const ls = vivas.filter((l) => (p.sku ? l.sku === p.sku : norm(l.nombre) === norm(p.nombre)))
    return { ...p, key: p.sku || p.nombre, unidades: ls.reduce((a, l) => a + l.cantidad, 0), ultima: ls.map((l) => l.fecha).sort().at(-1) ?? '' }
  })
  const pend = pendientesDeReproceso(imps)

  const asignar = (key: string) => {
    const id = sel[key]; if (!id) return
    productosVenta.set((s) => s.map((p) => ((p.sku || p.nombre) === key ? { ...p, receta: id } : p)))
    setMsg('')
  }

  return (
    <>
      {pend.length > 0 && (
        <div className="note" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span>Hay {pend.length} líneas de venta que ya tienen receta asignada y todavía no descontaron stock.</span>
          <button className="btn" onClick={() => { reprocesar(); setMsg(`Se reprocesaron ${pend.length} líneas de venta.`) }}>Reprocesar</button>
        </div>
      )}
      {msg && <div className="note">{msg}</div>}
      <div className="card">
        <div className="filters between">
          <h2 style={{ margin: 0 }}>Productos sin receta</h2>
          <ExportButton onClick={() => exportCsv('Productos sin receta', ['SKU', 'Producto', 'Unidades vendidas', 'Última venta'], filas.map((f) => [f.sku, f.nombre, f.unidades, fmtDate(f.ultima)]))} />
        </div>
        <DataTable rowKey={(f) => f.key} rows={filas} empty="Todos los productos importados tienen receta." columns={[
          { header: 'SKU', render: (f) => f.sku || 'Sin SKU' }, { header: 'Producto', render: (f) => f.nombre },
          { header: 'Unidades vendidas', num: true, render: (f) => fmtNum(f.unidades) }, { header: 'Última venta', render: (f) => fmtDate(f.ultima) },
          { header: 'Receta', render: (f) => (
            <select className="select" value={sel[f.key] ?? ''} onChange={(e) => setSel((s) => ({ ...s, [f.key]: e.target.value }))} aria-label={`Receta para ${f.nombre}`}>
              <option value="">Elegir receta…</option>{rs.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
            </select>) },
          { header: '', render: (f) => <button className="btn small" disabled={!sel[f.key]} onClick={() => asignar(f.key)}>Asignar</button> },
        ]} />
        <p className="muted" style={{ padding: '0 20px 16px' }}>¿La receta no existe? Crearla desde <Link to="/recetas" style={{ color: 'var(--primary)', fontWeight: 700 }}>Recetas</Link> (“Crear receta” en el producto) y volver a reprocesar.</p>
      </div>
    </>
  )
}
