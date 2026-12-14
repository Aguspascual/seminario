import { useMemo, useRef, useState } from 'react'
import { Chip, ConfirmModal, DataTable, ErrorNote, ExportButton, Stat } from '../../components/ui'
import { exportCsv, fmtDate, fmtMoney, fmtNum } from '../../lib/format'
import { ejemplo, interpretar, leerArchivo } from '../../lib/parseVentas'
import { productosVenta } from '../../data/maestros'
import { nombreDe, unidadDe } from '../../data/recetas'
import { anularImportacion, confirmar, consumo, diasDuplicados, importaciones, resolver, type Importacion, type Parsed } from '../../data/ventas'

const periodo = (ds: string[]) => (ds.length ? `${fmtDate(ds[0])} al ${fmtDate(ds[ds.length - 1])}` : '—')

export default function ImportarVentas({ irASinReceta }: { irASinReceta: () => void }) {
  const [parsed, setParsed] = useState<Parsed | null>(null)
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  const [modo, setModo] = useState<'reemplazar' | 'omitir'>('reemplazar')
  const [anular, setAnular] = useState<Importacion | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const imps = importaciones.use()
  productosVenta.use()

  async function onFile(f?: File) {
    if (!f) return
    setOk(''); setError('')
    try { setParsed(interpretar(await leerArchivo(f), f.name)) } catch (e) { setParsed(null); setError((e as Error).message) }
    if (input.current) input.current.value = ''
  }
  const usarEjemplo = () => { setOk(''); setError(''); setParsed(interpretar(ejemplo(productosVenta.get().filter((p) => p.sku)), 'ventas-por-producto-ejemplo.xlsx')) }
  const modelo = () => exportCsv('planilla-ventas-modelo', ['Fecha', 'Nombre', 'SKU', 'Cantidad'], [['2026-10-29', 'Papas fritas', '1011111757010', 3], ['2026-10-29', 'Flan', '', 2]])

  // vista previa
  const prev = useMemo(() => {
    if (!parsed) return null
    const resueltas = parsed.lineas.map((l) => ({ ...l, ...resolver(l) }))
    const dias = [...new Set(parsed.lineas.map((l) => l.fecha))].sort()
    const dups = diasDuplicados(parsed.origen, parsed.lineas)
    const clave = (l: { sku: string; nombre: string }) => l.sku || l.nombre.toLowerCase()
    const sinReceta = new Map(resueltas.filter((l) => !l.recetaId).map((l) => [clave(l), l]))
    const conReceta = new Set(resueltas.filter((l) => l.recetaId).map(clave))
    const aplicadas = modo === 'omitir' ? resueltas.filter((l) => !dups.includes(l.fecha)) : resueltas
    return { dias, dups, sinReceta: [...sinReceta.values()], conReceta: conReceta.size, consumo: consumo(aplicadas), egresos: new Set(aplicadas.map((l) => l.fecha)).size }
  }, [parsed, modo, imps])

  function confirmarImport() {
    if (!parsed) return
    const n = confirmar(parsed, modo)
    setOk(n ? `Importación confirmada: ${n} líneas de venta, un egreso por día (${prev!.egresos} en total).` : 'No se importó nada: todos los días ya estaban importados.')
    setParsed(null)
  }

  return (
    <>
      <div className="card card-pad">
        <h2>Importar ventas</h2>
        <p className="muted" style={{ marginTop: 0 }}>Excel “Ventas por Producto” del sistema del bistró, o una planilla propia con fecha, nombre o SKU y cantidad. Cada importación genera un egreso de insumos por día, según la receta.</p>
        <div className="drop">
          <p style={{ margin: '0 0 12px' }}>{parsed ? <>Archivo: <b>{parsed.archivo}</b> · {parsed.origen}</> : 'Elegí un archivo .xlsx o .csv'}</p>
          <div className="actions" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
            <input ref={input} type="file" accept=".xlsx,.csv" hidden onChange={(e) => onFile(e.target.files?.[0])} />
            <button className="btn" onClick={() => input.current?.click()}>{parsed ? 'Cambiar archivo' : 'Seleccionar archivo'}</button>
            <button className="btn secondary" onClick={usarEjemplo}>Usar archivo de ejemplo</button>
            <button className="btn secondary" onClick={modelo}>Descargar planilla propia modelo</button>
          </div>
        </div>
        {error && <ErrorNote>{error}</ErrorNote>}
        {ok && <div className="note">{ok}</div>}
      </div>

      {parsed && prev && (
        <div className="card card-pad">
          <h2>Vista previa</h2>
          <p className="muted" style={{ marginTop: 0 }}>Período detectado: {periodo(prev.dias)}</p>
          <div className="stats">
            <Stat label="Productos con receta" value={prev.conReceta} />
            <Stat label="Sin receta (no mapeados)" value={prev.sinReceta.length} warn={prev.sinReceta.length > 0} />
            <Stat label="Días ya importados" value={`${prev.dups.length} de ${prev.dias.length}`} warn={prev.dups.length > 0} />
            <Stat label="Productos en el archivo" value={parsed.productos} />
          </div>

          {prev.dups.length > 0 && (
            <div className="note" style={{ background: 'var(--warning-light)', color: 'var(--warning)' }}>
              <b>Hay días que ya fueron importados:</b> {prev.dups.map(fmtDate).join(', ')}
              <label className="radio"><input type="radio" checked={modo === 'reemplazar'} onChange={() => setModo('reemplazar')} /> Reemplazar: anula la importación anterior de esos días y vuelve a importarlos</label>
              <label className="radio"><input type="radio" checked={modo === 'omitir'} onChange={() => setModo('omitir')} /> Omitir: importa solo los días nuevos</label>
            </div>
          )}

          <h2 style={{ marginTop: 20 }}>Consumo de insumos resultante</h2>
          <DataTable rowKey={(c) => c.ref} rows={prev.consumo} empty="Sin consumo: ningún producto tiene receta todavía." columns={[
            { header: 'Insumo', render: (c) => nombreDe(c.ref) }, { header: 'Consumo', num: true, render: (c) => `${fmtNum(c.cantidad, 1)} ${unidadDe(c.ref)}` }, { header: 'Costo', num: true, render: (c) => fmtMoney(c.costo) },
          ]} />

          {prev.sinReceta.length > 0 && <>
            <h2 style={{ marginTop: 20 }}>No mapeados</h2>
            <p className="muted" style={{ marginTop: 0 }}>No descuentan stock hasta que se les asigne una receta; después se pueden reprocesar.</p>
            <DataTable rowKey={(l) => l.sku + l.nombre} rows={prev.sinReceta} columns={[{ header: 'Producto', render: (l) => l.nombre || '—' }, { header: 'SKU', render: (l) => l.sku || 'Sin SKU' }]} />
          </>}

          <p className="muted">Se generará un egreso por día, {prev.egresos} en total.</p>
          <div className="footer-bar">
            <button className="btn secondary" onClick={() => setParsed(null)}>Cancelar</button>
            {prev.sinReceta.length > 0 && <button className="btn secondary" onClick={irASinReceta}>Asignar recetas</button>}
            <button className="btn" onClick={confirmarImport}>Confirmar importación</button>
          </div>
        </div>
      )}

      <div className="card">
        <div className="filters between">
          <h2 style={{ margin: 0 }}>Importaciones</h2>
          <ExportButton onClick={() => exportCsv('Importaciones de ventas', ['Importada', 'Origen', 'Archivo', 'Período', 'Líneas', 'Estado'], imps.map((i) => [fmtDate(i.creada), i.origen, i.archivo, periodo(fechas(i)), i.lineas.length, i.anulada ? 'Anulada' : 'Confirmada']))} />
        </div>
        <DataTable rowKey={(i) => i.id} rows={imps} empty="Todavía no hay ventas importadas." columns={[
          { header: 'Importada', render: (i) => fmtDate(i.creada) }, { header: 'Origen', render: (i) => i.origen }, { header: 'Archivo', render: (i) => i.archivo },
          { header: 'Período', render: (i) => periodo(fechas(i)) }, { header: 'Días', num: true, render: (i) => fechas(i).length },
          { header: 'Sin receta', num: true, render: (i) => i.lineas.filter((l) => !l.recetaId && !l.reemplazada).length },
          { header: 'Estado', render: (i) => <Chip tone={i.anulada ? 'error' : 'success'}>{i.anulada ? 'Anulada' : 'Confirmada'}</Chip> },
          { header: '', render: (i) => !i.anulada && <button className="btn danger small" onClick={() => setAnular(i)}>Anular</button> },
        ]} />
      </div>
      {anular && (
        <ConfirmModal title="Anular importación" confirmLabel="Anular importación" onClose={() => setAnular(null)} onConfirm={() => { anularImportacion(anular.id); setAnular(null) }}>
          <p>¿Anular la importación de <b>{anular.archivo}</b> ({periodo(fechas(anular))})? Se revierten todos sus egresos de insumos.</p>
        </ConfirmModal>
      )}
    </>
  )
}
const fechas = (i: Importacion) => [...new Set(i.lineas.map((l) => l.fecha))].sort()
