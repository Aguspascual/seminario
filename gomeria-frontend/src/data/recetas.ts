import { createStore } from '../lib/store'
import { insumos } from './maestros'

export interface Linea { ref: string; neta: number; merma: number }          // ref = código de insumo o id de sub-receta
export interface Version { numero: number; desde: string; hasta?: string; lineas: Linea[] }
export interface Receta {
  id: string; tipo: 'Plato' | 'Sub-receta'; sku: string; nombre: string
  rinde: number; rindeUnidad: string // plato: 'porción'; sub-receta: L, kg, u...
  versiones: Version[]
}

/** Costo vigente por unidad de uso de cada insumo (se actualiza con las compras). */
export const costos = createStore<Record<string, number>>({
  'INS-001': 0.2976, 'INS-002': 0.992, 'INS-003': 18, 'INS-004': 650, 'INS-005': 1.2,
  'INS-006': 8, 'INS-007': 250, 'INS-008': 3, 'INS-009': 2, 'INS-010': 9, 'INS-011': 12,
})

export const recetas = createStore<Receta[]>([
  { id: 'rec-1', tipo: 'Plato', sku: '1111175714', nombre: 'Milanesa de bife de chorizo en panko con spaghettis alfredo', rinde: 1, rindeUnidad: 'porción',
    versiones: [
      { numero: 1, desde: '2026-09-01', hasta: '2026-10-31', lineas: [{ ref: 'INS-003', neta: 230, merma: 15 }, { ref: 'INS-006', neta: 60, merma: 0 }, { ref: 'INS-007', neta: 1, merma: 0 }, { ref: 'INS-008', neta: 120, merma: 0 }] },
      { numero: 2, desde: '2026-11-01', lineas: [{ ref: 'INS-003', neta: 250, merma: 15 }, { ref: 'INS-006', neta: 60, merma: 0 }, { ref: 'INS-007', neta: 1, merma: 0 }, { ref: 'INS-008', neta: 120, merma: 0 }, { ref: 'sub-1', neta: 100, merma: 0 }] },
    ] },
  { id: 'rec-2', tipo: 'Plato', sku: '1011111757010', nombre: 'Papas fritas', rinde: 1, rindeUnidad: 'porción',
    versiones: [{ numero: 1, desde: '2026-11-01', lineas: [{ ref: 'INS-005', neta: 200, merma: 20 }, { ref: 'INS-002', neta: 60, merma: 0 }] }] },
  { id: 'rec-3', tipo: 'Plato', sku: '1011111757027', nombre: 'Puré de papa', rinde: 1, rindeUnidad: 'porción',
    versiones: [{ numero: 1, desde: '2026-11-01', lineas: [{ ref: 'INS-005', neta: 250, merma: 20 }, { ref: 'INS-010', neta: 30, merma: 0 }] }] },
  { id: 'sub-1', tipo: 'Sub-receta', sku: '', nombre: 'Salsa alfredo', rinde: 5, rindeUnidad: 'L',
    versiones: [{ numero: 1, desde: '2026-11-01', lineas: [{ ref: 'INS-009', neta: 3000, merma: 0 }, { ref: 'INS-010', neta: 500, merma: 0 }, { ref: 'INS-011', neta: 400, merma: 0 }] }] },
])

export const vigente = (r: Receta) => r.versiones[r.versiones.length - 1]
export const bruta = (l: Linea) => (l.merma >= 100 ? 0 : l.neta / (1 - l.merma / 100))

/** unidad de uso del renglón (insumo o sub-receta) */
export function unidadDe(ref: string, rs = recetas.get()): string {
  const i = insumos.get().find((x) => x.codigo === ref)
  if (i) return i.unidadUso
  const s = rs.find((x) => x.id === ref)
  return s ? unidadUsoSub(s) : ''
}
export const unidadUsoSub = (s: Receta) => (s.rindeUnidad === 'L' ? 'ml' : s.rindeUnidad === 'kg' ? 'g' : s.rindeUnidad)
const rindeEnUso = (s: Receta) => s.rinde * (s.rindeUnidad === 'L' || s.rindeUnidad === 'kg' ? 1000 : 1)

export function nombreDe(ref: string, rs = recetas.get()) {
  return insumos.get().find((x) => x.codigo === ref)?.nombre ?? rs.find((x) => x.id === ref)?.nombre ?? ref
}

/** costo por unidad de uso de un renglón */
export function costoUnit(ref: string, c = costos.get(), rs = recetas.get(), depth = 0): number {
  if (c[ref] !== undefined) return c[ref]
  const s = rs.find((x) => x.id === ref)
  if (!s || depth > 5) return 0
  return costoReceta(s, vigente(s), c, rs, depth + 1) / rindeEnUso(s)
}
export function costoReceta(_r: Receta, v: Version, c = costos.get(), rs = recetas.get(), depth = 0): number {
  return v.lineas.reduce((t, l) => t + bruta(l) * costoUnit(l.ref, c, rs, depth), 0)
}
