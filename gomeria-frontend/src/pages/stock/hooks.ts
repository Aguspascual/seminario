import { comprobantes } from '../../data/compras'
import { insumos } from '../../data/maestros'
import { costos, recetas } from '../../data/recetas'
import { importaciones } from '../../data/ventas'
import { movimientos, movManuales, stockPorRef } from '../../data/stock'

/** Se suscribe a todo lo que mueve stock y devuelve movimientos + stock por ítem. */
export function useStock() {
  comprobantes.use(); importaciones.use(); movManuales.use(); recetas.use(); insumos.use(); costos.use()
  const movs = movimientos()
  return { movs, stock: stockPorRef(movs) }
}
