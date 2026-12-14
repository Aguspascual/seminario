const money = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', minimumFractionDigits: 2 })
export const fmtMoney = (n: number) => money.format(n).replace(/\s/g, ' ')
export const fmtNum = (n: number, d = 0) => n.toLocaleString('es-AR', { maximumFractionDigits: d })
export const fmtDate = (iso: string) => (iso ? iso.split('-').reverse().join('/') : '—')
export const today = () => new Date().toISOString().slice(0, 10)
export const round2 = (n: number) => Math.round(n * 100) / 100

/** Exporta filas a CSV (se abre en Excel). */
export function exportCsv(name: string, headers: string[], rows: (string | number)[][]) {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`
  const csv = [headers, ...rows].map((r) => r.map(esc).join(';')).join('\n')
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `${name}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
}
