import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { Logo } from './Logo'

export function Layout() {
  const { perfil, session, sair } = useAuth()
  const { pathname } = useLocation()
  // "Editor" fica marcado em todas as etapas (/, /cortes, ...), menos na área admin e na conta
  const noEditor = !pathname.startsWith('/admin') && !pathname.startsWith('/conta')
  return (
    <>
      <header className="top">
        <Logo />
        <nav>
          <NavLink to="/" className={() => (noEditor ? 'active' : '')}>Editor</NavLink>
          {perfil?.role === 'admin' && <NavLink to="/admin">Admin</NavLink>}
        </nav>
        <span className="sp" />
        <div className="who">
          <Link to="/conta" className="conta-link" title="Minha conta">{perfil?.nome || session?.user.email}</Link>
          {perfil?.role === 'admin' && (
            <Link to="/admin/chaves" className="icone" title="Chaves das APIs" aria-label="Chaves das APIs">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
            </Link>
          )}
          <button onClick={sair}>Sair</button>
        </div>
      </header>
      <Outlet />
    </>
  )
}
