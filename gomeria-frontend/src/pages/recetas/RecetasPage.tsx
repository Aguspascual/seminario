import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Chip, DataTable, Field, Modal, Tabs } from '../../components/ui'
import { exportCsv, fmtDate, fmtMoney } from '../../lib/format'
import { productosVenta } from '../../data/maestros'
import { costoReceta, recetas, vigente, type Receta } from '../../data/recetas'

const TABS = ['Recetas', 'Sub-recetas'] as const
type Tab = (typeof TABS)[number]
const UNIDADES_RINDE = ['L', 'kg', 'u']

export default function RecetasPage() {
  const [tab, setTab] = useState<Tab>('Recetas')
  const [q, setQ] = useState('')
  const [estado, setEstado] = useState('Todos')
  const [modal, setModal] = useState(false)
  const nav = useNavigate()
  const rs = recetas.use()
  const productos = productosVenta.use()

  // filas del listado: productos de venta con (o sin) receta, o sub-recetas
  type Row = { key: string; sku: string; nombre: string; receta?: Receta }
  const rows: Row[] = (tab === 'Recetas'
    ? productos.map((p) => ({ key: p.sku || p.nombre, sku: p.sku, nombre: p.nombre, receta: rs.find((r) => r.id === p.receta) }))
    : rs.filter((r) => r.tipo === 'Sub-receta').map((r) => ({ key: r.id, sku: '', nombre: r.nombre, receta: r }))
  ).filter((r) => `${r.sku} ${r.nombre}`.toLowerCase().includes(q.toLowerCase()) && (estado === 'Todos' || (estado === 'Con receta') === !!r.receta))

  function crearParaProducto(sku: string, nombre: string) {
    const id = `rec-${Date.now()}`
    recetas.set((s) => [...s, { id, tipo: 'Plato', sku, nombre, rinde: 1, rindeUnidad: 'porción', versiones: [{ numero: 1, desde: new Date().toISOString().slice(0, 10), lineas: [] }] }])
    productosVenta.set((s) => s.map((p) => (p.sku === sku && p.nombre === nombre ? { ...p, receta: id } : p)))
    nav(`/recetas/${id}`)
  }

  const cols = [
    ...(tab === 'Recetas' ? [{ header: 'SKU', render: (r: Row) => r.sku || '—' }] : []),
    { header: tab === 'Recetas' ? 'Producto' : 'Sub-receta', render: (r: Row) => r.nombre },
    ...(tab === 'Sub-recetas' ? [{ header: 'Rinde', render: (r: Row) => `${r.receta!.rinde} ${r.receta!.rindeUnidad}` }] : []),
    { header: 'Versión vigente', render: (r: Row) => (r.receta ? `Versión ${vigente(r.receta).numero}` : 'Sin versión') },
    { header: 'Vigente desde', render: (r: Row) => (r.receta ? fmtDate(vigente(r.receta).desde) : 'Sin fecha') },
    { header: 'Costo calculado', num: true, render: (r: Row) => (r.receta ? fmtMoney(costoReceta(r.receta, vigente(r.receta))) : 'Sin costo') },
    { header: 'Estado', render: (r: Row) => <Chip tone={r.receta ? 'success' : 'warning'}>{r.receta ? 'Con receta' : 'Sin receta'}</Chip> },
    { header: '', render: (r: Row) => (r.receta
        ? <button className="btn secondary small" onClick={() => nav(`/recetas/${r.receta!.id}`)}>Abrir</button>
        : <button className="btn small" onClick={() => crearParaProducto(r.sku, r.nombre)}>Crear receta</button>) },
  ]

  return (
    <>
      <Tabs tabs={TABS} value={tab} onChange={setTab} />
      <div className="card">
        <div className="filters" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <input className="input" placeholder={tab === 'Recetas' ? 'Buscar por SKU o producto' : 'Buscar sub-receta'} value={q} onChange={(e) => setQ(e.target.value)} />
            <select className="select" value={estado} onChange={(e) => setEstado(e.target.value)}>
              {['Todos', 'Con receta', 'Sin receta'].map((o) => <option key={o} value={o}>Estado: {o}</option>)}
            </select>
          </div>
          <div className="actions">
            <button className="btn secondary" onClick={() => exportCsv(tab, cols.slice(0, -1).map((c) => c.header), rows.map((r) => [r.sku, r.nombre, r.receta ? `Versión ${vigente(r.receta).numero}` : 'Sin versión', r.receta ? fmtDate(vigente(r.receta).desde) : '', r.receta ? costoReceta(r.receta, vigente(r.receta)) : '', r.receta ? 'Con receta' : 'Sin receta'].slice(0, cols.length - 1)))}>Exportar a Excel</button>
            <button className="btn" onClick={() => setModal(true)}>{tab === 'Recetas' ? 'Nueva receta' : 'Nueva sub-receta'}</button>
          </div>
        </div>
        <DataTable columns={cols} rows={rows} rowKey={(r) => r.key} />
      </div>
      {modal && <NuevaModal tab={tab} onClose={() => setModal(false)} onCreate={(id) => nav(`/recetas/${id}`)} />}
    </>
  )
}

function NuevaModal({ tab, onClose, onCreate }: { tab: Tab; onClose: () => void; onCreate: (id: string) => void }) {
  const [sku, setSku] = useState('')
  const [nombre, setNombre] = useState('')
  const [rinde, setRinde] = useState('1')
  const [unidad, setUnidad] = useState('L')
  const [err, setErr] = useState('')
  const esSub = tab === 'Sub-recetas'

  function save() {
    if (!nombre.trim()) return setErr('El nombre es obligatorio')
    if (esSub && !(Number(rinde) > 0)) return setErr('El rendimiento debe ser mayor a 0')
    const id = esSub ? `sub-${Date.now()}` : `rec-${Date.now()}`
    recetas.set((s) => [...s, { id, tipo: esSub ? 'Sub-receta' : 'Plato', sku: sku.trim(), nombre: nombre.trim(), rinde: esSub ? Number(rinde) : 1, rindeUnidad: esSub ? unidad : 'porción', versiones: [{ numero: 1, desde: new Date().toISOString().slice(0, 10), lineas: [] }] }])
    if (!esSub) productosVenta.set((s) => (s.some((p) => p.sku && p.sku === sku.trim()) ? s.map((p) => (p.sku === sku.trim() ? { ...p, receta: id } : p)) : [...s, { sku: sku.trim(), nombre: nombre.trim(), receta: id }]))
    onCreate(id)
  }

  return (
    <Modal title={esSub ? 'Nueva sub-receta' : 'Nueva receta'} onClose={onClose}>
      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
        {!esSub && <Field label="SKU" hint="Si ya existe, se asocia al producto"><input className="input" value={sku} onChange={(e) => setSku(e.target.value)} /></Field>}
        <Field label="Nombre *" error={err}><input className={`input ${err ? 'invalid' : ''}`} value={nombre} onChange={(e) => setNombre(e.target.value)} /></Field>
        {esSub && <>
          <Field label="Rinde *"><input className="input" type="number" value={rinde} onChange={(e) => setRinde(e.target.value)} /></Field>
          <Field label="Unidad *"><select className="select" value={unidad} onChange={(e) => setUnidad(e.target.value)}>{UNIDADES_RINDE.map((u) => <option key={u}>{u}</option>)}</select></Field>
        </>}
      </div>
      <div className="footer-bar"><button className="btn secondary" onClick={onClose}>Cancelar</button><button className="btn" onClick={save}>Guardar</button></div>
    </Modal>
  )
}
