// Menu da conta no canto superior direito: a foto do usuário; ao passar o mouse ou com o
// menu aberto, a foto vira o mostrador de créditos restantes (0 a 100%).
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { dataCurta, pctRestante, useAvisoSaldo, useSaldo } from '../lib/creditos'
import { useTema } from '../lib/tema'
import { Avatar } from './Avatar'
import { Medidor } from './Medidor'
import { Icone } from './Icone'

export function MenuUsuario({ tam = 36 }: { tam?: number }) {
  const { perfil, session, sair } = useAuth()
  const [aberto, setAberto] = useState(false)
  const [sobre, setSobre] = useState(false)
  const [tema, setTema] = useTema()
  const saldo = useSaldo()
  const pct = pctRestante(saldo)
  const aviso = useAvisoSaldo()
  const textoAviso = aviso && (aviso.nivel === 'zero' ? 'Seus créditos acabaram' : 'Seus créditos estão acabando')
  const caixa = useRef<HTMLDivElement>(null)
  const botao = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!aberto) return
    const fora = (e: MouseEvent) => {
      if (!caixa.current?.contains(e.target as Node)) setAberto(false)
    }
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAberto(false)
        botao.current?.focus()
      }
    }
    document.addEventListener('mousedown', fora)
    document.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('mousedown', fora)
      document.removeEventListener('keydown', tecla)
    }
  }, [aberto])

  const email = session?.user.email ?? ''
  const nome = perfil?.nome || email
  const admin = perfil?.role === 'admin'
  const escuro = tema === 'dark'
  const fechar = () => setAberto(false)
  const medidor = sobre || aberto

  return (
    <div className="menu-usuario" ref={caixa}>
      <button
        ref={botao}
        className={'mu-botao' + (medidor ? ' mostra-medidor' : '')}
        style={{ width: tam, height: tam }}
        aria-label={`Menu da conta (${nome})` + (pct == null ? '' : `, ${pct}% dos créditos restantes`) + (textoAviso ? `. ${textoAviso}` : '')}
        aria-haspopup="menu"
        aria-expanded={aberto}
        onClick={() => setAberto((a) => !a)}
        onMouseEnter={() => setSobre(true)}
        onMouseLeave={() => setSobre(false)}
        onFocus={() => setSobre(true)}
        onBlur={() => setSobre(false)}
      >
        <Avatar caminho={perfil?.avatar} nome={perfil?.nome} email={email} tam={tam} className="mu-foto" />
        <Medidor pct={pct} tam={tam} className="mu-medidor" />
        {aviso && <i className={'mu-alerta ' + aviso.nivel} aria-hidden="true" />}
      </button>

      {aberto && (
        <div className="mu-caixa vidro" role="menu" aria-label="Conta">
          <div className="mu-quem">
            <Avatar caminho={perfil?.avatar} nome={perfil?.nome} email={email} tam={40} />
            <div>
              <b>{nome}</b>
              <span>{perfil?.nome ? email : admin ? 'Administrador' : 'Usuário'}</span>
            </div>
          </div>

          <div className="mu-saldo">
            <Medidor pct={pct} tam={18} comTexto={false} />
            <span>Créditos</span>
            <b>{pct == null ? '—' : pct + '% restantes'}</b>
          </div>
          {saldo ? (
            <div className="mu-saldo-linhas">
              {saldo.org.tipo === 'corporativo' && <><span>Empresa</span><b className="corta">{saldo.org.nome}</b></>}
              <span>Restante</span><b>{saldo.restante.toLocaleString('pt-BR')}</b>
              <span>Do total de</span><b>{saldo.total.toLocaleString('pt-BR')}</b>
              {saldo.org.renova_em && <><span>Renova em</span><b>{dataCurta(saldo.org.renova_em)}</b></>}
            </div>
          ) : (
            <p className="mu-nota">Sem créditos no momento. Eles entram com um plano ativo.</p>
          )}

          {aviso && (
            <Link to="/assinatura" role="menuitem" className={'mu-aviso ' + aviso.nivel} onClick={fechar}>{textoAviso}. Adicionar créditos</Link>
          )}

          <div className="mu-sep" />
          <Link to="/" role="menuitem" onClick={fechar}><Icone n="inicio" />Início</Link>
          <Link to="/conta" role="menuitem" onClick={fechar}><Icone n="perfil" />Meu perfil</Link>
          <Link to="/assinatura" role="menuitem" onClick={fechar}><Icone n="plano" />Assinatura</Link>
          {admin && <Link to="/admin/analytics" role="menuitem" onClick={fechar}><Icone n="grafico" />Analytics</Link>}
          {admin && <Link to="/admin/usuarios" role="menuitem" onClick={fechar}><Icone n="equipe" />Usuários</Link>}
          {admin && <Link to="/admin/organizacoes" role="menuitem" onClick={fechar}><Icone n="empresa" />Organizações</Link>}
          {admin && <Link to="/admin/planos" role="menuitem" onClick={fechar}><Icone n="plano" />Planos</Link>}
          {admin && <Link to="/admin/chaves" role="menuitem" onClick={fechar}><Icone n="chave" />Chaves das APIs</Link>}
          <button role="menuitemcheckbox" aria-checked={escuro} className="mu-tema" onClick={() => setTema(escuro ? 'light' : 'dark')}>
            <Icone n="lua" />
            <span>Modo escuro</span>
            <i className={'interruptor' + (escuro ? ' on' : '')} aria-hidden="true" />
          </button>
          <div className="mu-sep" />
          <div className="mu-legal">
            <a href="/termos" target="_blank" rel="noreferrer" role="menuitem">Termos de uso</a>
            <a href="/privacidade" target="_blank" rel="noreferrer" role="menuitem">Privacidade</a>
          </div>
          <button role="menuitem" onClick={() => { fechar(); sair() }}><Icone n="sair" />Sair</button>
        </div>
      )}
    </div>
  )
}
