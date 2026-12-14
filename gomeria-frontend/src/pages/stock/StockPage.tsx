import { useState } from 'react'
import { Tabs } from '../../components/ui'
import StockActual from './StockActual'
import Movimientos from './Movimientos'
import Produccion from './Produccion'
import Mermas from './Mermas'
import Inventario from './Inventario'

const TABS = ['Stock actual', 'Movimientos', 'Producción de sub-receta', 'Mermas y consumo interno', 'Inventario físico'] as const
type Tab = (typeof TABS)[number]

export default function StockPage() {
  const [tab, setTab] = useState<Tab>('Stock actual')
  return (
    <>
      <Tabs tabs={TABS} value={tab} onChange={setTab} />
      {tab === 'Stock actual' && <StockActual />}
      {tab === 'Movimientos' && <Movimientos />}
      {tab === 'Producción de sub-receta' && <Produccion />}
      {tab === 'Mermas y consumo interno' && <Mermas />}
      {tab === 'Inventario físico' && <Inventario />}
    </>
  )
}
