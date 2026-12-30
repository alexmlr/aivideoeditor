// Estrutura das telas da plataforma (início, perfil, admin): menu lateral em vidro e barra do topo.
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { JanelasProjeto, useNovoProjeto } from '../editor/MeusProjetos'
import { AvisoSaldo } from './AvisoSaldo'
import { useMinhasEmpresas } from '../lib/empresas'
import { Icone } from './Icone'
import { Logo } from './Logo'
import { MenuConfig } from './MenuConfig'
import { MenuUsuario } from './MenuUsuario'

const TITULOS: [string, string][] = [
  ['/admin/analytics', 'Analytics'],
  ['/admin/usuarios', 'Usuários'],
  ['/admin/organizacoes', 'Organizações'],
  ['/admin/planos', 'Planos'],
  ['/admin/chaves', 'Chaves das APIs'],
  ['/admin/geral', 'Geral'],
  ['/admin/termos', 'Termos e privacidade'],
  ['/equipe', 'Equipe'],
  ['/conta', 'Meu perfil'],
  ['/assinatura', 'Assinatura'],
  ['/', 'Início'],
]

export function PlataformaLayout() {
  const { perfil } = useAuth()
  const { pathname } = useLocation()
  const novo = useNovoProjeto()
  const admin = perfil?.role === 'admin'
  const empresas = useMinhasEmpresas(perfil?.id, pathname)
  const titulo = TITULOS.find(([p]) => (p === '/' ? pathname === '/' : pathname.startsWith(p)))?.[1] ?? ''

  return (
    <div className="plat">
      <aside className="plat-menu vidro" aria-label="Menu principal">
        <Logo />
        <button type="button" className="btn-grad plat-novo" onClick={() => novo()}><Icone n="mais" tam={16} />Novo projeto</button>
        <nav>
          <span className="plat-grupo">Criar</span>
          <NavLink to="/" end><Icone n="inicio" />Início</NavLink>
          <NavLink to="/editor"><Icone n="editor" />Editor</NavLink>
          {admin && (
            <>
              <span className="plat-grupo">Administração</span>
              <MenuConfig />
            </>
          )}
          {!!empresas.empresas?.length && (
            <>
              <span className="plat-grupo">Empresa</span>
              <NavLink to="/equipe"><Icone n="equipe" />Equipe</NavLink>
            </>
          )}
          <span className="plat-grupo">Conta</span>
          <NavLink to="/conta"><Icone n="perfil" />Meu perfil</NavLink>
          <NavLink to="/assinatura"><Icone n="plano" />Assinatura</NavLink>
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
          <AvisoSaldo />
          <Outlet context={empresas} />
        </main>
      </div>
      <JanelasProjeto />
    </div>
  )
}
