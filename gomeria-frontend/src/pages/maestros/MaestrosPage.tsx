import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Chip, DataTable, Field, Modal, Tabs, type Column } from '../../components/ui'
import { fmtMoney, fmtNum, exportCsv } from '../../lib/format'
import * as M from '../../data/maestros'
import { recetas } from '../../data/recetas'

const TABS = ['Insumos', 'Unidades', 'Proveedores', 'Productos de venta', 'Plan de cuentas', 'Cuentas bancarias'] as const
type Tab = (typeof TABS)[number]

type FieldDef = {
  key: string; label: string; type?: 'text' | 'number' | 'select' | 'date'; required?: boolean; options?: string[]; hint?: string; optional?: boolean
}
type Form = Record<string, string>

interface Config<T> {
  store: ReturnType<typeof import('../../lib/store').createStore<T[]>>
  newLabel?: string
  search: string
  searchKeys: (r: T) => string
  columns: Column<T>[]
  fields: FieldDef[]
  defaults: Form
  toRow: (f: Form) => T
  unique?: { key: string; message: string; get: (r: T) => string }
  estado?: (r: T) => boolean
  csv: (r: T) => (string | number)[]
}

const estadoChip = (a: boolean) => <Chip tone={a ? 'success' : 'neutral'}>{a ? 'Activo' : 'Inactivo'}</Chip>
const siNo = ['Sí', 'No']

const unidadesOptions = () => M.unidades.get().map((u) => u.nombre)

export default function MaestrosPage() {
  const [tab, setTab] = useState<Tab>('Insumos')
  return (
    <>
      <Tabs tabs={TABS} value={tab} onChange={setTab} />
      <MaestroView key={tab} tab={tab} />
    </>
  )
}

function MaestroView({ tab }: { tab: Tab }) {
  const cfgs = useConfigs()
  const cfg = cfgs[tab] as Config<any>
  const rows = cfg.store.use()
  const [q, setQ] = useState('')
  const [estado, setEstado] = useState('Todos')
  const [open, setOpen] = useState(false)

  const filtered = useMemo(
    () => rows.filter((r: any) => cfg.searchKeys(r).toLowerCase().includes(q.toLowerCase()) && (estado === 'Todos' || !cfg.estado || cfg.estado(r) === (estado === 'Activo'))),
    [rows, q, estado, cfg],
  )

  return (
    <div className="card">
      <div className="filters" style={{ justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <input className="input" placeholder={cfg.search} value={q} onChange={(e) => setQ(e.target.value)} aria-label={cfg.search} />
          <select className="select" value={estado} onChange={(e) => setEstado(e.target.value)} aria-label="Estado">
            {['Todos', 'Activo', 'Inactivo'].map((o) => <option key={o} value={o}>Estado: {o}</option>)}
          </select>
        </div>
        <div className="actions">
          <button className="btn secondary" onClick={() => exportCsv(tab, cfg.columns.map((c: Column<any>) => c.header), filtered.map(cfg.csv))}>Exportar a Excel</button>
          {cfg.newLabel && <button className="btn" onClick={() => setOpen(true)}>{cfg.newLabel}</button>}
        </div>
      </div>
      <DataTable columns={cfg.columns} rows={filtered} rowKey={(r) => cfg.searchKeys(r)} />
      {tab === 'Productos de venta' && <p className="muted" style={{ padding: '0 20px 16px' }}>Los productos se completan al importar ventas (módulo Ventas).</p>}
      {open && <NuevoModal cfg={cfg} title={cfg.newLabel!} onClose={() => setOpen(false)} />}
    </div>
  )
}

function NuevoModal({ cfg, title, onClose }: { cfg: Config<any>; title: string; onClose: () => void }) {
  const [f, setF] = useState<Form>(cfg.defaults)
  const [errors, setErrors] = useState<Form>({})
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }))

  // vista previa de equivalencia (factor de conversión)
  const eq = f.factor && (f.unidadCompra || f.nombre) ? `1 ${f.unidadCompra || f.nombre} = ${fmtNum(Number(f.factor), 2)} ${f.unidadUso}` : ''

  function save() {
    const e: Form = {}
    cfg.fields.forEach((d) => { if (d.required && !f[d.key]?.trim()) e[d.key] = 'Campo obligatorio' })
    if (cfg.unique && f[cfg.unique.key] && cfg.store.get().some((r: any) => cfg.unique!.get(r).toLowerCase() === f[cfg.unique!.key].trim().toLowerCase())) e[cfg.unique.key] = cfg.unique.message
    setErrors(e)
    if (Object.keys(e).length) return
    cfg.store.set((s: any[]) => [...s, cfg.toRow(f)])
    onClose()
  }

  return (
    <Modal title={title} onClose={onClose}>
      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
        {cfg.fields.map((d) => (
          <Field key={d.key} label={d.label + (d.required ? ' *' : '')} hint={d.hint} error={errors[d.key]}>
            {d.type === 'select' ? (
              <select className="select" value={f[d.key]} onChange={(e) => set(d.key, e.target.value)}>
                {d.options!.map((o) => <option key={o}>{o}</option>)}
              </select>
            ) : (
              <input className={`input ${errors[d.key] ? 'invalid' : ''}`} type={d.type ?? 'text'} value={f[d.key]} placeholder={d.optional ? 'Opcional' : ''} onChange={(e) => set(d.key, e.target.value)} />
            )}
          </Field>
        ))}
      </div>
      {eq && <div className="note">{eq}</div>}
      <div className="footer-bar">
        <button className="btn secondary" onClick={onClose}>Cancelar</button>
        <button className="btn" onClick={save}>Guardar</button>
      </div>
    </Modal>
  )
}

