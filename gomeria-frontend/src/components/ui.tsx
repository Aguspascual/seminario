import { useEffect, type ReactNode } from 'react'

export function Chip({ tone, children }: { tone: 'success' | 'warning' | 'info' | 'neutral' | 'error'; children: ReactNode }) {
  return <span className={`chip ${tone}`}>{children}</span>
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: readonly T[]; value: T; onChange: (t: T) => void }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t} role="tab" aria-selected={t === value} className={`tab ${t === value ? 'active' : ''}`} onClick={() => onChange(t)}>
          {t}
        </button>
      ))}
    </div>
  )
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])
  return (
    <div className="veil" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  )
}

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <div className="field">
      <label>{label}</label>
      {children}
      {error ? <div className="err">{error}</div> : hint ? <div className="hint">{hint}</div> : null}
    </div>
  )
}

export interface Column<T> {
  header: string
  render: (row: T) => ReactNode
  num?: boolean
}

export function DataTable<T>({ columns, rows, rowKey, empty = 'Sin resultados' }: { columns: Column<T>[]; rows: T[]; rowKey: (r: T) => string; empty?: string }) {
  if (!rows.length) return <div className="empty">{empty}</div>
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>{columns.map((c) => <th key={c.header} className={c.num ? 'num' : ''}>{c.header}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={rowKey(r)}>{columns.map((c) => <td key={c.header} className={c.num ? 'num' : ''}>{c.render(r)}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return <div className="note error" role="alert">{children}</div>
}

/** Barra de filtros (izquierda) + acciones (derecha). */
export function FilterBar({ filters, actions }: { filters?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="filters between">
      <div className="group">{filters}</div>
      <div className="actions">{actions}</div>
    </div>
  )
}

export function ConfirmModal({ title, confirmLabel, onConfirm, onClose, children }: { title: string; confirmLabel: string; onConfirm: () => void; onClose: () => void; children: ReactNode }) {
  return (
    <Modal title={title} onClose={onClose}>
      {children}
      <div className="footer-bar">
        <button className="btn secondary" onClick={onClose}>Cancelar</button>
        <button className="btn danger" onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </Modal>
  )
}

export function ExportButton({ onClick }: { onClick: () => void }) {
  return <button className="btn secondary" onClick={onClick}>Exportar a Excel</button>
}

export function Stat({ label, value, warn }: { label: string; value: ReactNode; warn?: boolean }) {
  return <div className={`stat ${warn ? 'warn' : ''}`}><b>{value}</b><span>{label}</span></div>
}
