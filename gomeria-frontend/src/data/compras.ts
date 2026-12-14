import { createStore } from '../lib/store'
import { insumos, cuentasBancarias, proveedores } from './maestros'
import { costos } from './recetas'
import { round2 } from '../lib/format'

export const TIPOS = ['Factura A', 'Factura B', 'Factura C', 'Remito'] as const
export type Tipo = (typeof TIPOS)[number]

export interface RenglonCompra { insumo: string; cantidad: number; precio: number } // precio neto (factura) o final (remito)
export interface Comprobante {
  id: string; fecha: string; proveedor: string; tipo: Tipo; numero: string; vencimiento: string
  condicion: 'Cuenta corriente' | 'Contado'
  iva: number; percepIva: number; percepIibb: number; percepOtras: number
  lineas: RenglonCompra[]; total: number
  estado: 'Borrador' | 'Confirmado' | 'Anulado'
  remitoId?: string      // factura vinculada a un remito
  facturaId?: string     // remito que ya tiene su factura
  sinFactura?: boolean   // remito definitivo, el proveedor no factura
}
export interface Pago { id: string; fecha: string; proveedor: string; medio: string; importe: number; imputaciones: { comprobanteId: string; importe: number }[]; anulado?: boolean }

const L = (insumo: string, cantidad: number, precio: number): RenglonCompra => ({ insumo, cantidad, precio })

export const comprobantes = createStore<Comprobante[]>([
  { id: 'c1', fecha: '2026-11-12', proveedor: 'Molino del Sur', tipo: 'Remito', numero: '0456', vencimiento: '2026-11-27', condicion: 'Cuenta corriente', iva: 0, percepIva: 0, percepIibb: 0, percepOtras: 0, lineas: [L('INS-001', 1, 8300)], total: 8300, estado: 'Confirmado', sinFactura: true },
  { id: 'c2', fecha: '2026-11-20', proveedor: 'Molino del Sur', tipo: 'Factura A', numero: '0003-00004521', vencimiento: '2026-12-05', condicion: 'Cuenta corriente', iva: 2100, percepIva: 200, percepIibb: 100, percepOtras: 0, lineas: [L('INS-001', 1, 6000), L('INS-002', 1, 4000)], total: 12400, estado: 'Confirmado' },
  { id: 'c3', fecha: '2026-11-22', proveedor: 'Molino del Sur', tipo: 'Factura A', numero: '0003-00004590', vencimiento: '2026-12-07', condicion: 'Cuenta corriente', iva: 885, percepIva: 0, percepIibb: 0, percepOtras: 0, lineas: [L('INS-001', 1, 4215)], total: 5100, estado: 'Confirmado' },
  { id: 'c4', fecha: '2026-11-22', proveedor: 'Frigorífico Norte', tipo: 'Factura A', numero: '0002-00011873', vencimiento: '2026-12-07', condicion: 'Cuenta corriente', iva: 885, percepIva: 0, percepIibb: 0, percepOtras: 0, lineas: [L('INS-003', 1, 4215)], total: 5100, estado: 'Confirmado' },
  { id: 'c5', fecha: '2026-11-02', proveedor: 'Bebidas Sur', tipo: 'Factura B', numero: '0001-00000912', vencimiento: '2026-11-02', condicion: 'Contado', iva: 633.47, percepIva: 0, percepIibb: 0, percepOtras: 0, lineas: [L('INS-004', 1, 3016.53)], total: 3650, estado: 'Confirmado' },
])

export const pagos = createStore<Pago[]>([
  { id: 'p1', fecha: '2026-11-23', proveedor: 'Molino del Sur', medio: 'Banco Galicia · gomeria.galicia', importe: 15400, imputaciones: [{ comprobanteId: 'c2', importe: 12400 }, { comprobanteId: 'c1', importe: 3000 }] },
  { id: 'p2', fecha: '2026-11-22', proveedor: 'Bebidas Sur', medio: 'Caja Lucas', importe: 3650, imputaciones: [{ comprobanteId: 'c5', importe: 3650 }] },
])

