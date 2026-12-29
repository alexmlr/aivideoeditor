// "Crie o template" → os templates que a Zivo IA criou: cada um em ação, com os vários tipos de motion. A pessoa dá o nome, usa no vídeo, guarda
// para os próximos projetos, exclui os que não quis e pede variações do que gostou.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { MUDANCAS_KIT, type MudancaKit } from '../core/direcaoKit'
import type { FichaKit } from '../core/kits'
import { MO_TPL, type TplId } from '../core/motion'
import { aoCancelar } from './aoCancelar'
import { BotaoFechar } from './BotaoFechar'
import { BotaoIA } from './BotaoIA'
import { Traco } from './ControleVoz'
import { criarVariacoes, custoVariar, guardarNovo, renomearNovo, tirarNovo, usarCriado, useCriacao, useCriados, verCriado, type Quantos } from './criacaoKit'
import { CustoEstimado } from './CustoEstimado'
import { somar } from './estimativaIA'
import { IconeIA } from './IconeIA'
import { IC_CERTO } from './iconesEdicao'
import { renomearKit } from './kits'
import { CapaKit, MiniTipo, useKitPronto, useVertical } from './MiniMotion'
import { removerKit, useMotion } from './motionEstado'
import { Escolha } from './PecasMeio'
import './escolhasEdicao.css'
import './criarTemplate.css'

const IC_LIXO = 'M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7M10.5 11v5M13.5 11v5'
const IC_GUARDA = 'M7.5 4.5h9a1.5 1.5 0 0 1 1.5 1.5v13.5l-6-4-6 4V6a1.5 1.5 0 0 1 1.5-1.5z'
const IC_LAPIS = 'M4.5 19.5l.9-4L15.9 5a1.9 1.9 0 0 1 2.7 0l.4.4a1.9 1.9 0 0 1 0 2.7L8.5 18.6zM14.2 6.7l3.1 3.1'
/** Os tipos que mostram um template: os do dia a dia e, no fim, três momentos de impacto. */
const TIPOS: TplId[] = ['tt', 'nb', 'ls', 'let', 'cx', 'qt', 'nc', 'gb', 'en', 'xq', 'xn', 'xz']
/** Os nomes que não cabem embaixo de uma miniatura. */
const CURTO: Partial<Record<TplId, string>> = { nb: 'Número', xq: 'Manchete', xz: 'Zoom' }

export function JanelaCriacoes() {
  const vista = useCriacao((s) => s.vista)
  const criados = useCriados()
  // (o que estava aberto pode ter sido apagado em outro lugar)
  return vista && criados.length ? <Janela criados={criados} vista={vista} /> : null
}
/** Na ordem em que ela os viu: guardar um não o tira do lugar. Os que chegam depois entram na frente. */
function useNaOrdem(criados: { k: FichaKit; novo: boolean }[]) {
  const [ordem, setOrdem] = useState(() => criados.map((c) => c.k.id))
  const chegaram = criados.map((c) => c.k.id).filter((id) => !ordem.includes(id))
  if (chegaram.length) setOrdem([...chegaram, ...ordem])
  return useMemo(() => [...criados].sort((a, b) => ordem.indexOf(a.k.id) - ordem.indexOf(b.k.id)), [criados, ordem])
}

