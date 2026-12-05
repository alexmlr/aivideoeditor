import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { Logo } from './Logo'

export function Layout() {
  const { perfil, session, sair } = useAuth()
  return (
    <>
      <header className="top">
        <Logo />
        <nav>
          <NavLink to="/" end>Editor</NavLink>
          {perfil?.role === 'admin' && <NavLink to="/admin">Admin</NavLink>}
        </nav>
        <span className="sp" />
        <div className="who">
          <span>{perfil?.nome || session?.user.email}</span>
          <button onClick={sair}>Sair</button>
        </div>
      </header>
      <Outlet />
    </>
  )
}
