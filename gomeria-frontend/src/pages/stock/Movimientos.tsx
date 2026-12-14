import { useState } from 'react'
import { DataTable, ExportButton, FilterBar } from '../../components/ui'
import { exportCsv, fmtDate, fmtMoney, fmtNum } from '../../lib/format'
import { costoUnit, nombreDe, unidadDe, type TipoMov } from '../../data/stock'
import { useStock } from './hooks'

const TIPOS: TipoMov[] = ['Ingreso por compra', 'Egreso por venta', 'Producción de sub-receta', 'Merma o desperdicio', 'Consumo interno', 'Ajuste por inventario']

export default function Movimientos() {
  const { movs } = useStock()
  const [q, setQ] = useState(''), [tipo, setTipo] = useState(''), [desde, setDesde] = useState(''), [hasta, setHasta] = useState('')
  const rows = movs.filter((m) => nombreDe(m.ref).toLowerCase().includes(q.toLowerCase()) && (!tipo || m.tipo === tipo) && (!desde || m.fecha >= desde) && (!hasta || m.fecha <= hasta))
  return (
    <div className="card">
      <FilterBar
        filters={<>
          <input className="input" placeholder="Buscar insumo" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="select" value={tipo} onChange={(e) => setTipo(e.target.value)} aria-label="Tipo"><option value="">Tipo: Todos</option>{TIPOS.map((t) => <option key={t}>{t}</option>)}</select>
          <input className="input" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} aria-label="Desde" />
          <input className="input" type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} aria-label="Hasta" />
        </>}
        actions={<ExportButton onClick={() => exportCsv('Movimientos de stock', ['Fecha', 'Tipo', 'Insumo', 'Cantidad', 'Unidad', 'Costo', 'Detalle', 'Usuario'], rows.map((m) => [fmtDate(m.fecha), m.tipo, nombreDe(m.ref), m.cantidad, unidadDe(m.ref), m.cantidad * costoUnit(m.ref), m.motivo || m.doc, m.usuario]))} />}
      />
      <DataTable rowKey={(m) => m.id} rows={rows} empty="Sin movimientos" columns={[
        { header: 'Fecha', render: (m) => fmtDate(m.fecha) }, { header: 'Tipo', render: (m) => m.tipo }, { header: 'Insumo', render: (m) => nombreDe(m.ref) },
        { header: 'Cantidad', num: true, render: (m) => `${m.cantidad > 0 ? '+' : ''}${fmtNum(m.cantidad, 1)} ${unidadDe(m.ref)}` },
        { header: 'Costo', num: true, render: (m) => fmtMoney(m.cantidad * costoUnit(m.ref)) },
        { header: 'Detalle', render: (m) => [m.doc, m.motivo].filter(Boolean).join(' · ') || '—' }, { header: 'Usuario', render: (m) => m.usuario },
      ]} />
    </div>
  )
}