function Janela({ criados: todos, vista }: { criados: { k: FichaKit; novo: boolean }[]; vista: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  const criados = useNaOrdem(todos)
  const i = Math.max(0, criados.findIndex((c) => c.k.id === vista))
  const { k, novo } = criados[i]
  const pedindo = useCriacao((s) => s.pedindo)
  const { ocupado, barra } = useMotion()
  const fechar = () => verCriado(null)
  useLayoutEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal()
  }, [])
  const lista = useRef<HTMLDivElement>(null)
  // as novas chegam no alto da lista
  useEffect(() => {
    lista.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' })
  }, [k.id])
  const excluir = () => {
    verCriado((criados[i + 1] ?? criados[i - 1])?.k.id ?? null)
    if (novo) tirarNovo(k.id)
    else removerKit(k.id)
  }
  const nNovos = criados.filter((c) => c.novo).length
  return createPortal(
    <dialog
      ref={ref}
      className="trfoco rotfoco"
      aria-label="Suas criações"
      onCancel={aoCancelar(fechar)}
      // (os atalhos do editor ficam quietos enquanto ela está aberta)
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => e.target === e.currentTarget && fechar()}
    >
      <div className="trjan rotjan cwjan pr-api">
        <header className="trtopo">
          <span className="blic" aria-hidden="true">
            <IconeIA />
          </span>
          <div>
            <b>Suas criações</b>
            <span>Guarde os templates de que gostou para usar em qualquer projeto e peça variações quando quiser.</span>
          </div>
          <BotaoFechar aoClicar={fechar} />
        </header>
        <div className="cwcorpo">
          <div className="cwlista" ref={lista} role="group" aria-label="Templates criados">
            {Array.from({ length: pedindo }, (_, x) => <span key={x} className="cwvem" aria-hidden="true" />)}
            {criados.map((c) => (
              <button key={c.k.id} type="button" aria-pressed={c.k.id === k.id} title={c.k.n + '\n' + c.k.desc} onClick={() => verCriado(c.k.id)}>
                <CapaKit kit={c.k} />
                <span>
                  <b>{c.k.n}</b>
                  {c.novo ? <em>Novo</em> : <Traco d={IC_GUARDA} />}
                </span>
              </button>
            ))}
          </div>
          <Palco key={k.id} k={k} />
          <div className="cwlado">
            <Ficha key={k.id} k={k} novo={novo} excluir={excluir} />
            <Variar k={k} pct={pedindo && barra ? barra.pct : null} parado={ocupado} />
          </div>
        </div>
        {nNovos > 0 && (
          <p className="cwnota">
            {nNovos === 1 ? 'O template marcado como novo ainda não está em Meus templates.' : 'Os ' + nNovos + ' marcados como novos ainda não estão em Meus templates.'}
          </p>
        )}
      </div>
    </dialog>,
    document.body,
  )
}

/** Ele em ação: todos os tipos em sequência ou, com um clique embaixo, um só. */
function Palco({ k }: { k: FichaKit }) {
  const [tipo, setTipo] = useState<TplId | null>(null)
  const pronto = useKitPronto(k)
  const pe = useVertical()
  return (
    <div className="cwmeio">
      <div className="cwpalco">
        <span>{tipo ? <MiniTipo key={tipo} kit={k} tpl={tipo} pronto={pronto} larg={960} alto={600} /> : <CapaKit kit={k} viva />}</span>
      </div>
      <div className={'cwtipos' + (pe ? ' pe' : '')} role="group" aria-label="Tipos de motion">
        {TIPOS.map((t) => (
          <button key={t} type="button" aria-pressed={tipo === t} title={MO_TPL[t].n + ' · ' + MO_TPL[t].uso} onClick={() => setTipo(tipo === t ? null : t)}>
            <MiniTipo kit={k} tpl={t} pronto={pronto} larg={208} alto={130} direto />
            <b>{CURTO[t] ?? MO_TPL[t].n}</b>
          </button>
        ))}
      </div>
    </div>
  )
}

