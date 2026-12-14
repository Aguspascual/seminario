import { useState } from 'react'
import { ConfirmModal, DataTable, ErrorNote, ExportButton, Field } from '../../components/ui'
import { exportCsv, fmtDate, fmtNum, today } from '../../lib/format'
import { MOTIVOS_CONSUMO, MOTIVOS_MERMA, anularGrupo, items, movManuales, nombreDe, registrarMovimiento, unidadDe } from '../../data/stock'
import { useStock } from './hooks'

type Tipo = 'Merma o desperdicio' | 'Consumo interno'

export default function Mermas() {
  useStock()
  const manuales = movManuales.use()
  const [fecha, setFecha] = useState(today())
  const [tipo, setTipo] = useState<Tipo>('Merma o desperdicio')
  const opciones = items()
  const [ref, setRef] = useState(opciones[0]?.ref ?? '')
  const [cant, setCant] = useState('')
  const motivos = tipo === 'Merma o desperdicio' ? MOTIVOS_MERMA : MOTIVOS_CONSUMO
  const [motivo, setMotivo] = useState(MOTIVOS_MERMA[0])
  const [error, setError] = useState('')
  const [anular, setAnular] = useState<string | null>(null)

  function registrar() {
    if (!(Number(cant) > 0)) return setError('La cantidad debe ser mayor a 0.')
    if (!fecha) return setError('Elegí una fecha.')
    setError(''); registrarMovimiento({ fecha, tipo, ref, cantidad: -Number(cant), motivo }); setCant('')
  }
  const rows = manuales.filter((m) => !m.anulado && (m.tipo === 'Merma o desperdicio' || m.tipo === 'Consumo interno')).sort((a, b) => b.fecha.localeCompare(a.fecha))

  return (
    <>
      <div className="card card-pad">
        <h2>Mermas y consumo interno</h2>
        <div className="grid" style={{ gridTemplateColumns: '160px 200px 1fr 140px 160px auto', alignItems: 'end' }}>
          <Field label="Fecha"><input className="input" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} /></Field>
          <Field label="Tipo"><select className="select" value={tipo} onChange={(e) => { const t = e.target.value as Tipo; setTipo(t); setMotivo(t === 'Merma o desperdicio' ? MOTIVOS_MERMA[0] : MOTIVOS_CONSUMO[0]) }}><option>Merma o desperdicio</option><option>Consumo interno</option></select></Field>
          <Field label="Insumo"><select className="select" value={ref} onChange={(e) => setRef(e.target.value)}>{opciones.map((o) => <option key={o.ref} value={o.ref}>{o.nombre}</option>)}</select></Field>
          <Field label={`Cantidad (${unidadDe(ref)})`}><input className="input" type="number" min={0} value={cant} onChange={(e) => setCant(e.target.value)} /></Field>
          <Field label="Motivo"><select className="select" value={motivo} onChange={(e) => setMotivo(e.target.value)}>{motivos.map((m) => <option key={m}>{m}</option>)}</select></Field>
          <button className="btn" onClick={registrar}>Registrar</button>
        </div>
        {error && <ErrorNote>{error}</ErrorNote>}
      </div>
      <div className="card">
        <div className="filters between"><h2 style={{ margin: 0 }}>Registros</h2><ExportButton onClick={() => exportCsv('Mermas y consumo interno', ['Fecha', 'Tipo', 'Insumo', 'Cantidad', 'Motivo'], rows.map((m) => [fmtDate(m.fecha), m.tipo, nombreDe(m.ref), -m.cantidad, m.motivo]))} /></div>
        <DataTable rowKey={(m) => m.id} rows={rows} empty="Todavía no hay mermas ni consumos internos." columns={[
          { header: 'Fecha', render: (m) => fmtDate(m.fecha) }, { header: 'Tipo', render: (m) => m.tipo }, { header: 'Insumo', render: (m) => nombreDe(m.ref) },
          { header: 'Cantidad', num: true, render: (m) => `${fmtNum(-m.cantidad, 1)} ${unidadDe(m.ref)}` }, { header: 'Motivo', render: (m) => m.motivo },
          { header: '', render: (m) => <button className="btn danger small" onClick={() => setAnular(m.grupo)}>Anular</button> },
        ]} />
      </div>
      {anular && <ConfirmModal title="Anular registro" confirmLabel="Anular registro" onClose={() => setAnular(null)} onConfirm={() => { anularGrupo(anular); setAnular(null) }}><p>Se devuelve la cantidad al stock.</p></ConfirmModal>}
    </>
  )
}
