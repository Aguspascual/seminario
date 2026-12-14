import { createStore } from '../lib/store'

export interface Insumo { codigo: string; nombre: string; rubro: string; unidadCompra: string; unidadUso: string; factor: number; stockMin: number; activo: boolean }
export interface Unidad { nombre: string; unidadUso: string; factor: number; activo: boolean }
export interface Proveedor { razonSocial: string; cuit: string; condicionIva: string; condicionPago: string; dias: number; telefono: string; email: string; contacto: string; activo: boolean }
export interface ProductoVenta { sku: string; nombre: string; receta: string; }
export interface CuentaPlan { rama: 'Ingreso' | 'Egreso'; rubro: string; nombre: string; movimientos: number; activo: boolean; sistema?: boolean }
export interface CuentaBancaria { banco: string; tipo: string; alias: string; saldoInicial: number; fechaSaldo: string; saldoActual: number; activo: boolean }

export const RUBROS = ['Carnes', 'Verdulería', 'Almacén', 'Bebidas', 'Descartables', 'Limpieza']
export const CONDICIONES_IVA = ['Responsable Inscripto', 'Monotributo', 'Exento', 'Consumidor Final']

export const insumos = createStore<Insumo[]>([
  { codigo: 'INS-001', nombre: 'Harina 000', rubro: 'Almacén', unidadCompra: 'Bolsa 25 kg', unidadUso: 'g', factor: 25000, stockMin: 25000, activo: true },
  { codigo: 'INS-002', nombre: 'Aceite de girasol', rubro: 'Almacén', unidadCompra: 'Bidón 5 L', unidadUso: 'ml', factor: 5000, stockMin: 5000, activo: true },
  { codigo: 'INS-003', nombre: 'Bife de chorizo', rubro: 'Carnes', unidadCompra: 'Kilo', unidadUso: 'g', factor: 1000, stockMin: 5000, activo: true },
  { codigo: 'INS-004', nombre: 'Lata Coca-Cola 354 ml', rubro: 'Bebidas', unidadCompra: 'Caja 24 u', unidadUso: 'u', factor: 24, stockMin: 24, activo: true },
  { codigo: 'INS-005', nombre: 'Papa', rubro: 'Verdulería', unidadCompra: 'Kilo', unidadUso: 'g', factor: 1000, stockMin: 20000, activo: true },
  { codigo: 'INS-006', nombre: 'Pan panko', rubro: 'Almacén', unidadCompra: 'Bolsa 25 kg', unidadUso: 'g', factor: 25000, stockMin: 2000, activo: true },
  { codigo: 'INS-007', nombre: 'Huevo', rubro: 'Almacén', unidadCompra: 'Caja 24 u', unidadUso: 'u', factor: 24, stockMin: 60, activo: true },
  { codigo: 'INS-008', nombre: 'Spaghetti', rubro: 'Almacén', unidadCompra: 'Kilo', unidadUso: 'g', factor: 1000, stockMin: 5000, activo: true },
  { codigo: 'INS-009', nombre: 'Crema de leche', rubro: 'Almacén', unidadCompra: 'Bidón 5 L', unidadUso: 'ml', factor: 5000, stockMin: 5000, activo: true },
  { codigo: 'INS-010', nombre: 'Manteca', rubro: 'Almacén', unidadCompra: 'Kilo', unidadUso: 'g', factor: 1000, stockMin: 2000, activo: true },
  { codigo: 'INS-011', nombre: 'Queso parmesano', rubro: 'Almacén', unidadCompra: 'Kilo', unidadUso: 'g', factor: 1000, stockMin: 1000, activo: true },
])

export const unidades = createStore<Unidad[]>([
  { nombre: 'Bolsa 25 kg', unidadUso: 'g', factor: 25000, activo: true },
  { nombre: 'Bidón 5 L', unidadUso: 'ml', factor: 5000, activo: true },
  { nombre: 'Botella 750 ml', unidadUso: 'ml', factor: 750, activo: true },
  { nombre: 'Caja 24 u', unidadUso: 'u', factor: 24, activo: true },
  { nombre: 'Kilo', unidadUso: 'g', factor: 1000, activo: true },
])

export const proveedores = createStore<Proveedor[]>([
  { razonSocial: 'Molino del Sur', cuit: '30-XXXXXXXX-X', condicionIva: 'Responsable Inscripto', condicionPago: 'Cuenta corriente', dias: 15, telefono: '', email: '', contacto: '', activo: true },
  { razonSocial: 'Carnicería Don Pepe', cuit: '', condicionIva: 'Monotributo', condicionPago: 'Contado', dias: 0, telefono: '', email: '', contacto: '', activo: true },
  { razonSocial: 'Bebidas Sur', cuit: '30-XXXXXXXX-X', condicionIva: 'Responsable Inscripto', condicionPago: 'Contado', dias: 0, telefono: '', email: '', contacto: '', activo: true },
  { razonSocial: 'Verdulería La Esquina', cuit: '', condicionIva: 'Monotributo', condicionPago: 'Contado', dias: 0, telefono: '', email: '', contacto: '', activo: true },
  { razonSocial: 'Frigorífico Norte', cuit: '30-XXXXXXXX-X', condicionIva: 'Responsable Inscripto', condicionPago: 'Cuenta corriente', dias: 30, telefono: '', email: '', contacto: '', activo: true },
])

export const productosVenta = createStore<ProductoVenta[]>([
  { sku: '1111175714', nombre: 'Milanesa de bife de chorizo en panko con spaghettis alfredo', receta: 'rec-1' },
  { sku: '1011111757342', nombre: 'Plato fuera carta', receta: '' },
  { sku: '1011111757426', nombre: 'Postre fuera de carta', receta: '' },
  { sku: '1011111757010', nombre: 'Papas fritas', receta: 'rec-2' },
  { sku: '1011111757027', nombre: 'Puré de papa', receta: 'rec-3' },
])

export const planCuentas = createStore<CuentaPlan[]>([
  { rama: 'Egreso', rubro: 'Servicios', nombre: 'Luz', movimientos: 12, activo: true },
  { rama: 'Egreso', rubro: 'Impuestos', nombre: 'IIBB', movimientos: 4, activo: true },
  { rama: 'Egreso', rubro: 'Impuestos', nombre: 'Impuesto al débito y crédito', movimientos: 18, activo: true },
  { rama: 'Ingreso', rubro: 'Ventas', nombre: 'Depósitos de tarjeta', movimientos: 46, activo: true },
  { rama: 'Egreso', rubro: 'Proveedores', nombre: 'Proveedores', movimientos: 37, activo: true, sistema: true },
])

export const cuentasBancarias = createStore<CuentaBancaria[]>([
  { banco: 'Banco Provincia', tipo: 'Cuenta corriente', alias: 'gomeria.provincia', saldoInicial: 500000, fechaSaldo: '2026-01-01', saldoActual: 1284300, activo: true },
  { banco: 'Banco Galicia', tipo: 'Caja de ahorro', alias: 'gomeria.galicia', saldoInicial: 120000, fechaSaldo: '2026-01-01', saldoActual: 96450, activo: true },
])
