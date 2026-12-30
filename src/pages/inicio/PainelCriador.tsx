// A tela inicial de quem edita: começar um vídeo, os projetos salvos neste navegador, a vitrine de templates e os exemplos.
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/AuthProvider'
import { Icone } from '../../components/Icone'
import { Medidor } from '../../components/Medidor'
import { escolherKit, useKits } from '../../editor/kits'
import { CartaoSalvo, ErroProjeto, SemProjetos, useNovoProjeto, verProjetos } from '../../editor/MeusProjetos'
import { CapaKit, useVitrine } from '../../editor/MiniMotion'
import { carregarProjetos, useProjetos } from '../../editor/projetos'
import { KITS } from '../../core/kitsProntos'
import { pctRestante, useSaldo } from '../../lib/creditos'
import { EXEMPLOS, type Exemplo } from './exemplos'
import './inicio.css'

/** Quantos projetos e templates aparecem antes de "ver todos". */
const PROJETOS = 8
const TEMPLATES = 8

function Cabecalho({ titulo, sub, acao, aoClicar }: { titulo: string; sub: string; acao?: string; aoClicar?: () => void }) {
  return (
    <header className="ini-cab">
      <div>
        <h2>{titulo}</h2>
        <p>{sub}</p>
      </div>
      {acao && <button type="button" className="ini-ver" onClick={aoClicar}>{acao}</button>}
    </header>
  )
}

function CartaoExemplo({ e }: { e: Exemplo }) {
  const ref = useRef<HTMLVideoElement>(null)
  const tocar = (sim: boolean) => {
    if (sim) void ref.current?.play().catch(() => {})
    else ref.current?.pause()
  }
  return (
    <figure className={'ini-ex ' + e.formato} onMouseEnter={() => tocar(true)} onMouseLeave={() => tocar(false)}>
      <div className="ini-quadro">
        {e.video ? <video ref={ref} src={e.video} muted loop playsInline preload="metadata" /> : <Icone n="editor" tam={30} />}
        {!e.video && <em>Em breve</em>}
      </div>
      <figcaption>
        <b>{e.titulo}</b>
        <small>{e.tipo}</small>
      </figcaption>
    </figure>
  )
}

function Vitrine() {
  const nova = useNovoProjeto()
  const grade = useRef<HTMLDivElement>(null)
  const [todos, setTodos] = useState(false)
  const atual = useKits((s) => s.atual)
  useVitrine(grade)
  return (
    <section>
      <Cabecalho
        titulo="Templates de motion"
        sub="Escolha um visual e comece um vídeo com ele"
        acao={todos ? 'Ver menos' : 'Ver todos (' + KITS.length + ')'}
        aoClicar={() => setTodos(!todos)}
      />
      <div className="ini-kits" ref={grade}>
        {(todos ? KITS : KITS.slice(0, TEMPLATES)).map((k) => (
          <button key={k.id} type="button" className="ini-kit" title={k.desc} onClick={() => nova(() => escolherKit(k.id))}>
            <CapaKit kit={k} />
            <span>
              <b>{k.n}</b>
              <small>{k.id === atual ? 'Em uso' : k.desc}</small>
            </span>
            <i>Usar</i>
          </button>
        ))}
      </div>
    </section>
  )
}

export function PainelCriador({ saudacao }: { saudacao: string }) {
  const { perfil } = useAuth()
  const nav = useNavigate()
  const nova = useNovoProjeto()
  const { carregado, lista } = useProjetos()
  const saldo = useSaldo()
  const nome = (perfil?.nome || '').trim().split(/\s+/)[0]

  useEffect(() => {
    void carregarProjetos()
  }, [])

  return (
    <div className="ini">
      <section className="ini-hero vidro">
        <div>
          <span className="chip"><i />{saudacao}{nome ? ', ' + nome : ''}</span>
          <h1>O que vamos criar hoje?</h1>
          <p>O vídeo fica no seu computador. Só o áudio vai para a transcrição.</p>
          <div className="ini-acoes">
            <button type="button" className="btn-grad" onClick={() => nova()}><Icone n="mais" tam={18} />Novo projeto</button>
            {lista[0] && <button type="button" className="ini-ver" onClick={() => nav('/editor')}>Abrir o editor<Icone n="seta" tam={15} /></button>}
          </div>
        </div>
        <button type="button" className="ini-saldo" onClick={() => nav('/assinatura')} title="Ver a assinatura e os créditos">
          <Medidor pct={pctRestante(saldo)} tam={56} />
          <span>
            <b>{saldo ? saldo.restante.toLocaleString('pt-BR') : '0'}</b>
            <small>créditos</small>
          </span>
        </button>
      </section>

      <section className="pr-local">
        <Cabecalho
          titulo="Meus projetos"
          sub="Salvos sozinhos neste computador"
          acao={lista.length > PROJETOS ? 'Ver todos (' + lista.length + ')' : undefined}
          aoClicar={() => verProjetos()}
        />
        <ErroProjeto />
        {lista.length ? (
          <div className="ini-projetos">
            {lista.slice(0, PROJETOS).map((r) => <CartaoSalvo key={r.id} r={r} />)}
          </div>
        ) : (
          carregado && <SemProjetos />
        )}
      </section>

      <Vitrine />

      <section>
        <Cabecalho titulo="Vídeos de exemplo" sub="O que dá para fazer por aqui" />
        <div className="ini-exemplos">
          {EXEMPLOS.map((e) => <CartaoExemplo key={e.titulo} e={e} />)}
        </div>
      </section>
    </div>
  )
}
