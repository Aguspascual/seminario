import { NavLink, Outlet } from 'react-router-dom'

const MENU = [
  ['Maestros', '/maestros'], ['Recetas', '/recetas'], ['Compras', '/compras'], ['Ventas', '/ventas'],
  ['Stock', '/stock'], ['Caja Lucas', '/caja'], ['Bancos', '/bancos'], ['Reportes', '/reportes'],
]

export default function Layout() {
  return (
    <>
      <header className="topbar">
        <span className="brand">La Gomería</span>
        <nav className="menu">
          {MENU.map(([label, to]) => <NavLink key={to} to={to} className={({ isActive }) => (isActive ? 'active' : '')}>{label}</NavLink>)}
        </nav>
      </header>
      <main className="page"><Outlet /></main>
    </>
  )
}