export const mediosDePago = () => ['Caja Lucas', ...cuentasBancarias.get().filter((c) => c.activo).map((c) => `${c.banco} · ${c.alias}`)]
export const proveedoresActivos = () => proveedores.get().filter((p) => p.activo).map((p) => p.razonSocial)
export const nombreComprobante = (c: Comprobante) => `${c.tipo === 'Remito' ? 'Remito' : c.tipo} ${c.numero}${c.sinFactura ? ' (sin factura)' : ''}`

/** Prorrateo de IVA y percepciones según el neto de cada renglón (sección 4.3). */
export function calcular(c: Pick<Comprobante, 'tipo' | 'lineas' | 'iva' | 'percepIva' | 'percepIibb' | 'percepOtras'>) {
  const esRemito = c.tipo === 'Remito'
  const netos = c.lineas.map((l) => round2(l.cantidad * l.precio))
  const netoTotal = netos.reduce((a, b) => a + b, 0)
  const percep = esRemito ? 0 : c.percepIva + c.percepIibb + c.percepOtras
  const iva = esRemito ? 0 : c.iva
  const filas = c.lineas.map((_, i) => {
    const peso = netoTotal ? netos[i] / netoTotal : 0
    const ivaPr = round2(iva * peso), percPr = round2(percep * peso)
    return { neto: netos[i], ivaPr, percPr, costo: round2(netos[i] + ivaPr + percPr) }
  })
  return { filas, netoTotal, total: round2(netoTotal + iva + percep) }
}

export function saldoDe(c: Comprobante, ps = pagos.get(), cs = comprobantes.get()): number {
  if (c.estado !== 'Confirmado') return 0
  if (c.tipo === 'Remito' && c.facturaId && cs.find((x) => x.id === c.facturaId)?.estado === 'Confirmado') return 0 // la deuda pasó a la factura
  const pagado = ps.filter((p) => !p.anulado).flatMap((p) => p.imputaciones).filter((i) => i.comprobanteId === c.id).reduce((a, i) => a + i.importe, 0)
  return round2(c.total - pagado)
}
export function estadoPago(c: Comprobante) {
  if (c.estado === 'Borrador') return 'Borrador'
  if (c.estado === 'Anulado') return 'Anulado'
  if (c.tipo === 'Remito' && c.facturaId) return 'Facturado'
  const s = saldoDe(c)
  return s <= 0 ? 'Pagado' : s >= c.total ? 'Pendiente' : 'Pago parcial'
}

/** Al confirmar: el costo del insumo pasa a ser el último precio, por unidad de uso. */
function actualizarCostos(c: Comprobante) {
  const { filas } = calcular(c)
  const next = { ...costos.get() }
  c.lineas.forEach((l, i) => {
    const ins = insumos.get().find((x) => x.codigo === l.insumo)
    if (ins && l.cantidad > 0) next[ins.codigo] = filas[i].costo / (l.cantidad * ins.factor)
  })
  costos.set(next)
}

export function guardarComprobante(c: Comprobante, medioContado?: string) {
  comprobantes.set((s) => [...s.filter((x) => x.id !== c.id), c].sort((a, b) => b.fecha.localeCompare(a.fecha)))
  if (c.estado !== 'Confirmado') return
  actualizarCostos(c)
  if (c.remitoId) comprobantes.set((s) => s.map((x) => (x.id === c.remitoId ? { ...x, facturaId: c.id } : x)))
  if (c.condicion === 'Contado' && medioContado) {
    pagos.set((s) => [{ id: `p-${Date.now()}`, fecha: c.fecha, proveedor: c.proveedor, medio: medioContado, importe: c.total, imputaciones: [{ comprobanteId: c.id, importe: c.total }] }, ...s])
  }
}
export const anularComprobante = (id: string) => comprobantes.set((s) => s.map((c) => (c.id === id ? { ...c, estado: 'Anulado' } : c.facturaId === id ? { ...c, facturaId: undefined } : c)))
export const marcarSinFactura = (id: string) => comprobantes.set((s) => s.map((c) => (c.id === id ? { ...c, sinFactura: true } : c)))
export function registrarPago(p: Pago) { pagos.set((s) => [p, ...s]) }
export const anularPago = (id: string) => pagos.set((s) => s.map((p) => (p.id === id ? { ...p, anulado: true } : p)))
