import { readSheet } from 'read-excel-file/browser'
import type { Parsed } from '../data/ventas'

type Cell = string | number | boolean | Date | null | undefined

function iso(v: Cell): string | null {
  if (v instanceof Date) return new Date(v.getTime() - v.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
  const s = String(v ?? '').trim()
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (m) return `${m[1]}-${m[2]}-${m[3]}`
  m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/)
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null
}
const txt = (v: Cell) => String(v ?? '').trim()
const num = (v: Cell) => (typeof v === 'number' ? v : Number(String(v ?? '').replace(',', '.')) || 0)

function parseCsv(text: string): Cell[][] {
  const sep = text.split('\n')[0].includes(';') ? ';' : ','
  return text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.length).map((l) => l.split(sep).map((c) => c.replace(/^"|"$/g, '').trim()))
}

export async function leerArchivo(file: File): Promise<Cell[][]> {
  if (/\.csv$/i.test(file.name)) return parseCsv(await file.text())
  return (await readSheet(file)) as Cell[][]
}

/**
 * Interpreta las dos planillas:
 *  - "Ventas por Producto" del bistró: fila 1 título, fila 2 = Nombre, Sku, una columna por día (AAAA-MM-DD).
 *  - Planilla propia: Fecha, Nombre o SKU, Cantidad (una fila por venta).
 */
export function interpretar(rows: Cell[][], archivo: string): Parsed {
  const head = rows.findIndex((r) => r.some((c) => /^(sku|fecha)$/i.test(txt(c))))
  if (head < 0) throw new Error('No encontré los encabezados. Se espera "Nombre, Sku, fechas…" o "Fecha, Nombre, SKU, Cantidad".')
  const h = rows[head].map((c) => txt(c).toLowerCase())

  if (h.includes('fecha')) {
    const iF = h.indexOf('fecha'), iN = h.findIndex((x) => /nombre|producto/.test(x)), iS = h.indexOf('sku'), iC = h.findIndex((x) => /cantidad/.test(x))
    if (iC < 0 || (iN < 0 && iS < 0)) throw new Error('La planilla propia necesita las columnas Fecha, Nombre o SKU, y Cantidad.')
    const lineas = rows.slice(head + 1).flatMap((r) => {
      const fecha = iso(r[iF]), cantidad = num(r[iC])
      return fecha && cantidad > 0 ? [{ fecha, sku: iS >= 0 ? txt(r[iS]) : '', nombre: iN >= 0 ? txt(r[iN]) : '', cantidad }] : []
    })
    return { origen: 'Planilla propia', archivo, lineas, productos: new Set(lineas.map((l) => l.sku || l.nombre.toLowerCase())).size }
  }

  const iN = h.indexOf('nombre'), iS = h.indexOf('sku')
  if (iS < 0) throw new Error('Falta la columna Sku.')
  const fechas = rows[head].map((c, i) => ({ i, f: iso(c) })).filter((x): x is { i: number; f: string } => !!x.f && x.i !== iS && x.i !== iN)
  if (!fechas.length) throw new Error('No encontré columnas de fecha (AAAA-MM-DD) en el encabezado.')
  const filas = rows.slice(head + 1).filter((r) => txt(r[iS]) || txt(r[iN]))
  const lineas = filas.flatMap((r) => fechas.flatMap(({ i, f }) => (num(r[i]) > 0 ? [{ fecha: f, sku: txt(r[iS]), nombre: txt(r[iN]), cantidad: num(r[i]) }] : [])))
  return { origen: 'Excel del bistró', archivo, lineas, productos: filas.length }
}

/** Planilla de ejemplo con el formato del bistró. */
export function ejemplo(productos: { sku: string; nombre: string }[]): Cell[][] {
  const dias = Array.from({ length: 7 }, (_, k) => iso(new Date(2026, 9, 29 - k))!)
  return [
    ['Ventas por Producto'],
    ['Nombre', 'Sku', ...dias],
    ...productos.map((p, n) => [`${p.nombre} `, p.sku, ...dias.map((_, k) => ((n + k) % 3 === 0 ? 0 : ((n * 3 + k * 5) % 11) + 1))]),
    ['Plato fuera carta', '1011111757342', ...dias.map((_, k) => (k % 2 ? 0 : 2))],
    ['Flan', '1111175718', ...dias.map((_, k) => (k % 3 === 0 ? 3 : 1))],
  ]
}
