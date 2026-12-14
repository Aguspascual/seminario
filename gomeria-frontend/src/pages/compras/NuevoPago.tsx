import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Chip, Field } from '../../components/ui'
import { fmtDate, fmtMoney, round2, today } from '../../lib/format'
import { comprobantes, mediosDePago, nombreComprobante, proveedoresActivos, registrarPago, saldoDe } from '../../data/compras'

export default function NuevoPago() {
  const nav = useNavigate()
  const cs = comprobantes.use()
  const provs = proveedoresActivos()
  const [proveedor, setProveedor] = useState(provs[0] ?? '')
  const [fecha, setFecha] = useState(today())
  const [medio, setMedio] = useState(mediosDePago()[0])
  const [sel, setSel] = useState<Record<string, string>>({}) // id -> importe a pagar ('' = no se paga)
  const [error, setError] = useState('')

  const pendientes = cs.filter((c) => c.proveedor === proveedor && saldoDe(c) > 0).sort((a, b) => a.vencimiento.localeCompare(b.vencimiento))
  const saldoProv = pendientes.reduce((a, c) => a + saldoDe(c), 0)
  const importe = (id: string) => Number(sel[id]) || 0
  const total = round2(pendientes.reduce((a, c) => a + importe(c.id), 0))

  function toggle(id: string, saldo: number, on: boolean) {
    setSel((s) => ({ ...s, [id]: on ? String(saldo) : '' }))
  }
  function registrar() {
    const imps = pendientes.filter((c) => importe(c.id) > 0)
    if (!imps.length) return setError('Seleccioná al menos un comprobante e ingresá un importe a pagar.')
    const exceso = imps.find((c) => importe(c.id) > saldoDe(c) + 0.001)
    if (exceso) return setError(`El importe de ${nombreComprobante(exceso)} supera su saldo.`)
    registrarPago({ id: `p-${Date.now()}`, fecha, proveedor, medio, importe: total, imputaciones: imps.map((c) => ({ comprobanteId: c.id, importe: importe(c.id) })) })
    nav('/compras', { state: { tab: 'Pagos' } })
  }

  return (
    <>
      <button className="back" onClick={() => nav('/compras')}>← Volver a compras</button>
      <div className="page-head"><div><h1>Registrar pago</h1><p className="muted" style={{ margin: '4px 0 0' }}>Cuenta Proveedores: solo cancela compras ya cargadas.</p></div></div>

      <div className="card card-pad">
        <div className="grid">
          <Field label="Proveedor"><select className="select" value={proveedor} onChange={(e) => { setProveedor(e.target.value); setSel({}) }}>{provs.map((p) => <option key={p}>{p}</option>)}</select></Field>
          <Field label="Fecha"><input className="input" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} /></Field>
          <Field label="Medio de pago" hint="El pago genera el egreso en la caja o el banco elegido"><select className="select" value={medio} onChange={(e) => setMedio(e.target.value)}>{mediosDePago().map((m) => <option key={m}>{m}</option>)}</select></Field>
          <Field label="Saldo del proveedor"><input className="input" value={fmtMoney(saldoProv)} disabled /></Field>
        </div>
      </div>

      <div className="card">
        <div className="filters"><h2 style={{ margin: 0 }}>Comprobantes con saldo</h2></div>
        {pendientes.length === 0 ? <div className="empty">{proveedor} no tiene deuda pendiente. No se pueden registrar pagos sin comprobantes con saldo.</div> : (
          <div className="table-wrap"><table>
            <thead><tr><th>Pagar</th><th>Comprobante</th><th>Fecha</th><th>Vence</th><th className="num">Saldo</th><th className="num">A pagar</th><th>Se cancela</th></tr></thead>
            <tbody>
              {pendientes.map((c) => {
                const s = saldoDe(c), v = importe(c.id)
                return (
                  <tr key={c.id}>
                    <td><input type="checkbox" checked={v > 0} onChange={(e) => toggle(c.id, s, e.target.checked)} aria-label={`Pagar ${nombreComprobante(c)}`} /></td>
                    <td>{nombreComprobante(c)}</td><td>{fmtDate(c.fecha)}</td><td>{fmtDate(c.vencimiento)}</td><td className="num">{fmtMoney(s)}</td>
                    <td className="num"><input className="input cell-input" type="number" min={0} max={s} value={sel[c.id] ?? ''} placeholder="0" onChange={(e) => setSel((x) => ({ ...x, [c.id]: e.target.value }))} aria-label="Importe a pagar" /></td>
                    <td>{v <= 0 ? '—' : v >= s ? <Chip tone="success">Total</Chip> : <Chip tone="info">Parcial</Chip>}</td>
                  </tr>
                )
              })}
              <tr className="total-row"><td colSpan={5}>Total a pagar</td><td className="num">{fmtMoney(total)}</td><td>Saldo restante: {fmtMoney(saldoProv - total)}</td></tr>
            </tbody>
          </table></div>
        )}
        {error && <div className="note" style={{ margin: 16, background: '#fbe4e1', color: 'var(--error)' }}>{error}</div>}
      </div>
      <div className="footer-bar"><button className="btn secondary" onClick={() => nav('/compras')}>Cancelar</button><button className="btn" onClick={registrar} disabled={pendientes.length === 0}>Registrar pago</button></div>
    </>
  )
}
