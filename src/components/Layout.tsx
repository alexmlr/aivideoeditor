// Estrutura das telas do editor: a barra do topo, com a mesma altura de antes, para não mudar
// o tamanho das janelas do editor. Só o visual e o menu do usuário são novos.
import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { Logo } from './Logo'
import { MenuUsuario } from './MenuUsuario'

export function EditorLayout() {
  const { perfil } = useAuth()
  return (
    <>
      <header className="top">
        <Logo />
        <nav>
          <NavLink to="/" end>Início</NavLink>
          <NavLink to="/editor" className="active">Editor</NavLink>
          {perfil?.role === 'admin' && <NavLink to="/admin/usuarios">Admin</NavLink>}
        </nav>
        <span className="sp" />
        <MenuUsuario tam={34} />
      </header>
      <Outlet />
    </>
  )
}
