import { createStore } from '../lib/store'
import { insumos } from './maestros'
import { comprobantes } from './compras'
import { bruta, costoUnit, nombreDe, recetas, unidadDe, unidadUsoSub, vigente, type Receta } from './recetas'
import { importaciones, lineasVivas } from './ventas'

export type TipoMov = 'Ingreso por compra' | 'Egreso por venta' | 'Producción de sub-receta' | 'Merma o desperdicio' | 'Consumo interno' | 'Ajuste por inventario'
export interface MovManual { id: string; grupo: string; fecha: string; tipo: Exclude<TipoMov, 'Ingreso por compra' | 'Egreso por venta'>; ref: string; cantidad: number; motivo: string; anulado?: boolean }
export interface Mov { id: string; fecha: string; tipo: TipoMov; ref: string; cantidad: number; motivo: string; doc: string; usuario: string }

export const MOTIVOS_MERMA = ['Vencido', 'Roto', 'Devuelto', 'Otro']
export const MOTIVOS_CONSUMO = ['Personal', 'Cortesía']

const inicial = (ref: string, cantidad: number): MovManual => ({ id: `ini-${ref}`, grupo: `ini-${ref}`, fecha: '2026-10-01', tipo: 'Ajuste por inventario', ref, cantidad, motivo: 'Inventario inicial' })
export const movManuales = createStore<MovManual[]>([
  inicial('INS-001', 50000), inicial('INS-002', 20000), inicial('INS-003', 30000), inicial('INS-004', 96), inicial('INS-005', 60000), inicial('INS-006', 10000),
  inicial('INS-007', 120), inicial('INS-008', 15000), inicial('INS-009', 20000), inicial('INS-010', 5000), inicial('INS-011', 3000),
])

const factorRinde = (s: Receta) => (s.rindeUnidad === 'L' || s.rindeUnidad === 'kg' ? 1000 : 1)

/** Todos los movimientos de stock: compras + ventas por receta + cargas manuales. */
export function movimientos(): Mov[] {
  const out: Mov[] = []
  const ins = insumos.get(), rs = recetas.get()
  for (const c of comprobantes.get()) {
    if (c.estado !== 'Confirmado' || (c.tipo !== 'Remito' && c.remitoId)) continue // la factura de un remito no vuelve a sumar stock
    for (const l of c.lineas) {
      const i = ins.find((x) => x.codigo === l.insumo)
      if (i) out.push({ id: `${c.id}-${l.insumo}`, fecha: c.fecha, tipo: 'Ingreso por compra', ref: i.codigo, cantidad: l.cantidad * i.factor, motivo: c.proveedor, doc: `${c.tipo} ${c.numero}`, usuario: 'Admin' })
    }
  }
  const ventas = new Map<string, number>() // un egreso por día e insumo
  for (const l of lineasVivas(importaciones.get())) {
    const r = rs.find((x) => x.id === l.recetaId); const v = r?.versiones.find((x) => x.numero === l.version)
    if (!r || !v) continue
    for (const li of v.lineas) ventas.set(`${l.fecha}|${li.ref}`, (ventas.get(`${l.fecha}|${li.ref}`) ?? 0) + bruta(li) * l.cantidad)
  }
  for (const [k, q] of ventas) { const [fecha, ref] = k.split('|'); out.push({ id: `v-${k}`, fecha, tipo: 'Egreso por venta', ref, cantidad: -q, motivo: '', doc: 'Ventas del día', usuario: 'Admin' }) }
  for (const m of movManuales.get()) if (!m.anulado) out.push({ id: m.id, fecha: m.fecha, tipo: m.tipo, ref: m.ref, cantidad: m.cantidad, motivo: m.motivo, doc: m.tipo === 'Producción de sub-receta' ? 'Producción' : '', usuario: 'Admin' })
  return out.sort((a, b) => b.fecha.localeCompare(a.fecha) || a.id.localeCompare(b.id))
}

export const stockPorRef = (movs: Mov[]) => {
  const m = new Map<string, number>()
  movs.forEach((x) => m.set(x.ref, (m.get(x.ref) ?? 0) + x.cantidad))
  return m
}

/** Ítems con stock: insumos y sub-recetas (stock propio). */
export function items() {
  return [
    ...insumos.get().filter((i) => i.activo).map((i) => ({ ref: i.codigo, nombre: i.nombre, rubro: i.rubro, unidad: i.unidadUso, minimo: i.stockMin })),
    ...recetas.get().filter((r) => r.tipo === 'Sub-receta').map((r) => ({ ref: r.id, nombre: `${r.nombre} (sub-receta)`, rubro: 'Elaborados', unidad: unidadUsoSub(r), minimo: 0 })),
  ]
}
export { costoUnit, nombreDe, unidadDe }

/** Insumos que consume producir `cantidad` de una sub-receta (cantidad en su unidad de rinde). */
export function consumoProduccion(s: Receta, cantidad: number) {
  const k = s.rinde ? cantidad / s.rinde : 0
  return vigente(s).lineas.map((l) => ({ ref: l.ref, cantidad: bruta(l) * k }))
}

export function registrarProduccion(fecha: string, s: Receta, cantidad: number) {
  const grupo = `prod-${Date.now()}`
  const base = { grupo, fecha, tipo: 'Producción de sub-receta' as const }
  const insumosUsados = consumoProduccion(s, cantidad).map((c, i) => ({ ...base, id: `${grupo}-${i}`, ref: c.ref, cantidad: -c.cantidad, motivo: `Producción de ${s.nombre}` }))
  movManuales.set((x) => [...x, { ...base, id: `${grupo}-out`, ref: s.id, cantidad: cantidad * factorRinde(s), motivo: `${cantidad} ${s.rindeUnidad} producidos` }, ...insumosUsados])
}
export function registrarMovimiento(m: Omit<MovManual, 'id' | 'grupo'>) {
  const id = `m-${Date.now()}-${Math.round(Math.random() * 1e4)}`
  movManuales.set((x) => [...x, { ...m, id, grupo: id }])
}
export const anularGrupo = (grupo: string) => movManuales.set((x) => x.map((m) => (m.grupo === grupo ? { ...m, anulado: true } : m)))
export function ajustes(fecha: string, difs: { ref: string; cantidad: number }[]) {
  const t = Date.now()
  movManuales.set((x) => [...x, ...difs.map((d, i) => ({ id: `aj-${t}-${i}`, grupo: `aj-${t}-${i}`, fecha, tipo: 'Ajuste por inventario' as const, ref: d.ref, cantidad: d.cantidad, motivo: 'Inventario físico' }))])
}
