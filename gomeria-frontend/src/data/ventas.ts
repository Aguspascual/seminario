import { createStore } from '../lib/store'
import { productosVenta } from './maestros'
import { costoUnit, recetas, bruta, type Receta } from './recetas'

export type Origen = 'Excel del bistró' | 'Planilla propia' | 'Carga manual'
export interface LineaVenta { fecha: string; sku: string; nombre: string; cantidad: number; recetaId?: string; version?: number; reemplazada?: boolean }
export interface Importacion { id: string; creada: string; origen: Origen; archivo: string; lineas: LineaVenta[]; anulada?: boolean }

export const importaciones = createStore<Importacion[]>([])

export const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase()
export const esArchivo = (o: Origen) => o !== 'Carga manual'

/** Versión de la receta vigente en una fecha (las ventas guardan la versión con la que se descontaron). */
export function versionEn(r: Receta, fecha: string) {
  return r.versiones.find((v) => v.desde <= fecha && (!v.hasta || fecha <= v.hasta)) ?? r.versiones.filter((v) => v.desde <= fecha).at(-1) ?? r.versiones[0] // fecha anterior a la primera versión: usa la primera
}

/** Busca el producto por SKU; si la fila no trae SKU, por nombre (spec 5.3). */
export function buscarProducto(sku: string, nombre: string) {
  const ps = productosVenta.get()
  if (sku) return ps.find((p) => p.sku === sku)
  return ps.find((p) => norm(p.nombre) === norm(nombre))
}

export function resolver(l: Pick<LineaVenta, 'fecha' | 'sku' | 'nombre'>): { recetaId?: string; version?: number } {
  const p = buscarProducto(l.sku, l.nombre)
  const r = p?.receta ? recetas.get().find((x) => x.id === p.receta) : undefined
  const v = r && versionEn(r, l.fecha)
  return r && v && v.lineas.length ? { recetaId: r.id, version: v.numero } : {}
}

/** Líneas vivas (no anuladas ni reemplazadas) de todas las importaciones. */
export const lineasVivas = (imps: Importacion[]) => imps.filter((i) => !i.anulada).flatMap((i) => i.lineas.filter((l) => !l.reemplazada).map((l) => ({ ...l, origen: i.origen, impId: i.id })))

/** Días ya importados por archivo, o fecha+producto ya cargados a mano. */
export function diasDuplicados(origen: Origen, lineas: { fecha: string; sku: string; nombre: string }[], imps = importaciones.get()) {
  const vivas = lineasVivas(imps)
  const dup = new Set<string>()
  for (const l of lineas) {
    const hit = esArchivo(origen)
      ? vivas.some((v) => esArchivo(v.origen) && v.fecha === l.fecha)
      : vivas.some((v) => v.origen === 'Carga manual' && v.fecha === l.fecha && (v.sku === l.sku && norm(v.nombre) === norm(l.nombre)))
    if (hit) dup.add(l.fecha)
  }
  return [...dup].sort()
}

/** Consumo de insumos (cantidad bruta) de un conjunto de líneas, según la versión de receta usada. */
export function consumo(lineas: { fecha: string; sku: string; nombre: string; cantidad: number; recetaId?: string; version?: number }[]) {
  const rs = recetas.get()
  const acc = new Map<string, number>()
  for (const l of lineas) {
    const r = rs.find((x) => x.id === l.recetaId)
    const v = r?.versiones.find((x) => x.numero === l.version)
    if (!r || !v) continue
    for (const li of v.lineas) acc.set(li.ref, (acc.get(li.ref) ?? 0) + bruta(li) * l.cantidad)
  }
  return [...acc.entries()].map(([ref, cantidad]) => ({ ref, cantidad, costo: cantidad * costoUnit(ref) })).sort((a, b) => b.costo - a.costo)
}

export interface Parsed { origen: Origen; archivo: string; lineas: { fecha: string; sku: string; nombre: string; cantidad: number }[]; productos: number }

export function confirmar(p: Parsed, modo: 'reemplazar' | 'omitir') {
  const dups = diasDuplicados(p.origen, p.lineas)
  let nuevas = p.lineas
  if (dups.length) {
    if (modo === 'omitir') nuevas = p.lineas.filter((l) => !dups.includes(l.fecha))
    else {
      // anula lo anterior de esos días y vuelve a importar
      importaciones.set((s) => s.map((imp) => (imp.anulada || esArchivo(imp.origen) !== esArchivo(p.origen) ? imp : {
        ...imp, lineas: imp.lineas.map((l) => (dups.includes(l.fecha) && (esArchivo(p.origen) || p.lineas.some((n) => n.fecha === l.fecha && n.sku === l.sku && norm(n.nombre) === norm(l.nombre))) ? { ...l, reemplazada: true } : l)),
      })))
    }
  }
  // SKU nuevo: se crea el producto de venta (sin receta)
  for (const l of nuevas) {
    if (l.sku && !buscarProducto(l.sku, l.nombre)) productosVenta.set((s) => [...s, { sku: l.sku, nombre: l.nombre.trim(), receta: '' }])
  }
  if (!nuevas.length) return 0
  importaciones.set((s) => [{ id: `imp-${Date.now()}`, creada: new Date().toISOString().slice(0, 10), origen: p.origen, archivo: p.archivo, lineas: nuevas.map((l) => ({ ...l, ...resolver(l) })) }, ...s])
  return nuevas.length
}

export const anularImportacion = (id: string) => importaciones.set((s) => s.map((i) => (i.id === id ? { ...i, anulada: true } : i)))
export const anularLinea = (impId: string, fecha: string, sku: string, nombre: string) =>
  importaciones.set((s) => s.map((i) => (i.id !== impId ? i : { ...i, lineas: i.lineas.map((l) => (l.fecha === fecha && l.sku === sku && l.nombre === nombre ? { ...l, reemplazada: true } : l)) })))

/** Líneas sin receta que ahora sí se pueden resolver. */
export function pendientesDeReproceso(imps = importaciones.get()) {
  return imps.filter((i) => !i.anulada).flatMap((i) => i.lineas.filter((l) => !l.reemplazada && !l.recetaId && resolver(l).recetaId))
}
export function reprocesar() {
  importaciones.set((s) => s.map((i) => (i.anulada ? i : { ...i, lineas: i.lineas.map((l) => (!l.reemplazada && !l.recetaId ? { ...l, ...resolver(l) } : l)) })))
}