function Ficha({ k, novo, excluir }: { k: FichaKit; novo: boolean; excluir: () => void }) {
  const [n, setN] = useState(k.n)
  const [certeza, setCerteza] = useState(false)
  useEffect(() => {
    if (!certeza) return
    const t = setTimeout(() => setCerteza(false), 4000)
    return () => clearTimeout(t)
  }, [certeza])
  const nomear = (escrito: string) => {
    const v = escrito.trim()
    if (v && v !== k.n) (novo ? renomearNovo : renomearKit)(k.id, v)
    setN(v || k.n)
  }
  const { fundo, tinta, destaque, destaque2, extra } = k.cores
  return (
    <section className="cwficha" aria-label="O template">
      <label className="cwnome" title="Mudar o nome">
        <input type="text" maxLength={28} aria-label="Nome do template" value={n} onChange={(e) => setN(e.target.value)} onBlur={(e) => nomear(e.currentTarget.value)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
        <Traco d={IC_LAPIS} />
      </label>
      <p>{k.desc}</p>
      <div className="cwde">
        <span className="ctcores" aria-hidden="true">
          {[fundo, tinta, destaque, destaque2, extra].map((c, i) => (
            <i key={i} style={{ '--c': c } as CSSProperties} />
          ))}
        </span>
        {k.de && <small title={'Criado a partir de ' + k.de}>de {k.de}</small>}
      </div>
      <button type="button" className="vzgrad local" onClick={() => usarCriado(k.id)}>
        <Traco d={IC_CERTO} />
        <span>Usar no meu vídeo</span>
      </button>
      <div className="cwbts">
        {novo ? (
          <button type="button" className="mebt" title="Fica em Meus templates, para os próximos projetos" onClick={() => guardarNovo(k.id)}>
            <Traco d={IC_GUARDA} />
            Guardar
          </button>
        ) : (
          <span className="cwguardado">
            <Traco d={IC_GUARDA} />
            Guardado
          </span>
        )}
        <button type="button" className={'mebt apaga' + (certeza ? ' certeza' : '')} onClick={() => (certeza ? excluir() : setCerteza(true))}>
          <Traco d={IC_LIXO} />
          {certeza ? 'Clique de novo' : 'Excluir'}
        </button>
      </div>
    </section>
  )
}

const QUANTAS: { id: string; n: string }[] = [1, 2, 3].map((n) => ({ id: String(n), n: String(n) }))
/** Outros templates a partir deste: o que mudar e quantos. */
function Variar({ k, pct, parado }: { k: FichaKit; pct: number | null; parado: boolean }) {
  const [mudar, setMudar] = useState<MudancaKit[]>([])
  const [livre, setLivre] = useState('')
  const [quantos, setQuantos] = useState<Quantos>(2)
  const erro = useCriacao((s) => s.erro)
  const v = useMemo(() => ({ de: k, mudar, livre, quantos }), [k, mudar, livre, quantos])
  const est = useMemo(() => somar(custoVariar(v)), [v])
  return (
    <section className="cwvaria" aria-label="Criar variações">
      <h3>Criar variações</h3>
      <div className="cwmuda" role="group" aria-label="O que mudar">
        {MUDANCAS_KIT.map((m) => (
          <button key={m.id} type="button" className="espil" aria-pressed={mudar.includes(m.id)} disabled={parado} onClick={() => setMudar((ja) => (ja.includes(m.id) ? ja.filter((x) => x !== m.id) : [...ja, m.id]))}>
            {m.n}
          </button>
        ))}
      </div>
      <label className="espede">
        <Traco d={IC_LAPIS} />
        <input type="text" maxLength={300} aria-label="O que mais mudar" placeholder="Ou conte o que mudar" disabled={parado} value={livre} onChange={(e) => setLivre(e.target.value)} />
      </label>
      <div className="ctqtd">
        <span>Quantas</span>
        <Escolha rotulo="Quantas variações" atual={String(quantos)} escolher={(x) => !parado && setQuantos(+x as Quantos)} opcoes={QUANTAS} />
      </div>
      <div className="vzacao">
        {erro && (
          <p className="vzerro" role="alert">
            {erro}
          </p>
        )}
        <BotaoIA pct={pct} off={parado} aoClicar={() => void criarVariacoes(v)}>
          {pct != null ? 'Criando… ' + Math.round(pct * 100) + '%' : 'Criar ' + (quantos === 1 ? 'uma variação' : quantos + ' variações')}
        </BotaoIA>
        {pct == null && <CustoEstimado est={est} rotulo="Custo estimado" />}
      </div>
    </section>
  )
}
