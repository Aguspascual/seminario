import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Field } from '../../components/ui'
import { fmtMoney, fmtNum, today } from '../../lib/format'
import { insumos } from '../../data/maestros'
import { calcular, comprobantes, guardarComprobante, mediosDePago, nombreComprobante, proveedoresActivos, TIPOS, type Comprobante, type RenglonCompra, type Tipo } from '../../data/compras'
import { proveedores } from '../../data/maestros'

export default function CargaComprobante() {
  const nav = useNavigate()
  const lista = insumos.use().filter((i) => i.activo)
  const cs = comprobantes.use()
  const provs = proveedoresActivos()

  const [proveedor, setProveedor] = useState(provs[0] ?? '')
  const [tipo, setTipo] = useState<Tipo>('Factura A')
  const [fecha, setFecha] = useState(today())
  const [numero, setNumero] = useState('')
  const [venc, setVenc] = useState('')
  const [iva, setIva] = useState(''), [pIva, setPIva] = useState(''), [pIibb, setPIibb] = useState(''), [pOtras, setPOtras] = useState('')
  const [remitoId, setRemitoId] = useState('')
  const [condicion, setCondicion] = useState<'Cuenta corriente' | 'Contado'>('Cuenta corriente')
  const [medio, setMedio] = useState(mediosDePago()[0])
  const [lineas, setLineas] = useState<RenglonCompra[]>([{ insumo: lista[0]?.codigo ?? '', cantidad: 1, precio: 0 }])
  const [errors, setErrors] = useState<string[]>([])

  const esRemito = tipo === 'Remito'
  const remitosDisponibles = cs.filter((c) => c.tipo === 'Remito' && c.estado === 'Confirmado' && c.proveedor === proveedor && !c.facturaId && !c.sinFactura)
  const nums = { iva: Number(iva) || 0, percepIva: Number(pIva) || 0, percepIibb: Number(pIibb) || 0, percepOtras: Number(pOtras) || 0 }
  const calc = useMemo(() => calcular({ tipo, lineas, ...nums }), [tipo, lineas, iva, pIva, pIibb, pOtras]) // eslint-disable-line react-hooks/exhaustive-deps
  const prov = proveedores.get().find((p) => p.razonSocial === proveedor)

  const upd = (i: number, p: Partial<RenglonCompra>) => setLineas((ls) => ls.map((l, k) => (k === i ? { ...l, ...p } : l)))
  function elegirProveedor(p: string) {
    setProveedor(p); setRemitoId('')
    const pv = proveedores.get().find((x) => x.razonSocial === p)
    if (pv) setCondicion(pv.condicionPago === 'Contado' ? 'Contado' : 'Cuenta corriente')
  }
  function elegirRemito(id: string) {
    setRemitoId(id)
    const r = cs.find((c) => c.id === id)
    if (r) setLineas(r.lineas.map((l) => ({ insumo: l.insumo, cantidad: l.cantidad, precio: 0 })))
  }

  function armar(estado: Comprobante['estado']): Comprobante {
    return { id: `c-${Date.now()}`, fecha, proveedor, tipo, numero, vencimiento: venc || fecha, condicion, ...(esRemito ? { iva: 0, percepIva: 0, percepIibb: 0, percepOtras: 0 } : nums), lineas, total: calc.total, estado, remitoId: remitoId || undefined }
  }
  function enviar(estado: Comprobante['estado']) {
    const e: string[] = []
    if (!proveedor) e.push('Elegí un proveedor.')
    if (!numero.trim()) e.push('Ingresá el número del comprobante.')
    if (estado === 'Confirmado') {
      if (!lineas.length) e.push('Agregá al menos un renglón.')
      if (lineas.some((l) => !l.insumo || !(l.cantidad > 0) || !(l.precio > 0))) e.push('Cada renglón necesita insumo, cantidad y precio mayores a 0.')
      if (cs.some((c) => c.estado !== 'Anulado' && c.proveedor === proveedor && c.tipo === tipo && c.numero === numero.trim())) e.push('Ya existe un comprobante con ese tipo y número para este proveedor.')
    }
    setErrors(e)
    if (e.length) return
    guardarComprobante({ ...armar(estado), numero: numero.trim() }, condicion === 'Contado' ? medio : undefined)
    nav('/compras')
  }

  return (
    <>
      <button className="back" onClick={() => nav('/compras')}>← Volver a compras</button>
      <div className="page-head">
        <div><h1>Nuevo comprobante</h1><p className="muted" style={{ margin: '4px 0 0' }}>Borrador · sin confirmar</p></div>
        <div className="actions">
          <button className="btn secondary" onClick={() => enviar('Borrador')}>Guardar borrador</button>
          <button className="btn" onClick={() => enviar('Confirmado')}>Confirmar e ingresar stock</button>
        </div>
      </div>
      {errors.length > 0 && <div className="note" style={{ background: '#fbe4e1', color: 'var(--error)' }}>{errors.map((m) => <div key={m}>{m}</div>)}</div>}

      <div className="card card-pad">
        <h2>Cabecera</h2>
        <div className="grid">
          <Field label="Proveedor"><select className="select" value={proveedor} onChange={(e) => elegirProveedor(e.target.value)}>{provs.map((p) => <option key={p}>{p}</option>)}</select></Field>
          <Field label="Fecha"><input className="input" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} /></Field>
          <Field label="Tipo"><select className="select" value={tipo} onChange={(e) => { setTipo(e.target.value as Tipo); setRemitoId('') }}>{TIPOS.map((t) => <option key={t}>{t}</option>)}</select></Field>
          <Field label="Número"><input className="input" placeholder="0001-00000000" value={numero} onChange={(e) => setNumero(e.target.value)} /></Field>
          <Field label="Vencimiento"><input className="input" type="date" value={venc} onChange={(e) => setVenc(e.target.value)} /></Field>
          {!esRemito && <>
            <Field label="IVA total"><input className="input" type="number" min={0} value={iva} onChange={(e) => setIva(e.target.value)} /></Field>
            <Field label="Percepción de IVA"><input className="input" type="number" min={0} value={pIva} onChange={(e) => setPIva(e.target.value)} /></Field>
            <Field label="Percepción de IIBB"><input className="input" type="number" min={0} value={pIibb} onChange={(e) => setPIibb(e.target.value)} /></Field>
            <Field label="Otras percepciones"><input className="input" type="number" min={0} value={pOtras} onChange={(e) => setPOtras(e.target.value)} /></Field>
            <Field label="Vincular a remito" hint={remitosDisponibles.length ? undefined : 'No hay remitos pendientes de factura para este proveedor'}>
              <select className="select" value={remitoId} onChange={(e) => elegirRemito(e.target.value)}>
                <option value="">Ninguno</option>{remitosDisponibles.map((r) => <option key={r.id} value={r.id}>{nombreComprobante(r)}</option>)}
              </select>
            </Field>
          </>}
          <Field label="Condición de pago" hint={prov ? `Habitual del proveedor: ${prov.condicionPago}` : undefined}>
            <select className="select" value={condicion} onChange={(e) => setCondicion(e.target.value as 'Contado')}><option>Cuenta corriente</option><option>Contado</option></select>
          </Field>
          {condicion === 'Contado' && <Field label="Medio de pago" hint="Se registra el pago en el mismo momento"><select className="select" value={medio} onChange={(e) => setMedio(e.target.value)}>{mediosDePago().map((m) => <option key={m}>{m}</option>)}</select></Field>}
        </div>
        {esRemito && <div className="note">Remito sin factura: el precio es el final, sin IVA ni percepciones.</div>}
        {remitoId && <div className="note">Factura vinculada a un remito: no vuelve a sumar stock, ajusta la deuda al total de la factura y, si cambia el precio, actualiza el costo.</div>}
      </div>

      <div className="card">
        <div className="filters"><h2 style={{ margin: 0 }}>Renglones</h2></div>
        <div className="table-wrap"><table>
          <thead><tr>
            <th>Insumo</th><th className="num">Cantidad</th><th>Unidad de compra</th><th className="num">{esRemito ? 'Precio final' : 'Precio neto'}</th>
            {!esRemito && <><th className="num">Neto</th><th className="num">IVA prorrateado</th><th className="num">Percepciones</th></>}
            <th className="num">Costo</th><th>{remitoId ? 'Stock' : 'Ingresa al stock'}</th><th />
          </tr></thead>
          <tbody>
            {lineas.map((l, i) => {
              const ins = lista.find((x) => x.codigo === l.insumo); const f = calc.filas[i]
              return (
                <tr key={i}>
                  <td><select className="select" value={l.insumo} onChange={(e) => upd(i, { insumo: e.target.value })} aria-label="Insumo">{lista.map((x) => <option key={x.codigo} value={x.codigo}>{x.nombre}</option>)}</select></td>
                  <td className="num"><input className="input cell-input" style={{ width: 80 }} type="number" min={0} value={l.cantidad} onChange={(e) => upd(i, { cantidad: Number(e.target.value) })} aria-label="Cantidad" /></td>
                  <td>{ins?.unidadCompra}</td>
                  <td className="num"><input className="input cell-input" type="number" min={0} value={l.precio || ''} onChange={(e) => upd(i, { precio: Number(e.target.value) })} aria-label="Precio" /></td>
                  {!esRemito && <><td className="num">{fmtMoney(f.neto)}</td><td className="num">{fmtMoney(f.ivaPr)}</td><td className="num">{fmtMoney(f.percPr)}</td></>}
                  <td className="num">{fmtMoney(f.costo)}</td>
                  <td>{remitoId ? 'Ya ingresó con el remito' : ins ? `${fmtNum(l.cantidad * ins.factor)} ${ins.unidadUso}` : ''}</td>
                  <td><button className="btn danger small" onClick={() => setLineas((ls) => ls.filter((_, k) => k !== i))} aria-label="Quitar renglón">Quitar</button></td>
                </tr>
              )
            })}
            <tr><td colSpan={10}><button className="btn secondary small" onClick={() => setLineas((ls) => [...ls, { insumo: lista[0]?.codigo ?? '', cantidad: 1, precio: 0 }])}>+ Agregar renglón</button></td></tr>
            <tr className="total-row"><td colSpan={esRemito ? 4 : 7}>Total {esRemito ? 'del remito' : 'del comprobante'}</td><td className="num">{fmtMoney(calc.total)}</td><td colSpan={2} /></tr>
          </tbody>
        </table></div>
        {!esRemito && <p className="muted" style={{ padding: '0 20px 16px' }}>IVA y percepciones se reparten entre los renglones en proporción al neto. Costo = neto + IVA prorrateado + percepciones prorrateadas.{tipo === 'Factura A' && ' El IVA de las facturas A además se registra como crédito fiscal.'}</p>}
      </div>
    </>
  )
}
