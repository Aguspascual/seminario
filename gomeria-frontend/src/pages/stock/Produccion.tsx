import { useState } from 'react'
import { ConfirmModal, DataTable, ErrorNote, Field } from '../../components/ui'
import { fmtDate, fmtNum, today } from '../../lib/format'
import { recetas } from '../../data/recetas'
import { anularGrupo, consumoProduccion, movManuales, nombreDe, registrarProduccion, unidadDe } from '../../data/stock'

export default function Produccion() {
  const subs = recetas.use().filter((r) => r.tipo === 'Sub-receta')
  const manuales = movManuales.use()
  const [fecha, setFecha] = useState(today())
  const [id, setId] = useState(subs[0]?.id ?? '')
  const [cant, setCant] = useState('')
  const [error, setError] = useState('')
  const [anular, setAnular] = useState<string | null>(null)
  const s = subs.find((x) => x.id === id)
  const prev = s && Number(cant) > 0 ? consumoProduccion(s, Number(cant)) : []

  function registrar() {
    if (!s) return setError('Elegí una sub-receta.')
    if (!(Number(cant) > 0)) return setError('La cantidad producida debe ser mayor a 0.')
    if (!s || !fecha) return setError('Elegí una fecha.')
    setError(''); registrarProduccion(fecha, s, Number(cant)); setCant('')
  }
  const prods = manuales.filter((m) => m.tipo === 'Producción de sub-receta' && m.id.endsWith('-out')).sort((a, b) => b.fecha.localeCompare(a.fecha))

  return (
    <>
      <div className="card card-pad">
        <h2>Producción de sub-receta</h2>
        <p className="muted" style={{ marginTop: 0 }}>Consume los insumos de la receta y suma stock del elaborado (salsas, masas, fondos).</p>
        <div className="grid" style={{ gridTemplateColumns: '180px 1fr 200px auto', alignItems: 'end' }}>
          <Field label="Fecha"><input className="input" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} /></Field>
          <Field label="Sub-receta"><select className="select" value={id} onChange={(e) => setId(e.target.value)}>{subs.map((r) => <option key={r.id} value={r.id}>{r.nombre} (rinde {r.rinde} {r.rindeUnidad})</option>)}</select></Field>
          <Field label={`Cantidad producida${s ? ` (${s.rindeUnidad})` : ''}`}><input className="input" type="number" min={0} value={cant} onChange={(e) => setCant(e.target.value)} /></Field>
          <button className="btn" onClick={registrar}>Registrar</button>
        </div>
        {error && <ErrorNote>{error}</ErrorNote>}
        {prev.length > 0 && <div className="note">Consume: {prev.map((p) => `${fmtNum(p.cantidad, 1)} ${unidadDe(p.ref)} de ${nombreDe(p.ref)}`).join(' · ')}</div>}
      </div>
      <div className="card">
        <div className="filters"><h2 style={{ margin: 0 }}>Producciones registradas</h2></div>
        <DataTable rowKey={(m) => m.id} rows={prods} empty="Todavía no hay producciones." columns={[
          { header: 'Fecha', render: (m) => fmtDate(m.fecha) }, { header: 'Sub-receta', render: (m) => nombreDe(m.ref) }, { header: 'Producido', render: (m) => m.motivo },
          { header: '', render: (m) => <button className="btn danger small" onClick={() => setAnular(m.grupo)}>Anular</button> },
        ]} />
      </div>
      {anular && <ConfirmModal title="Anular producción" confirmLabel="Anular producción" onClose={() => setAnular(null)} onConfirm={() => { anularGrupo(anular); setAnular(null) }}><p>Se revierten el ingreso del elaborado y el consumo de insumos.</p></ConfirmModal>}
    </>
  )
}
