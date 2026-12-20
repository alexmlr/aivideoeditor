// Página inicial: painel do usuário ou, para administradores, painel do administrador.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { Avatar } from '../components/Avatar'
import { Icone } from '../components/Icone'
import { Medidor } from '../components/Medidor'
import { dataCurta, pctRestante, useSaldo } from '../lib/creditos'
import { supabase, type Perfil } from '../lib/supabase'
import { useEditor } from '../editor/store'
import { SERVICOS, type StatusChave } from './admin/Chaves'

function saudacao() {
  const h = new Date().getHours()
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
}

function primeiroNome(nome: string | null | undefined) {
  return (nome || '').trim().split(/\s+/)[0] || ''
}

const ETAPAS = [
  { n: '01', ico: 'cortes', t: 'Cortes e validação', s: 'Transcrição, decupagem com IA e conferência com o roteiro', bg: 'var(--t1)' },
  { n: '02', ico: 'midia', t: 'Mídias e motions', s: 'Inserts do computador, Pixabay e YouTube CC, textos animados', bg: 'var(--t2)' },
  { n: '03', ico: 'exportar', t: 'Exportação', s: 'XML para Premiere e DaVinci e MP4 final na sua pasta', bg: 'var(--t3)' },
]

function CartaoCreditos() {
  const saldo = useSaldo()
  const pct = pctRestante(saldo)
  return (
    <section className="cartao vidro">
      <div className="cartao-topo"><h2>Créditos</h2></div>
      <div className="creditos">
        <Medidor pct={pct} tam={64} />
        {saldo ? (
          <div>
            <b>{saldo.restante.toLocaleString('pt-BR')}</b> de {saldo.total.toLocaleString('pt-BR')} restantes
            {saldo.org.renova_em && <small className="nota">Renova em {dataCurta(saldo.org.renova_em)}{saldo.org.tipo === 'corporativo' && saldo.org.nome ? ' · ' + saldo.org.nome : ''}</small>}
          </div>
        ) : (
          <p className="nota">Sem créditos no momento. Eles entram com um plano ativo.</p>
        )}
      </div>
    </section>
  )
}

function PainelUsuario() {
  const { perfil } = useAuth()
  const nFontes = useEditor((s) => s.fontes.length)
  const pronto = useEditor((s) => s.pronto)
  const nome = primeiroNome(perfil?.nome)

  return (
    <div className="painel">
      <div className="painel-principal">
        <section className="hero">
          <span className="chip"><i />{saudacao()}{nome ? ', ' + nome : ''}</span>
          <h1>O que vamos editar hoje?</h1>
          <div className="hero-acao vidro">
            <span className="hero-ico"><Icone n="enviar" tam={22} /></span>
            <div>
              <b>{nFontes > 0 ? 'Você tem um vídeo aberto no editor' : 'Comece pelo vídeo bruto'}</b>
              <span>O vídeo fica no seu computador. Só o áudio vai para a transcrição.</span>
            </div>
            <Link to={pronto ? '/cortes' : '/editor'} className="btn-grad">
              {nFontes > 0 ? 'Continuar edição' : 'Abrir o editor'}<Icone n="seta" tam={16} />
            </Link>
          </div>
          <div className="etapas">
            {ETAPAS.map((e) => (
              <div key={e.n} className="etapa vidro">
                <span className="etapa-ico" style={{ background: e.bg }}><Icone n={e.ico} /></span>
                <div><b>{e.t}</b><span>{e.s}</span></div>
              </div>
            ))}
          </div>
        </section>

        <section className="cartao vidro">
          <div className="cartao-topo"><h2>Projetos recentes</h2></div>
          <div className="vazio">
            <Icone n="pasta" tam={26} />
            <p>Em breve seus projetos ficam salvos automaticamente e aparecem aqui para você continuar de onde parou.</p>
          </div>
        </section>
      </div>
      <aside className="painel-lateral">
        <CartaoCreditos />
        <section className="cartao vidro">
          <div className="cartao-topo"><h2>Sua conta</h2></div>
          <div className="atalhos">
            <Link to="/conta"><Icone n="perfil" />Foto e nome<Icone n="seta" tam={14} /></Link>
            <Link to="/conta"><Icone n="escudo" />Senha e verificação em 2 etapas<Icone n="seta" tam={14} /></Link>
          </div>
        </section>
      </aside>
    </div>
  )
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
  return perfil?.role === 'admin' ? <PainelAdmin /> : <PainelUsuario />
}
