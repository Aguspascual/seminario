import { useRef, useState } from 'react'
import { DataTable, ErrorNote, ExportButton, Field } from '../../components/ui'
import { exportCsv, fmtMoney, fmtNum, today } from '../../lib/format'
import { leerArchivo } from '../../lib/parseVentas'
import { ajustes, costoUnit, items } from '../../data/stock'
import { useStock } from './hooks'

export default function Inventario() {
  const { stock } = useStock()
  const [fecha, setFecha] = useState(today())
  const [conteo, setConteo] = useState<Record<string, string>>({})
  const [msg, setMsg] = useState(''), [error, setError] = useState('')
  const file = useRef<HTMLInputElement>(null)

  const rows = items().map((i) => {
    const teorico = stock.get(i.ref) ?? 0
    const contado = conteo[i.ref] === undefined || conteo[i.ref] === '' ? null : Number(conteo[i.ref])
    const dif = contado === null ? 0 : contado - teorico
    return { ...i, teorico, contado, dif, valor: dif * costoUnit(i.ref) }
  })
  const conDif = rows.filter((r) => r.contado !== null && Math.abs(r.dif) > 0.0001)
  const totalDif = conDif.reduce((a, r) => a + r.valor, 0)

  const planilla = () => exportCsv('planilla-inventario', ['Código', 'Insumo', 'Unidad', 'Stock teórico', 'Contado'], rows.map((r) => [r.ref, r.nombre, r.unidad, r.teorico, '']))
  async function cargar(f?: File) {
    if (!f) return
    try {
      const data = await leerArchivo(f)
      const h = data[0].map((c) => String(c).toLowerCase())
      const iC = h.findIndex((x) => x.startsWith('c') && x.includes('digo')), iQ = h.indexOf('contado')
      if (iC < 0 || iQ < 0) throw new Error('La planilla necesita las columnas Código y Contado.')
      const next: Record<string, string> = {}
      data.slice(1).forEach((r) => { if (String(r[iQ] ?? '').trim() !== '') next[String(r[iC])] = String(r[iQ]).replace(',', '.') })
      setConteo(next); setError(''); setMsg(`Se cargaron ${Object.keys(next).length} conteos.`)
    } catch (e) { setError((e as Error).message) }
    if (file.current) file.current.value = ''
  }
  function confirmar() {
    if (!conDif.length) return setError('No hay diferencias para ajustar: cargá lo contado.')
    setError(''); ajustes(fecha, conDif.map((r) => ({ ref: r.ref, cantidad: r.dif })))
    setMsg(`Se crearon ${conDif.length} ajustes por inventario.`); setConteo({})
  }

  return (
    <>
      <div className="card card-pad">
        <h2>Inventario físico</h2>
        <p className="muted" style={{ marginTop: 0 }}>Generá la planilla con el stock teórico, cargá lo contado (a mano o con la planilla completa) y el sistema crea los ajustes por diferencia, valorizados al costo vigente.</p>
        <div className="grid" style={{ gridTemplateColumns: '180px auto auto auto', alignItems: 'end' }}>
          <Field label="Fecha"><input className="input" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} /></Field>
          <button className="btn secondary" onClick={planilla}>Generar planilla</button>
          <button className="btn secondary" onClick={() => file.current?.click()}>Cargar planilla completa</button>
          <input ref={file} type="file" accept=".csv,.xlsx" hidden onChange={(e) => cargar(e.target.files?.[0])} />
        </div>
        {error && <ErrorNote>{error}</ErrorNote>}
        {msg && <div className="note">{msg}</div>}
      </div>
      <div className="card">
        <div className="filters between"><h2 style={{ margin: 0 }}>Conteo</h2><ExportButton onClick={() => exportCsv('Inventario físico', ['Insumo', 'Unidad', 'Stock teórico', 'Contado', 'Diferencia', 'Valor'], rows.map((r) => [r.nombre, r.unidad, r.teorico, r.contado ?? '', r.dif, r.valor]))} /></div>
        <DataTable rowKey={(r) => r.ref} rows={rows} columns={[
          { header: 'Insumo', render: (r) => r.nombre }, { header: 'Stock teórico', num: true, render: (r) => `${fmtNum(r.teorico, 1)} ${r.unidad}` },
          { header: 'Contado', num: true, render: (r) => <input className="input cell-input" type="number" value={conteo[r.ref] ?? ''} onChange={(e) => setConteo((c) => ({ ...c, [r.ref]: e.target.value }))} aria-label={`Contado ${r.nombre}`} /> },
          { header: 'Diferencia', num: true, render: (r) => (r.contado === null ? '—' : `${r.dif > 0 ? '+' : ''}${fmtNum(r.dif, 1)} ${r.unidad}`) },
          { header: 'Valor', num: true, render: (r) => (r.contado === null ? '—' : fmtMoney(r.valor)) },
        ]} />
        <table><tbody><tr className="total-row"><td>{conDif.length} ajustes · diferencia valorizada</td><td className="num">{fmtMoney(totalDif)}</td></tr></tbody></table>
        <div className="footer-bar" style={{ padding: 16 }}><button className="btn" onClick={confirmar}>Confirmar ajustes</button></div>
      </div>
    </>
  )
}
