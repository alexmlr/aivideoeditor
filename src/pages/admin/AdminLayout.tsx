import { NavLink, Outlet } from 'react-router-dom'

export function AdminLayout() {
  return (
    <main className="page">
      <div className="card">
        <div className="seg abas" role="tablist">
          <NavLink to="/admin" end role="tab">Usuários</NavLink>
          <NavLink to="/admin/chaves" role="tab">Chaves das APIs</NavLink>
        </div>
        <Outlet />
      </div>
    </main>
  )
}