function useConfigs() {
  const planRubros = [...new Set(M.planCuentas.use().map((c) => c.rubro))]
  const recs = recetas.use()
  const recetaNombre = (id: string) => {
    const r = recs.find((x) => x.id === id)
    return r ? `${r.nombre} (versión ${r.versiones[r.versiones.length - 1].numero})` : ''
  }
  const unidadOpts = unidadesOptions()

  const cfgs: Record<Tab, Config<any>> = {
    Insumos: {
      store: M.insumos, newLabel: 'Nuevo insumo', search: 'Buscar por código o nombre',
      searchKeys: (r: M.Insumo) => `${r.codigo} ${r.nombre}`,
      estado: (r: M.Insumo) => r.activo,
      columns: [
        { header: 'Código', render: (r: M.Insumo) => r.codigo }, { header: 'Nombre', render: (r: M.Insumo) => r.nombre },
        { header: 'Rubro', render: (r: M.Insumo) => r.rubro }, { header: 'Unidad de uso', render: (r: M.Insumo) => r.unidadUso },
        { header: 'Stock mínimo', num: true, render: (r: M.Insumo) => `${fmtNum(r.stockMin)} ${r.unidadUso}` },
        { header: 'Estado', render: (r: M.Insumo) => estadoChip(r.activo) },
      ],
      fields: [
        { key: 'codigo', label: 'Código', required: true }, { key: 'nombre', label: 'Nombre', required: true },
        { key: 'rubro', label: 'Rubro', type: 'select', options: M.RUBROS, required: true },
        { key: 'stockMin', label: 'Stock mínimo (unidad de uso)', type: 'number' },
        { key: 'unidadCompra', label: 'Unidad de compra', type: 'select', options: unidadOpts, required: true },
        { key: 'unidadUso', label: 'Unidad de uso', type: 'select', options: ['g', 'ml', 'u'], required: true },
        { key: 'factor', label: 'Factor de conversión', type: 'number', required: true, hint: 'Cantidad de unidad de uso por cada unidad de compra' },
        { key: 'activo', label: 'Activo', type: 'select', options: siNo },
      ],
      defaults: { codigo: '', nombre: '', rubro: 'Almacén', stockMin: '0', unidadCompra: unidadOpts[0] ?? '', unidadUso: 'g', factor: '', activo: 'Sí' },
      unique: { key: 'codigo', message: 'Ya existe un insumo con este código.', get: (r: M.Insumo) => r.codigo },
      toRow: (f: Form): M.Insumo => ({ codigo: f.codigo.trim(), nombre: f.nombre.trim(), rubro: f.rubro, unidadCompra: f.unidadCompra, unidadUso: f.unidadUso, factor: Number(f.factor), stockMin: Number(f.stockMin) || 0, activo: f.activo === 'Sí' }),
      csv: (r: M.Insumo) => [r.codigo, r.nombre, r.rubro, r.unidadUso, r.stockMin, r.activo ? 'Activo' : 'Inactivo'],
    },
    Unidades: {
      store: M.unidades, newLabel: 'Nueva unidad', search: 'Buscar por unidad',
      searchKeys: (r: M.Unidad) => r.nombre, estado: (r: M.Unidad) => r.activo,
      columns: [
        { header: 'Unidad de compra', render: (r: M.Unidad) => r.nombre }, { header: 'Unidad de uso', render: (r: M.Unidad) => r.unidadUso },
        { header: 'Factor de conversión', num: true, render: (r: M.Unidad) => fmtNum(r.factor) },
        { header: 'Equivalencia', render: (r: M.Unidad) => `1 ${r.nombre} = ${fmtNum(r.factor)} ${r.unidadUso}` },
        { header: 'Estado', render: (r: M.Unidad) => estadoChip(r.activo) },
      ],
      fields: [
        { key: 'nombre', label: 'Unidad de compra', required: true, hint: 'Ej.: Bolsa 25 kg' },
        { key: 'unidadUso', label: 'Unidad de uso', type: 'select', options: ['g', 'ml', 'u'], required: true },
        { key: 'factor', label: 'Factor de conversión', type: 'number', required: true, hint: 'Cantidad de unidad de uso por cada unidad de compra' },
      ],
      defaults: { nombre: '', unidadUso: 'g', factor: '' },
      unique: { key: 'nombre', message: 'Ya existe una unidad con este nombre.', get: (r: M.Unidad) => r.nombre },
      toRow: (f: Form): M.Unidad => ({ nombre: f.nombre.trim(), unidadUso: f.unidadUso, factor: Number(f.factor), activo: true }),
      csv: (r: M.Unidad) => [r.nombre, r.unidadUso, r.factor, `1 ${r.nombre} = ${r.factor} ${r.unidadUso}`, r.activo ? 'Activo' : 'Inactivo'],
    },
    Proveedores: {
      store: M.proveedores, newLabel: 'Nuevo proveedor', search: 'Buscar por razón social o CUIT',
      searchKeys: (r: M.Proveedor) => `${r.razonSocial} ${r.cuit}`, estado: (r: M.Proveedor) => r.activo,
      columns: [
        { header: 'Razón social', render: (r: M.Proveedor) => r.razonSocial }, { header: 'CUIT', render: (r: M.Proveedor) => r.cuit || 'Sin CUIT' },
        { header: 'Condición IVA', render: (r: M.Proveedor) => r.condicionIva },
        { header: 'Condición de pago', render: (r: M.Proveedor) => (r.condicionPago === 'Contado' ? 'Contado' : `Cuenta corriente · ${r.dias} días`) },
        { header: 'Estado', render: (r: M.Proveedor) => estadoChip(r.activo) },
      ],
      fields: [
        { key: 'razonSocial', label: 'Razón social', required: true },
        { key: 'cuit', label: 'CUIT', optional: true, hint: 'Opcional. Formato 00-00000000-0' },
        { key: 'condicionIva', label: 'Condición IVA', type: 'select', options: M.CONDICIONES_IVA, required: true },
        { key: 'condicionPago', label: 'Condición de pago', type: 'select', options: ['Cuenta corriente', 'Contado'], required: true },
        { key: 'dias', label: 'Días de vencimiento', type: 'number', hint: 'Solo para cuenta corriente' },
        { key: 'activo', label: 'Activo', type: 'select', options: siNo },
        { key: 'telefono', label: 'Teléfono', optional: true }, { key: 'email', label: 'Email', optional: true },
        { key: 'contacto', label: 'Persona de contacto', optional: true },
      ],
      defaults: { razonSocial: '', cuit: '', condicionIva: 'Responsable Inscripto', condicionPago: 'Cuenta corriente', dias: '15', activo: 'Sí', telefono: '', email: '', contacto: '' },
      unique: { key: 'razonSocial', message: 'Ya existe un proveedor con esta razón social.', get: (r: M.Proveedor) => r.razonSocial },
      toRow: (f: Form): M.Proveedor => ({ razonSocial: f.razonSocial.trim(), cuit: f.cuit.trim(), condicionIva: f.condicionIva, condicionPago: f.condicionPago, dias: f.condicionPago === 'Contado' ? 0 : Number(f.dias) || 0, telefono: f.telefono, email: f.email, contacto: f.contacto, activo: f.activo === 'Sí' }),
      csv: (r: M.Proveedor) => [r.razonSocial, r.cuit || 'Sin CUIT', r.condicionIva, r.condicionPago, r.activo ? 'Activo' : 'Inactivo'],
    },
    'Productos de venta': {
      store: M.productosVenta, search: 'Buscar por SKU o nombre',
      searchKeys: (r: M.ProductoVenta) => `${r.sku} ${r.nombre}`,
      estado: (r: M.ProductoVenta) => !!r.receta,
      columns: [
        { header: 'SKU', render: (r: M.ProductoVenta) => r.sku },
        { header: 'Nombre en el sistema de ventas', render: (r: M.ProductoVenta) => r.nombre },
        { header: 'Receta asociada', render: (r: M.ProductoVenta) => (r.receta ? <Link to={`/recetas/${r.receta}`}>{recetaNombre(r.receta)}</Link> : '—') },
        { header: 'Estado', render: (r: M.ProductoVenta) => <Chip tone={r.receta ? 'success' : 'warning'}>{r.receta ? 'Con receta' : 'Sin receta'}</Chip> },
      ],
      fields: [], defaults: {}, toRow: () => null as never,
      csv: (r: M.ProductoVenta) => [r.sku, r.nombre, recetaNombre(r.receta) || '—', r.receta ? 'Con receta' : 'Sin receta'],
    },
    'Plan de cuentas': {
      store: M.planCuentas, newLabel: 'Nueva cuenta', search: 'Buscar por rubro o cuenta',
      searchKeys: (r: M.CuentaPlan) => `${r.rubro} ${r.nombre}`, estado: (r: M.CuentaPlan) => r.activo,
      columns: [
        { header: 'Rama', render: (r: M.CuentaPlan) => (r.rama === 'Egreso' ? 'Egresos' : 'Ingresos') }, { header: 'Rubro', render: (r: M.CuentaPlan) => r.rubro },
        { header: 'Cuenta', render: (r: M.CuentaPlan) => r.nombre }, { header: 'Movimientos', num: true, render: (r: M.CuentaPlan) => r.movimientos },
        { header: 'Estado', render: (r: M.CuentaPlan) => (r.sistema ? <Chip tone="info">Del sistema</Chip> : estadoChip(r.activo)) },
      ],
      fields: [
        { key: 'rama', label: 'Rama', type: 'select', options: ['Egreso', 'Ingreso'], required: true },
        { key: 'rubro', label: 'Rubro', type: 'select', options: planRubros, required: true },
        { key: 'nombre', label: 'Nombre de la cuenta', required: true },
      ],
      defaults: { rama: 'Egreso', rubro: planRubros[0] ?? '', nombre: '' },
      toRow: (f: Form): M.CuentaPlan => ({ rama: f.rama as 'Egreso' | 'Ingreso', rubro: f.rubro, nombre: f.nombre.trim(), movimientos: 0, activo: true }),
      csv: (r: M.CuentaPlan) => [r.rama, r.rubro, r.nombre, r.movimientos, r.activo ? 'Activo' : 'Inactivo'],
    },
    'Cuentas bancarias': {
      store: M.cuentasBancarias, newLabel: 'Nueva cuenta bancaria', search: 'Buscar por banco o alias',
      searchKeys: (r: M.CuentaBancaria) => `${r.banco} ${r.alias}`, estado: (r: M.CuentaBancaria) => r.activo,
      columns: [
        { header: 'Banco', render: (r: M.CuentaBancaria) => r.banco }, { header: 'Tipo', render: (r: M.CuentaBancaria) => r.tipo },
        { header: 'Número o alias', render: (r: M.CuentaBancaria) => r.alias },
        { header: 'Saldo inicial', num: true, render: (r: M.CuentaBancaria) => fmtMoney(r.saldoInicial) },
        { header: 'Saldo actual', num: true, render: (r: M.CuentaBancaria) => fmtMoney(r.saldoActual) },
        { header: 'Estado', render: (r: M.CuentaBancaria) => estadoChip(r.activo) },
      ],
      fields: [
        { key: 'banco', label: 'Banco', type: 'select', options: ['Banco Provincia', 'Banco Galicia', 'Otro'], required: true },
        { key: 'tipo', label: 'Tipo', type: 'select', options: ['Cuenta corriente', 'Caja de ahorro'], required: true },
        { key: 'alias', label: 'Número o alias', required: true },
        { key: 'saldoInicial', label: 'Saldo inicial', type: 'number', required: true },
        { key: 'fechaSaldo', label: 'Fecha del saldo inicial', type: 'date', required: true },
      ],
      defaults: { banco: 'Banco Provincia', tipo: 'Cuenta corriente', alias: '', saldoInicial: '0', fechaSaldo: '' },
      toRow: (f: Form): M.CuentaBancaria => ({ banco: f.banco, tipo: f.tipo, alias: f.alias.trim(), saldoInicial: Number(f.saldoInicial), fechaSaldo: f.fechaSaldo, saldoActual: Number(f.saldoInicial), activo: true }),
      csv: (r: M.CuentaBancaria) => [r.banco, r.tipo, r.alias, r.saldoInicial, r.saldoActual, r.activo ? 'Activo' : 'Inactivo'],
    },
  }
  return cfgs
}
