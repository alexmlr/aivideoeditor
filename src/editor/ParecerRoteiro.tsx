// O parecer da Zivo IA sobre o roteiro. Se ele veio em tópicos, é a lista da pessoa, com um sinal em cada assunto: falado, pela metade ou faltou. Se é um
// texto, são os pontos para conferir. Clicar num deles leva até o lugar dele nas falas, onde o mesmo apontamento aparece (Apontamento.tsx).
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { falados, fraseTexto, fraseTopicos, parecerTopicos, topicosDo, type Parecer, type ParecerTopico } from '../core/roteiroTopicos'
import { avaliarComparacao, type PontoAvaliado, type PontoComparacao } from '../core/validacao'
import { SINAL_PONTO } from './Apontamento'
import { Traco } from './ControleVoz'
import { irParaFala } from './irFala'
import { Sinal } from './SinalAssunto'
import { useEditor } from './store'
import './parecerRoteiro.css'

/** O parecer por assunto (null = ainda não comparou, ou o roteiro não era uma lista de tópicos). */
export function useParecerTopicos(): Parecer | null {
  const comparacao = useEditor((s) => s.comparacao)
  const usado = useEditor((s) => s.roteiroUsado)
  return useMemo(() => {
    const ts = comparacao && topicosDo(usado)
    return ts ? parecerTopicos(ts, comparacao) : null
  }, [comparacao, usado])
}
/** Os pontos da comparação, com os que os cortes já resolveram (null = ainda não comparou). */
export function usePontos(): PontoAvaliado[] | null {
  const comparacao = useEditor((s) => s.comparacao)
  const items = useEditor((s) => s.items)
  return useMemo(() => (comparacao ? avaliarComparacao(comparacao, items) : null), [comparacao, items])
}
const pendentes = (ps: PontoAvaliado[], tipo: PontoComparacao['tipo']) => ps.filter((x) => x.st === 'pendente' && x.c.tipo === tipo).length

/** O parecer numa frase curta: nos botões e no que a decupagem diz ao acabar. */
export function useResumoParecer(): string {
  const topicos = useParecerTopicos()
  const pontos = usePontos()
  if (topicos) return falados(topicos) + ' de ' + topicos.topicos.length + ' assuntos falados'
  const n = pontos?.filter((x) => x.st === 'pendente').length ?? 0
  return !pontos ? '' : n ? n + (n === 1 ? ' ponto' : ' pontos') + ' para conferir' : 'Nada para conferir'
}

/** Mostra o ponto nas falas: a agulha vai para a fala dele; o que faltou antes da primeira fala está no alto da lista. */
function irAoPonto(c: PontoComparacao) {
  const i = useEditor.getState().items.findIndex((x) => x.type === 'row' && x.sid === c.trecho)
  if (i >= 0) irParaFala(i)
  else document.querySelector('.rot')?.scrollTo({ top: 0, behavior: 'smooth' })
}

const ESTADO: Record<ParecerTopico['st'], string> = { falou: 'falado', parte: 'pela metade', faltou: 'faltou' }
const TIPO: Record<PontoComparacao['tipo'], string> = { faltou: 'faltou', diverge: 'diferente', a_mais: 'a mais' }

/** O anel do parecer: um pedaço para cada assunto, na ordem da lista. */
function Anel({ p }: { p: Parecer }) {
  const n = p.topicos.length
  const vao = n > 30 ? 1.2 : 2.6
  const cada = 100 / n
  return (
    <span className="panel">
      <svg viewBox="0 0 40 40" aria-hidden="true">
        {p.topicos.map((x, k) => (
          <circle key={k} className={x.st} cx="20" cy="20" r="16.500" pathLength="100" strokeDasharray={`${Math.max(0.6, cada - vao)} 100`} strokeDashoffset={-(k * cada + vao / 2)} />
        ))}
      </svg>
      <b>
        {falados(p)}
        <small>de {n}</small>
      </b>
    </span>
  )
}

