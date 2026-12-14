import { useState } from 'react'
import { ConfirmModal, DataTable, ErrorNote, ExportButton, Field, Modal } from '../../components/ui'
import { exportCsv, fmtDate, fmtNum, today } from '../../lib/format'
import { productosVenta } from '../../data/maestros'
import { recetas } from '../../data/recetas'
import { anularLinea, buscarProducto, confirmar, diasDuplicados, importaciones, lineasVivas, norm } from '../../data/ventas'

const etiqueta = (p: { sku: string; nombre: string }) => `${p.sku || 'Sin SKU'} · ${p.nombre}`

export default function CargaManual() {
  const productos = productosVenta.use()
  const rs = recetas.use()
  const imps = importaciones.use()
  const [fecha, setFecha] = useState(today())
  const [prod, setProd] = useState('')
  const [cant, setCant] = useState('')
  const [error, setError] = useState('')
  const [dup, setDup] = useState<null | { sku: string; nombre: string; cantidad: number }>(null)
  const [anular, setAnular] = useState<null | { impId: string; fecha: string; sku: string; nombre: string }>(null)
  const [q, setQ] = useState(''), [desde, setDesde] = useState(''), [hasta, setHasta] = useState('')

  const encontrar = () => {
    const t = prod.trim()
    const sku = t.includes(' · ') ? t.split(' · ')[0] : t
    return productos.find((p) => p.sku && p.sku === sku) ?? productos.find((p) => norm(p.nombre) === norm(t.includes(' · ') ? t.split(' · ').slice(1).join(' · ') : t))
  }

  function registrar() {
    const p = encontrar(), cantidad = Number(cant)
    if (!p) return setError('No encontré ese producto. Buscalo por nombre o SKU y elegilo de la lista.')
    if (!(cantidad > 0)) return setError('La cantidad debe ser mayor a 0.')
    if (!fecha) return setError('Elegí una fecha.')
    setError('')
    const linea = { sku: p.sku, nombre: p.nombre, cantidad }
    if (diasDuplicados('Carga manual', [{ fecha, ...linea }]).length) return setDup(linea)
    guardar(linea, 'reemplazar')
  }
  function guardar(l: { sku: string; nombre: string; cantidad: number }, modo: 'reemplazar' | 'omitir') {
    confirmar({ origen: 'Carga manual', archivo: 'Carga en pantalla', productos: 1, lineas: [{ fecha, ...l }] }, modo)
    setProd(''); setCant(''); setDup(null)
  }

  const filas = lineasVivas(imps).filter((l) => l.origen === 'Carga manual')
    .filter((l) => `${l.sku} ${l.nombre}`.toLowerCase().includes(q.toLowerCase()) && (!desde || l.fecha >= desde) && (!hasta || l.fecha <= hasta))
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
  const recetaDe = (l: { sku: string; nombre: string; recetaId?: string; version?: number }) => (l.recetaId ? `${rs.find((r) => r.id === l.recetaId)?.nombre} (v${l.version})` : 'Sin receta')

  return (
    <>
      <div className="card card-pad">
        <h2>Carga manual de ventas</h2>
        <p className="muted" style={{ marginTop: 0 }}>Para ventas que no vienen en el Excel del bistró. Genera el mismo egreso por receta.</p>
        <div className="grid" style={{ gridTemplateColumns: '180px 1fr 140px auto', alignItems: 'end' }}>
          <Field label="Fecha"><input className="input" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} /></Field>
          <Field label="Producto (nombre o SKU)">
            <input className="input" list="productos-venta" placeholder="Buscar producto" value={prod} onChange={(e) => setProd(e.target.value)} />
            <datalist id="productos-venta">{productos.map((p) => <option key={p.sku + p.nombre} value={etiqueta(p)} />)}</datalist>
          </Field>
          <Field label="Cantidad"><input className="input" type="number" min={1} value={cant} onChange={(e) => setCant(e.target.value)} /></Field>
          <button className="btn" onClick={registrar}>Registrar</button>
        </div>
        {error && <ErrorNote>{error}</ErrorNote>}
        {prod && encontrar() && !buscarProducto(encontrar()!.sku, encontrar()!.nombre)?.receta && <div className="note" style={{ background: 'var(--warning-light)', color: 'var(--warning)' }}>Este producto no tiene receta: se registra la venta pero no descuenta stock hasta asignarle una.</div>}
      </div>

      <div className="card">
        <div className="filters between">
          <div className="group">
            <input className="input" placeholder="Buscar por nombre o SKU" value={q} onChange={(e) => setQ(e.target.value)} />
            <input className="input" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} aria-label="Desde" />
            <input className="input" type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} aria-label="Hasta" />
          </div>
          <ExportButton onClick={() => exportCsv('Ventas manuales', ['Fecha', 'SKU', 'Producto', 'Cantidad', 'Receta'], filas.map((l) => [fmtDate(l.fecha), l.sku, l.nombre, l.cantidad, recetaDe(l)]))} />
        </div>
        <DataTable rowKey={(l) => l.impId + l.fecha + l.sku + l.nombre} rows={filas} empty="Todavía no hay ventas cargadas a mano." columns={[
          { header: 'Fecha', render: (l) => fmtDate(l.fecha) }, { header: 'SKU', render: (l) => l.sku || '—' }, { header: 'Producto', render: (l) => l.nombre },
          { header: 'Cantidad', num: true, render: (l) => fmtNum(l.cantidad) }, { header: 'Receta usada', render: recetaDe },
          { header: '', render: (l) => <button className="btn danger small" onClick={() => setAnular({ impId: l.impId, fecha: l.fecha, sku: l.sku, nombre: l.nombre })}>Anular</button> },
        ]} />
      </div>

      {dup && (
        <Modal title="Venta ya cargada" onClose={() => setDup(null)}>
          <p>Ya hay una venta manual de <b>{dup.nombre}</b> el {fmtDate(fecha)}. ¿Querés reemplazarla por la nueva (anula la anterior) u omitir esta carga?</p>
          <div className="footer-bar">
            <button className="btn secondary" onClick={() => setDup(null)}>Omitir</button>
            <button className="btn" onClick={() => guardar(dup, 'reemplazar')}>Reemplazar</button>
          </div>
        </Modal>
      )}
      {anular && (
        <ConfirmModal title="Anular venta" confirmLabel="Anular venta" onClose={() => setAnular(null)} onConfirm={() => { anularLinea(anular.impId, anular.fecha, anular.sku, anular.nombre); setAnular(null) }}>
          <p>¿Anular la venta de <b>{anular.nombre}</b> del {fmtDate(anular.fecha)}? Se revierte su egreso de insumos.</p>
        </ConfirmModal>
      )}
    </>
  )
}
