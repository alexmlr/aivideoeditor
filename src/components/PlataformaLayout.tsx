// Estrutura das telas da plataforma (início, perfil, admin): menu lateral em vidro e barra do topo.
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { Icone } from './Icone'
import { Logo } from './Logo'
import { MenuUsuario } from './MenuUsuario'

const TITULOS: [string, string][] = [
  ['/admin/usuarios', 'Usuários'],
  ['/admin/organizacoes', 'Organizações'],
  ['/admin/chaves', 'Chaves das APIs'],
  ['/conta', 'Meu perfil'],
  ['/', 'Início'],
]

export function PlataformaLayout() {
  const { perfil } = useAuth()
  const { pathname } = useLocation()
  const admin = perfil?.role === 'admin'
  const titulo = TITULOS.find(([p]) => (p === '/' ? pathname === '/' : pathname.startsWith(p)))?.[1] ?? ''

  return (
    <div className="plat">
      <aside className="plat-menu vidro" aria-label="Menu principal">
        <Logo />
        <Link to="/editor" className="btn-grad plat-novo"><Icone n="mais" tam={16} />Novo projeto</Link>
        <nav>
          <span className="plat-grupo">Criar</span>
          <NavLink to="/" end><Icone n="inicio" />Início</NavLink>
          <NavLink to="/editor"><Icone n="editor" />Editor</NavLink>
          {admin && (
            <>
              <span className="plat-grupo">Administração</span>
              <NavLink to="/admin/usuarios"><Icone n="equipe" />Usuários</NavLink>
              <NavLink to="/admin/organizacoes"><Icone n="empresa" />Organizações</NavLink>
              <NavLink to="/admin/chaves"><Icone n="chave" />Chaves das APIs</NavLink>
            </>
          )}
          <span className="plat-grupo">Conta</span>
          <NavLink to="/conta"><Icone n="perfil" />Meu perfil</NavLink>
        </nav>
      </aside>
      <div className="plat-corpo">
        <header className="plat-topo">
          <div className="plat-trilha">
            <b>{titulo}</b>
            {admin && pathname === '/' && <span>· Painel do administrador</span>}
          </div>
          <MenuUsuario />
        </header>
        <main className="plat-conteudo">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
