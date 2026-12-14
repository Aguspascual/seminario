import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Chip, DataTable, Modal, Tabs } from '../../components/ui'
import { exportCsv, fmtDate, fmtMoney } from '../../lib/format'
import { anularComprobante, anularPago, comprobantes, estadoPago, marcarSinFactura, nombreComprobante, pagos, proveedoresActivos, saldoDe, TIPOS, mediosDePago, type Comprobante, type Pago } from '../../data/compras'

const TABS = ['Comprobantes', 'Pagos', 'Cuenta corriente'] as const
type Tab = (typeof TABS)[number]
const tone = (e: string) => (e === 'Pagado' ? 'success' : e === 'Pendiente' ? 'warning' : e === 'Pago parcial' ? 'info' : e === 'Anulado' ? 'error' : 'neutral') as 'success'

export default function ComprasPage() {
  const loc = useLocation()
  const [tab, setTab] = useState<Tab>((loc.state as { tab?: Tab } | null)?.tab ?? 'Comprobantes')
  return (
    <>
      <Tabs tabs={TABS} value={tab} onChange={setTab} />
      {tab === 'Comprobantes' && <Comprobantes />}
      {tab === 'Pagos' && <Pagos />}
      {tab === 'Cuenta corriente' && <CuentaCorriente />}
    </>
  )
}

const mes = (iso: string) => iso.slice(0, 7)

