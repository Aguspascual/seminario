import { useState } from 'react'
import { Tabs } from '../../components/ui'
import ImportarVentas from './ImportarVentas'
import CargaManual from './CargaManual'
import SinReceta from './SinReceta'

const TABS = ['Importar ventas', 'Carga manual', 'Productos sin receta'] as const
type Tab = (typeof TABS)[number]

export default function VentasPage() {
  const [tab, setTab] = useState<Tab>('Importar ventas')
  return (
    <>
      <Tabs tabs={TABS} value={tab} onChange={setTab} />
      {tab === 'Importar ventas' && <ImportarVentas irASinReceta={() => setTab('Productos sin receta')} />}
      {tab === 'Carga manual' && <CargaManual />}
      {tab === 'Productos sin receta' && <SinReceta />}
    </>
  )
}
