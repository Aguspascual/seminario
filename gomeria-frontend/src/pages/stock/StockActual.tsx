import { useState } from 'react'
import { Chip, DataTable, ExportButton, FilterBar } from '../../components/ui'
import { exportCsv, fmtMoney, fmtNum } from '../../lib/format'
import { costoUnit, items } from '../../data/stock'
import { useStock } from './hooks'

export default function StockActual() {
  const { stock } = useStock()
  const [q, setQ] = useState(''), [rubro, setRubro] = useState(''), [estado, setEstado] = useState('')
  const todos = items().map((i) => {
    const s = stock.get(i.ref) ?? 0
    const e = s < 0 ? 'Negativo' : i.minimo && s < i.minimo ? 'Bajo mínimo' : 'Normal'
    return { ...i, stock: s, costo: costoUnit(i.ref), valor: s * costoUnit(i.ref), estado: e }
  })
  const rubros = [...new Set(todos.map((i) => i.rubro))]
  const rows = todos.filter((i) => i.nombre.toLowerCase().includes(q.toLowerCase()) && (!rubro || i.rubro === rubro) && (!estado || i.estado === estado))
  const total = rows.reduce((a, r) => a + r.valor, 0)
  const tone = (e: string) => (e === 'Negativo' ? 'error' : e === 'Bajo mínimo' ? 'warning' : 'success') as 'error'

  return (
    <div className="card">
      <FilterBar
        filters={<>
          <input className="input" placeholder="Buscar insumo" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="select" value={rubro} onChange={(e) => setRubro(e.target.value)} aria-label="Rubro"><option value="">Rubro: Todos</option>{rubros.map((r) => <option key={r}>{r}</option>)}</select>
          <select className="select" value={estado} onChange={(e) => setEstado(e.target.value)} aria-label="Estado"><option value="">Estado: Todos</option>{['Normal', 'Bajo mínimo', 'Negativo'].map((r) => <option key={r}>{r}</option>)}</select>
        </>}
        actions={<ExportButton onClick={() => exportCsv('Stock valorizado', ['Insumo', 'Rubro', 'Stock', 'Unidad', 'Stock mínimo', 'Costo unitario', 'Valor', 'Estado'], rows.map((r) => [r.nombre, r.rubro, r.stock, r.unidad, r.minimo, r.costo, r.valor, r.estado]))} />}
      />
      <DataTable rowKey={(r) => r.ref} rows={rows} columns={[
        { header: 'Insumo', render: (r) => r.nombre }, { header: 'Rubro', render: (r) => r.rubro },
        { header: 'Stock', num: true, render: (r) => `${fmtNum(r.stock, 1)} ${r.unidad}` },
        { header: 'Stock mínimo', num: true, render: (r) => (r.minimo ? `${fmtNum(r.minimo)} ${r.unidad}` : '—') },
        { header: 'Costo unitario', num: true, render: (r) => fmtMoney(r.costo) }, { header: 'Valor', num: true, render: (r) => fmtMoney(r.valor) },
        { header: 'Estado', render: (r) => <Chip tone={tone(r.estado)}>{r.estado}</Chip> },
      ]} />
      <table><tbody><tr className="total-row"><td>Total valorizado al último costo</td><td className="num">{fmtMoney(total)}</td></tr></tbody></table>
      <p className="muted" style={{ padding: '12px 20px' }}>Un solo depósito. Se permite stock negativo (las ventas pueden cargarse antes que la compra) y queda señalado.</p>
    </div>
  )
}