function Comprobantes() {
  const nav = useNavigate()
  const cs = comprobantes.use(); pagos.use()
  const [prov, setProv] = useState(''), [tipo, setTipo] = useState(''), [periodo, setPeriodo] = useState(''), [est, setEst] = useState('')
  const [anular, setAnular] = useState<Comprobante | null>(null)
  const rows = cs.filter((c) => (!prov || c.proveedor === prov) && (!tipo || c.tipo === tipo) && (!periodo || mes(c.fecha) === periodo) && (!est || estadoPago(c) === est))
  return (
    <div className="card">
      <div className="filters" style={{ justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <select className="select" value={prov} onChange={(e) => setProv(e.target.value)} aria-label="Proveedor"><option value="">Proveedor: Todos</option>{proveedoresActivos().map((p) => <option key={p}>{p}</option>)}</select>
          <select className="select" value={tipo} onChange={(e) => setTipo(e.target.value)} aria-label="Tipo"><option value="">Tipo: Todos</option>{TIPOS.map((p) => <option key={p}>{p}</option>)}</select>
          <input className="input" type="month" value={periodo} onChange={(e) => setPeriodo(e.target.value)} aria-label="Período" />
          <select className="select" value={est} onChange={(e) => setEst(e.target.value)} aria-label="Estado de pago"><option value="">Estado de pago: Todos</option>{['Borrador', 'Pendiente', 'Pago parcial', 'Pagado', 'Facturado', 'Anulado'].map((p) => <option key={p}>{p}</option>)}</select>
        </div>
        <div className="actions">
          <button className="btn secondary" onClick={() => exportCsv('Comprobantes', ['Fecha', 'Proveedor', 'Tipo', 'Número', 'Total', 'Saldo', 'Vencimiento', 'Estado de pago'], rows.map((c) => [fmtDate(c.fecha), c.proveedor, c.tipo, c.numero, c.total, saldoDe(c), fmtDate(c.vencimiento), estadoPago(c)]))}>Exportar a Excel</button>
          <button className="btn" onClick={() => nav('/compras/nuevo')}>Nuevo comprobante</button>
        </div>
      </div>
      <DataTable rowKey={(c) => c.id} rows={rows} columns={[
        { header: 'Fecha', render: (c) => fmtDate(c.fecha) }, { header: 'Proveedor', render: (c) => c.proveedor },
        { header: 'Tipo', render: (c) => <>{c.tipo}{c.sinFactura && <> <Chip tone="neutral">sin factura</Chip></>}{c.remitoId && <> <Chip tone="info">Vinculado a un remito</Chip></>}</> },
        { header: 'Número', render: (c) => c.numero }, { header: 'Total', num: true, render: (c) => fmtMoney(c.total) },
        { header: 'Saldo', num: true, render: (c) => fmtMoney(saldoDe(c)) }, { header: 'Vencimiento', render: (c) => fmtDate(c.vencimiento) },
        { header: 'Estado de pago', render: (c) => <Chip tone={tone(estadoPago(c))}>{estadoPago(c)}</Chip> },
        { header: '', render: (c) => (
          <div className="actions">
            {c.tipo === 'Remito' && c.estado === 'Confirmado' && !c.sinFactura && !c.facturaId && <button className="btn secondary small" onClick={() => marcarSinFactura(c.id)}>Marcar sin factura</button>}
            {c.estado !== 'Anulado' && <button className="btn danger small" onClick={() => setAnular(c)}>Anular</button>}
          </div>) },
      ]} />
      {anular && (
        <Modal title="Anular comprobante" onClose={() => setAnular(null)}>
          <p>¿Anular <b>{nombreComprobante(anular)}</b> de {anular.proveedor} por {fmtMoney(anular.total)}? Se revierte la deuda y el ingreso de stock.</p>
          <div className="footer-bar"><button className="btn secondary" onClick={() => setAnular(null)}>Cancelar</button><button className="btn danger" onClick={() => { anularComprobante(anular.id); setAnular(null) }}>Anular comprobante</button></div>
        </Modal>
      )}
    </div>
  )
}

function Pagos() {
  const nav = useNavigate()
  const ps = pagos.use(); const cs = comprobantes.use()
  const [prov, setProv] = useState(''), [medio, setMedio] = useState(''), [periodo, setPeriodo] = useState('')
  const [anular, setAnular] = useState<Pago | null>(null)
  const rows = ps.filter((p) => (!prov || p.proveedor === prov) && (!medio || p.medio === medio) && (!periodo || mes(p.fecha) === periodo))
  const detalle = (p: Pago) => p.imputaciones.map((i) => { const c = cs.find((x) => x.id === i.comprobanteId); return c ? nombreComprobante(c) : i.comprobanteId }).join(', ')
  return (
    <div className="card">
      <div className="filters" style={{ justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <select className="select" value={prov} onChange={(e) => setProv(e.target.value)} aria-label="Proveedor"><option value="">Proveedor: Todos</option>{proveedoresActivos().map((p) => <option key={p}>{p}</option>)}</select>
          <select className="select" value={medio} onChange={(e) => setMedio(e.target.value)} aria-label="Medio de pago"><option value="">Medio de pago: Todos</option>{mediosDePago().map((p) => <option key={p}>{p}</option>)}</select>
          <input className="input" type="month" value={periodo} onChange={(e) => setPeriodo(e.target.value)} aria-label="Período" />
        </div>
        <div className="actions">
          <button className="btn secondary" onClick={() => exportCsv('Pagos', ['Fecha', 'Proveedor', 'Medio de pago', 'Importe', 'Comprobantes cancelados'], rows.map((p) => [fmtDate(p.fecha), p.proveedor, p.medio, p.importe, detalle(p)]))}>Exportar a Excel</button>
          <button className="btn" onClick={() => nav('/compras/pagos/nuevo')}>Nuevo pago</button>
        </div>
      </div>
      <DataTable rowKey={(p) => p.id} rows={rows} columns={[
        { header: 'Fecha', render: (p) => fmtDate(p.fecha) }, { header: 'Proveedor', render: (p) => p.proveedor }, { header: 'Medio de pago', render: (p) => p.medio },
        { header: 'Importe', num: true, render: (p) => fmtMoney(p.importe) }, { header: 'Comprobantes cancelados', render: detalle },
        { header: '', render: (p) => (p.anulado ? <Chip tone="error">Anulado</Chip> : <button className="btn danger small" onClick={() => setAnular(p)}>Anular</button>) },
      ]} />
      {anular && (
        <Modal title="Anular pago" onClose={() => setAnular(null)}>
          <p>¿Anular el pago de {fmtMoney(anular.importe)} a <b>{anular.proveedor}</b>? La deuda de los comprobantes vuelve a su saldo anterior y se revierte el egreso en {anular.medio}.</p>
          <div className="footer-bar"><button className="btn secondary" onClick={() => setAnular(null)}>Cancelar</button><button className="btn danger" onClick={() => { anularPago(anular.id); setAnular(null) }}>Anular pago</button></div>
        </Modal>
      )}
    </div>
  )
}

function CuentaCorriente() {
  const cs = comprobantes.use(); const ps = pagos.use()
  const provs = proveedoresActivos()
  const [prov, setProv] = useState(provs[0] ?? '')
  type Mov = { fecha: string; concepto: string; comp: string; debe: number; haber: number }
  const movs: Mov[] = [
    ...cs.filter((c) => c.proveedor === prov && c.estado === 'Confirmado' && !(c.tipo === 'Remito' && c.facturaId)).map((c) => ({ fecha: c.fecha, concepto: c.tipo === 'Remito' ? 'Remito' : 'Factura', comp: nombreComprobante(c), debe: c.total, haber: 0 })),
    ...ps.filter((p) => p.proveedor === prov && !p.anulado).flatMap((p) => p.imputaciones.map((i) => ({ fecha: p.fecha, concepto: 'Pago', comp: nombreComprobante(cs.find((c) => c.id === i.comprobanteId)!), debe: 0, haber: i.importe }))),
  ].sort((a, b) => a.fecha.localeCompare(b.fecha) || b.debe - a.debe)
  let acc = 0
  const conSaldo = movs.map((m) => ({ ...m, saldo: (acc += m.debe - m.haber) }))
  const venc = cs.filter((c) => saldoDe(c) > 0).sort((a, b) => a.vencimiento.localeCompare(b.vencimiento))
  const saldos = proveedoresActivos().map((p) => ({ p, s: cs.filter((c) => c.proveedor === p).reduce((a, c) => a + saldoDe(c), 0) }))

  return (
    <>
      <div className="card">
        <div className="filters" style={{ justifyContent: 'space-between' }}>
          <select className="select" value={prov} onChange={(e) => setProv(e.target.value)} aria-label="Proveedor">{provs.map((p) => <option key={p} value={p}>Proveedor: {p}</option>)}</select>
          <button className="btn secondary" onClick={() => exportCsv(`Cuenta corriente ${prov}`, ['Fecha', 'Concepto', 'Comprobante', 'Debe', 'Haber', 'Saldo acumulado'], conSaldo.map((m) => [fmtDate(m.fecha), m.concepto, m.comp, m.debe, m.haber, m.saldo]))}>Exportar a Excel</button>
        </div>
        <DataTable rowKey={(m) => m.fecha + m.comp + m.concepto + m.haber} rows={conSaldo} empty="Sin movimientos" columns={[
          { header: 'Fecha', render: (m) => fmtDate(m.fecha) }, { header: 'Concepto', render: (m) => m.concepto }, { header: 'Comprobante', render: (m) => m.comp },
          { header: 'Debe', num: true, render: (m) => fmtMoney(m.debe) }, { header: 'Haber', num: true, render: (m) => fmtMoney(m.haber) }, { header: 'Saldo acumulado', num: true, render: (m) => fmtMoney(m.saldo) },
        ]} />
        <table><tbody><tr className="total-row"><td>Saldo de {prov}</td><td className="num">{fmtMoney(acc)}</td></tr></tbody></table>
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', marginTop: 16 }}>
        <div className="card" style={{ marginTop: 0 }}>
          <div className="filters"><h2 style={{ margin: 0 }}>Vencimientos</h2></div>
          <DataTable rowKey={(c) => c.id} rows={venc} empty="Sin comprobantes impagos" columns={[
            { header: 'Vence', render: (c) => fmtDate(c.vencimiento) }, { header: 'Proveedor', render: (c) => c.proveedor },
            { header: 'Comprobante', render: (c) => nombreComprobante(c) }, { header: 'Saldo', num: true, render: (c) => fmtMoney(saldoDe(c)) },
          ]} />
        </div>
        <div className="card" style={{ marginTop: 0 }}>
          <div className="filters"><h2 style={{ margin: 0 }}>Saldos por proveedor</h2></div>
          <DataTable rowKey={(r) => r.p} rows={saldos} columns={[{ header: 'Proveedor', render: (r) => r.p }, { header: 'Saldo', num: true, render: (r) => fmtMoney(r.s) }]} />
          <table><tbody><tr className="total-row"><td>Total general</td><td className="num">{fmtMoney(saldos.reduce((a, r) => a + r.s, 0))}</td></tr></tbody></table>
        </div>
      </div>
    </>
  )
}
