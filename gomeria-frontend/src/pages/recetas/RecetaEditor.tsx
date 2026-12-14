import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Chip, DataTable, Field } from '../../components/ui'
import { exportCsv, fmtDate, fmtMoney, fmtNum, today } from '../../lib/format'
import { insumos } from '../../data/maestros'
import { bruta, costoReceta, costoUnit, nombreDe, recetas, unidadDe, vigente, type Linea, type Receta } from '../../data/recetas'

export default function RecetaEditor() {
  const { id } = useParams()
  const rs = recetas.use()
  const receta = rs.find((r) => r.id === id)
  if (!receta) return <div className="card card-pad">Receta no encontrada.</div>
  return <Editor key={receta.id + vigente(receta).numero} receta={receta} />
}

function Editor({ receta }: { receta: Receta }) {
  const nav = useNavigate()
  const rs = recetas.use()
  const v = vigente(receta)
  const esSub = receta.tipo === 'Sub-receta'
  const [lineas, setLineas] = useState<Linea[]>(v.lineas)
  const [rinde, setRinde] = useState(String(receta.rinde))
  const [rindeUnidad, setRindeUnidad] = useState(receta.rindeUnidad)
  const [desde, setDesde] = useState(v.desde)
  const [nuevo, setNuevo] = useState('')
  const [error, setError] = useState('')

  const draft: Receta = { ...receta, rinde: esSub ? Number(rinde) || 0 : receta.rinde, rindeUnidad }
  const total = costoReceta(draft, { ...v, lineas })
  const upd = (i: number, patch: Partial<Linea>) => setLineas((ls) => ls.map((l, k) => (k === i ? { ...l, ...patch } : l)))

  const opciones = [
    ...insumos.get().filter((i) => i.activo).map((i) => ({ id: i.codigo, label: i.nombre })),
    ...rs.filter((r) => r.tipo === 'Sub-receta' && r.id !== receta.id).map((r) => ({ id: r.id, label: `${r.nombre} (sub-receta)` })),
  ]

  function validar() {
    if (!lineas.length) return setError('Agregá al menos un renglón.'), false
    if (lineas.some((l) => !(l.neta > 0))) return setError('Todas las cantidades netas deben ser mayores a 0.'), false
    if (lineas.some((l) => l.merma < 0 || l.merma >= 100)) return setError('El % de merma debe estar entre 0 y 99.'), false
    if (esSub && !(draft.rinde > 0)) return setError('El rendimiento debe ser mayor a 0.'), false
    setError(''); return true
  }
  const guardar = () => validar() && (recetas.set((s) => s.map((r) => (r.id !== receta.id ? r : { ...draft, versiones: r.versiones.map((x) => (x.numero === v.numero ? { ...x, desde, lineas } : x)) }))), nav('/recetas'))
  const nuevaVersion = () => {
    if (!validar()) return
    const hoy = today()
    const cierre = new Date(new Date(hoy).getTime() - 86400000).toISOString().slice(0, 10)
    recetas.set((s) => s.map((r) => (r.id !== receta.id ? r : { ...draft, versiones: [...r.versiones.map((x) => (x.numero === v.numero ? { ...x, hasta: cierre } : x)), { numero: v.numero + 1, desde: hoy, lineas }] })))
  }
  const duplicar = () => {
    const nid = `${esSub ? 'sub' : 'rec'}-${Date.now()}`
    recetas.set((s) => [...s, { ...draft, id: nid, sku: '', nombre: `${receta.nombre} (copia)`, versiones: [{ numero: 1, desde: today(), lineas }] }])
    nav(`/recetas/${nid}`)
  }

  return (
    <>
      <button className="back" onClick={() => nav('/recetas')}>← Volver a recetas</button>
      <div className="page-head">
        <div>
          <h1>{receta.nombre}</h1>
          <p className="muted" style={{ margin: '4px 0 0' }}>
            {esSub ? 'Sub-receta' : `SKU ${receta.sku || '—'}`} · Versión {v.numero} · vigente desde {fmtDate(v.desde)}{esSub ? ` · Rinde ${receta.rinde} ${receta.rindeUnidad}` : ''}
          </p>
        </div>
        <div className="actions">
          <button className="btn secondary" onClick={duplicar}>Duplicar</button>
          <button className="btn secondary" onClick={nuevaVersion}>Guardar como nueva versión</button>
        </div>
      </div>

      <div className="card card-pad">
        <div className="grid">
          <Field label="Tipo"><input className="input" value={receta.tipo} disabled /></Field>
          {esSub ? <>
            <Field label="Rinde *"><input className="input" type="number" value={rinde} onChange={(e) => setRinde(e.target.value)} /></Field>
            <Field label="Unidad del producto elaborado *"><select className="select" value={rindeUnidad} onChange={(e) => setRindeUnidad(e.target.value)}>{['L', 'kg', 'u'].map((u) => <option key={u}>{u}</option>)}</select></Field>
          </> : <Field label="Rinde"><input className="input" value={`${receta.rinde} ${receta.rindeUnidad}`} disabled /></Field>}
          <Field label="Vigente desde"><input className="input" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></Field>
        </div>
      </div>

      <div className="card">
        <div className="filters" style={{ justifyContent: 'space-between' }}>
          <h2 style={{ margin: 0 }}>Renglones</h2>
          <button className="btn secondary" onClick={() => exportCsv(receta.nombre, ['Insumo', 'Cantidad neta', 'Unidad', '% merma', 'Cantidad bruta', 'Costo unitario', 'Costo'], lineas.map((l) => [nombreDe(l.ref), l.neta, unidadDe(l.ref), l.merma, bruta(l), costoUnit(l.ref), bruta(l) * costoUnit(l.ref)]))}>Exportar a Excel</button>
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Insumo o sub-receta</th><th className="num">Cantidad neta</th><th>Unidad</th><th className="num">% merma</th><th className="num">Cantidad bruta</th><th className="num">Costo unitario</th><th className="num">Costo</th><th /></tr></thead>
            <tbody>
              {lineas.map((l, i) => (
                <tr key={i}>
                  <td>{nombreDe(l.ref)}{l.ref.startsWith('sub-') ? ' (sub-receta)' : ''}</td>
                  <td className="num"><input className="input cell-input" type="number" min={0} value={l.neta} onChange={(e) => upd(i, { neta: Number(e.target.value) })} aria-label="Cantidad neta" /></td>
                  <td>{unidadDe(l.ref)}</td>
                  <td className="num"><input className="input cell-input" style={{ width: 70 }} type="number" min={0} max={99} value={l.merma} onChange={(e) => upd(i, { merma: Number(e.target.value) })} aria-label="% merma" /></td>
                  <td className="num">{fmtNum(bruta(l), 1)}</td>
                  <td className="num">{fmtMoney(costoUnit(l.ref))}</td>
                  <td className="num">{fmtMoney(bruta(l) * costoUnit(l.ref))}</td>
                  <td><button className="btn danger small" onClick={() => setLineas((ls) => ls.filter((_, k) => k !== i))} aria-label="Quitar renglón">Quitar</button></td>
                </tr>
              ))}
              <tr>
                <td colSpan={8}>
                  <select className="select" value={nuevo} onChange={(e) => { if (e.target.value) { setLineas((ls) => [...ls, { ref: e.target.value, neta: 0, merma: 0 }]); setNuevo('') } }}>
                    <option value="">+ Agregar insumo o sub-receta</option>
                    {opciones.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                  </select>
                </td>
              </tr>
              <tr className="total-row"><td colSpan={6}>Costo {esSub ? 'de la sub-receta' : 'de la receta'}</td><td className="num">{fmtMoney(total)}</td><td /></tr>
            </tbody>
          </table>
        </div>
        <p className="muted" style={{ padding: '0 20px 12px' }}>Cantidad bruta = cantidad neta ÷ (1 − % merma). El costo se calcula con el último costo de cada insumo.</p>
        {error && <div className="note" style={{ margin: '0 20px 16px', background: '#fbe4e1', color: 'var(--error)' }}>{error}</div>}
      </div>

      <div className="footer-bar">
        <button className="btn secondary" onClick={() => nav('/recetas')}>Cancelar</button>
        <button className="btn" onClick={guardar}>Guardar</button>
      </div>

      <div className="card">
        <div className="filters"><h2 style={{ margin: 0 }}>Versiones</h2></div>
        <DataTable rowKey={(x) => String(x.numero)} rows={[...receta.versiones].reverse()} columns={[
          { header: 'Versión', render: (x) => `Versión ${x.numero}` },
          { header: 'Vigente desde', render: (x) => fmtDate(x.desde) },
          { header: 'Vigente hasta', render: (x) => (x.hasta ? fmtDate(x.hasta) : <Chip tone="success">Vigente</Chip>) },
          { header: 'Costo de la receta', num: true, render: (x) => fmtMoney(costoReceta(receta, x)) },
        ]} />
      </div>
    </>
  )
}