/** Uma linha do parecer. Com ponto, ela é um botão que leva até ele. */
function Linha({ sinal, rotulo, tom, ponto, aoIr, children }: { sinal: ReactNode; rotulo?: string; tom?: string; ponto?: PontoComparacao; aoIr?: () => void; children: ReactNode }) {
  const dentro = (
    <>
      {sinal}
      <span>{children}</span>
      {rotulo && <em>{rotulo}</em>}
    </>
  )
  return (
    <li className={tom}>
      {ponto ? (
        <button type="button" title="Ver nas falas" onClick={() => (aoIr?.(), irAoPonto(ponto))}>
          {dentro}
        </button>
      ) : (
        <div>{dentro}</div>
      )}
    </li>
  )
}
const Selo = ({ tipo }: { tipo: PontoComparacao['tipo'] }) => (
  <i className="pselo">
    <Traco d={SINAL_PONTO[tipo]} />
  </i>
)
function LinhaPonto({ c, feito, aoIr }: { c: PontoComparacao; feito?: boolean; aoIr?: () => void }) {
  return (
    <Linha sinal={feito ? <Sinal st="falou" /> : <Selo tipo={c.tipo} />} rotulo={feito ? 'resolvido' : TIPO[c.tipo]} tom={feito ? 'feito' : 'pend'} ponto={c} aoIr={aoIr}>
      <b>{c.roteiro || c.gravado}</b>
      <small>{c.explicacao}</small>
    </Linha>
  )
}

/** O parecer inteiro. aoIr = antes de ir até um ponto (a janela se fecha, para o roteiro aparecer). */
export function ParecerRoteiro({ aoIr }: { aoIr?: () => void }) {
  const topicos = useParecerTopicos()
  const pontos = usePontos()
  if (!pontos) return null
  const n = (t: PontoComparacao['tipo']) => pendentes(pontos, t)
  const frase = topicos ? fraseTopicos(topicos) : fraseTexto(n('faltou'), n('diverge'), n('a_mais'))
  const tudo = topicos ? topicos.topicos.every((x) => x.st === 'falou') : !pontos.some((x) => x.st === 'pendente')
  return (
    <div className="parecer">
      <header className={tudo ? 'tudo' : undefined}>
        {topicos ? <Anel p={topicos} /> : <Sinal st={tudo ? 'falou' : 'parte'} />}
        <b>{frase}</b>
      </header>
      <div className="prola">
        <ul className={topicos && topicos.topicos.length > 6 ? 'duas' : undefined}>
          {topicos?.topicos.map((x, k) => (
            <Linha key={k} sinal={<Sinal st={x.st} />} rotulo={x.st === 'falou' ? undefined : ESTADO[x.st]} tom={x.st === 'falou' ? undefined : 'pend'} ponto={x.pontos[0]} aoIr={aoIr}>
              <b>{x.t}</b>
              {x.pontos.length > 0 && <small>{x.pontos.map((c) => c.explicacao).join(' ')}</small>}
            </Linha>
          ))}
          {topicos?.soltos.map((c, k) => <LinhaPonto key={'s' + k} c={c} aoIr={aoIr} />)}
          {!topicos && pontos.map(({ c, st }, k) => <LinhaPonto key={k} c={c} feito={st === 'resolvida'} aoIr={aoIr} />)}
        </ul>
      </div>
    </div>
  )
}

/** O parecer por assunto numa linha só: o que faltou e o que ficou pela metade. O que não couber vira um "+2", que abre o parecer. */
export function LinhaParecer({ p, aoAbrir }: { p: Parecer; aoAbrir: () => void }) {
  const faltas = useMemo(() => p.topicos.filter((x) => x.st !== 'falou'), [p])
  const ref = useRef<HTMLDivElement>(null)
  const [cabem, setCabem] = useState(faltas.length)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const medir = () => {
      // (a largura que cada um pede, mesmo que o nome esteja cortado agora)
      const larguras = [...el.querySelectorAll<HTMLElement>('[data-k]')].map((b) => {
        const nome = b.querySelector('span')!
        return b.getBoundingClientRect().width + nome.scrollWidth - nome.clientWidth
      })
      let [k, x] = [0, 0]
      for (; k < larguras.length; k++) {
        if (x + larguras[k] + (k < larguras.length - 1 ? 52 : 0) > el.clientWidth) break
        x += larguras[k] + 6
      }
      setCabem(Math.max(1, k))
    }
    medir()
    const ro = new ResizeObserver(medir)
    ro.observe(el)
    return () => ro.disconnect()
  }, [faltas])
  return (
    <div className="plinha" ref={ref}>
      {faltas.length ? (
        <>
          {faltas.map((x, k) => (
            <button key={k} type="button" data-k={k} className={k < cabem ? undefined : 'fora'} title={x.pontos[0]?.explicacao} onClick={() => irAoPonto(x.pontos[0])}>
              <Sinal st={x.st} />
              <span>{x.t}</span>
              <em>{ESTADO[x.st]}</em>
            </button>
          ))}
          {cabem < faltas.length && (
            <button type="button" className="mais" title="Ver o parecer" onClick={aoAbrir}>
              +{faltas.length - cabem}
            </button>
          )}
        </>
      ) : (
        <b>
          <Sinal st="falou" />
          {fraseTopicos(p)}
        </b>
      )}
    </div>
  )
}
