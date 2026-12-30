// Página inicial: a tela de criação. O administrador troca, no alto, para o painel dele.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { Avatar } from '../components/Avatar'
import { Icone } from '../components/Icone'
import { supabase, type Perfil } from '../lib/supabase'
import { PainelCriador } from './inicio/PainelCriador'
import { SERVICOS, type StatusChave } from './admin/Chaves'

function saudacao() {
  const h = new Date().getHours()
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
}

function primeiroNome(nome: string | null | undefined) {
  return (nome || '').trim().split(/\s+/)[0] || ''
}

function PainelAdmin() {
  const { perfil } = useAuth()
  const [perfis, setPerfis] = useState<Perfil[] | null>(null)
  const [chaves, setChaves] = useState<StatusChave[] | null>(null)
  const [erro, setErro] = useState('')

  useEffect(() => {
    supabase.from('profiles').select('*').order('created_at', { ascending: false }).then(({ data, error }) => {
      if (error) setErro(error.message)
      else setPerfis(data as Perfil[])
    })
    supabase.rpc('chaves_status').then(({ data, error }) => {
      if (error) setErro(error.message)
      else setChaves(data as StatusChave[])
    })
  }, [])

  const n = (f: (p: Perfil) => boolean) => (perfis ? perfis.filter(f).length : '–')
  const numeros = [
    { t: 'Usuários', v: perfis ? perfis.length : '–', bg: 'var(--t2)' },
    { t: 'Ativos', v: n((p) => p.ativo), bg: 'var(--t4)' },
    { t: 'Bloqueados', v: n((p) => !p.ativo), bg: 'var(--t3)' },
    { t: 'Administradores', v: n((p) => p.role === 'admin'), bg: 'var(--t1)' },
  ]
  const faltando = chaves ? SERVICOS.filter((s) => !chaves.find((c) => c.servico === s.id)?.configurada) : []

  return (
    <div className="painel">
      <div className="painel-principal">
        <section className="hero">
          <span className="chip"><i />{saudacao()}{perfil?.nome ? ', ' + primeiroNome(perfil.nome) : ''}</span>
          <h1>Painel do administrador</h1>
          <div className="numeros">
            {numeros.map((x) => (
              <div key={x.t} className="numero" style={{ background: x.bg }}>
                <span>{x.t}</span>
                <b>{x.v}</b>
              </div>
            ))}
          </div>
        </section>
        {erro && <div className="msg err" role="alert">{erro}</div>}

        <section className="cartao vidro">
          <div className="cartao-topo">
            <h2>Usuários recentes</h2>
            <Link to="/admin/usuarios">Ver todos</Link>
          </div>
          <ul className="pessoas">
            {(perfis ?? []).slice(0, 6).map((p) => (
              <li key={p.id}>
                <Avatar caminho={p.avatar} nome={p.nome} email={p.email} tam={36} />
                <div><b>{p.nome || p.email}</b><span>{p.nome ? p.email : 'sem nome'}</span></div>
                <span className={'tag' + (p.role === 'admin' ? ' admin' : '')}>{p.role === 'admin' ? 'Admin' : 'Usuário'}</span>
                {!p.ativo && <span className="tag bloq">Bloqueado</span>}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <aside className="painel-lateral">
        <section className="cartao vidro">
          <div className="cartao-topo"><h2>Ações rápidas</h2></div>
          <div className="atalhos">
            <Link to="/admin/usuarios"><Icone n="mais" />Criar conta<Icone n="seta" tam={14} /></Link>
            <Link to="/admin/chaves"><Icone n="chave" />Chaves das APIs<Icone n="seta" tam={14} /></Link>
            <Link to="/editor"><Icone n="editor" />Abrir o editor<Icone n="seta" tam={14} /></Link>
          </div>
        </section>
        <section className="cartao vidro">
          <div className="cartao-topo">
            <h2>Chaves das APIs</h2>
            <Link to="/admin/chaves">Gerenciar</Link>
          </div>
          <ul className="servicos">
            {SERVICOS.map((s) => {
              const ok = chaves?.find((c) => c.servico === s.id)?.configurada
              return (
                <li key={s.id}>
                  <i className={ok ? 'ok' : chaves ? 'falta' : ''} />
                  <div><b>{s.nome}</b><span>{s.uso}</span></div>
                  <span className="estado">{chaves ? (ok ? 'configurada' : 'faltando') : '…'}</span>
                </li>
              )
            })}
          </ul>
          {faltando.length > 0 && <p className="nota">Sem essas chaves, a etapa correspondente do editor não funciona.</p>}
        </section>
      </aside>
    </div>
  )
}

export function Inicio() {
  const { perfil } = useAuth()
  const admin = perfil?.role === 'admin'
  const [aba, setAba] = useState<'criar' | 'admin'>('criar')
  return (
    <>
      {admin && (
        <div className="ini-abas" role="tablist">
          <button type="button" role="tab" aria-selected={aba === 'criar'} onClick={() => setAba('criar')}>Criar</button>
          <button type="button" role="tab" aria-selected={aba === 'admin'} onClick={() => setAba('admin')}>Painel do administrador</button>
        </div>
      )}
      {admin && aba === 'admin' ? <PainelAdmin /> : <PainelCriador saudacao={saudacao()} />}
    </>
  )
}
