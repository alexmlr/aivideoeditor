// Roteiro (igual ao protótipo). Nos Cortes: clicar numa palavra corta só ela, arrastar corta várias, clicar no
// espaço vazio da fala (ou na tesoura) corta a fala inteira. Ao soltar, toca a versão cortada da fala. Respiro antes
// e depois, lápis para quebrar a fala, "Editar blocos" com + e −. A fala que toca fica a 15% do topo da lista.
// Na Validação: só o texto mantido, sem edição, com o que a comparação com o roteiro ainda aponta.
// Nos Inserts: só o texto mantido; clicar ou arrastar sobre as palavras seleciona o termo da busca, e a coluna VÍDEO
// tem o insert de cada fala.
// No Motion: só o texto mantido; clicar ou arrastar sobre as palavras marca o que vira motion, clicar no espaço vazio
// marca a fala inteira; soltar um template numa fala fixa o template dela. A etiqueta ✦ abre o editor do motion.
import { Fragment, memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ajustarRespiro, alternarCorte, inicioFala, juntarComAcima, novoBloco, quebrarFala, removerBloco, renomearBloco, setWord,
} from '../core/cortes'
import { rowKeepDur } from '../core/trechos'
import { avaliarComparacao, type PontoComparacao } from '../core/validacao'
import { moFalaDe, ehTpl, type Motion, type Pedido } from '../core/motion'
import type { Banda, Fala, ItemRoteiro } from '../core/tipos'
import { trechosAgora, useAgora, useTrechos } from './agora'
import { marcarPalavra } from './buscaInserts'
import { CelulaInsert } from './CelulaInsert'
import { usePool } from './pool'
import { ColunaPool } from './ColunaPool'
import { alternarFalaMo, marcarPalavraMo, soltarMarcacao, soltarTemplate, useMotion } from './motionEstado'
import { EditorMotion, EtiquetaMotion, PainelPedido } from './MotionRoteiro'
import { fmtDur } from './formato'
import { previaAtual } from './previa'
import { useEditor } from './store'

const ALTURA_FALA = 0.15

/** Toca a versão cortada a partir do início da fala i (lida do estado mais recente). */
function tocarFala(i: number) {
  const { items, fontes, fps, ranges } = trechosAgora()
  const it = items[i] as Fala | undefined
  const p = previaAtual.p
  if (!it || !p) return
  const s = inicioFala(it, fontes, ranges, fps)
  if (s != null) p.tocarDe(s)
}

const editar = (fn: (items: ItemRoteiro[]) => ItemRoteiro[]) => {
  const ed = useEditor.getState()
  ed.setItems(fn(ed.items))
}

// arrastar sobre as palavras: o modo (cortar ou devolver) vem da 1ª palavra
const arraste: { fala: number | null; cortar: boolean } = { fala: null, cortar: true }
// Inserts: arrastar sobre as palavras seleciona (ou tira da seleção, conforme a 1ª palavra)
const selecao: { uid: number | null; marcar: boolean } = { uid: null, marcar: true }
// Motion: arrastar sobre as palavras marca (ou desmarca, conforme a 1ª palavra) o que vira motion
const marcacao: { uid: number | null; liga: boolean } = { uid: null, liga: true }

function aplicarPalavra(i: number, wi: number, cortar: boolean) {
  editar((items) => setWord(items, i, wi, cortar))
  // todas as palavras cortadas: a fala inteira vira cortada e o arraste para
  if ((useEditor.getState().items[i] as Fala).cut) arraste.fala = null
}

export type ModoRoteiro = 'cut' | 'val' | 'ed' | 'mo'

/** Motion: os motions de cada fala (pela hora em que entram), a fala marcada e o motion aberto. */
function useMotionsPorFala(modo: ModoRoteiro, items: ItemRoteiro[]) {
  const motions = useEditor((s) => s.motions)
  const peds = useEditor((s) => s.moPeds)
  return useMemo(() => {
    const porFala = new Map<number, Motion[]>()
    const ped = new Map<number, Pedido>()
    if (modo !== 'mo') return { porFala, ped }
    for (const m of motions) {
      const it = moFalaDe(items, m.srcT)
      if (!it || it.uid == null) continue
      porFala.set(it.uid, [...(porFala.get(it.uid) || []), m])
    }
    porFala.forEach((l) => l.sort((a, b) => a.srcT - b.srcT))
    for (const p of peds) if (p.sel.length) ped.set(p.uid, p)
    return { porFala, ped }
  }, [modo, motions, peds, items])
}

/** Apontamentos da comparação que ainda estão pendentes, já arrumados por fala (estáveis enquanto nada muda). */
function useApontamentos(modo: ModoRoteiro, items: ItemRoteiro[]) {
  const comparacao = useEditor((s) => s.comparacao)
  return useMemo(() => {
    const porFala = new Map<number, { wdiv: Set<number>; caixas: PontoComparacao[] }>()
    const depois = new Map<number, PontoComparacao[]>()
    const topo: PontoComparacao[] = []
    if (modo !== 'val') return { porFala, depois, topo }
    for (const { c, fala, st, idx } of avaliarComparacao(comparacao, items)) {
      if (st !== 'pendente') continue
      const row = fala >= 0 ? (items[fala] as Fala) : null
      if (c.tipo !== 'faltou' && row) {
        // na fala: as palavras divergentes destacadas e a caixa âmbar
        const o = porFala.get(fala) || { wdiv: new Set<number>(), caixas: [] }
        if (idx) for (const i of idx) if (!row.words![i].cut) o.wdiv.add(i)
        o.caixas.push(c)
        porFala.set(fala, o)
      } else if (row) depois.set(fala, [...(depois.get(fala) || []), c])
      // sem fala: vai para o topo da lista (o último apontado fica em cima, como no protótipo)
      else topo.unshift(c)
    }
    return { porFala, depois, topo }
  }, [modo, comparacao, items])
}

function Falta({ c }: { c: PontoComparacao }) {
  return (
    <div className="cmpmiss">
      <b>{c.tipo === 'faltou' ? 'Faltou gravar' : c.tipo === 'diverge' ? 'Diferente do roteiro' : 'Não está no roteiro'}</b>
      {c.roteiro || c.gravado}
      <small>{c.explicacao}</small>
    </div>
  )
}

export function Roteiro({ modo = 'cut' }: { modo?: ModoRoteiro }) {
  const { items, fontes, fps } = useTrechos()
  const ap = useApontamentos(modo, items)
  const mo = useMotionsPorFala(modo, items)
  const moSel = useMotion((s) => s.sel)
  const [alvo, setAlvo] = useState<number | null>(null)
  const [editBl, setEditBl] = useState(false)
  const [quebra, setQuebra] = useState<number | null>(null)
  const [focoBloco, setFocoBloco] = useState<number | null>(null)
  const rotRef = useRef<HTMLDivElement>(null)
  const visao = usePool((s) => s.visao)
  const fala = useAgora((s) => s.fala)

  // soltar o mouse depois de cortar/devolver palavras: toca a versão cortada da fala desde o começo
  useEffect(() => {
    const solta = () => {
      selecao.uid = null
      if (marcacao.uid != null) {
        const u = marcacao.uid
        marcacao.uid = null
        soltarMarcacao(u)
      }
      const i = arraste.fala
      arraste.fala = null
      if (i != null) tocarFala(i)
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setQuebra(null)
    document.addEventListener('mouseup', solta)
    addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mouseup', solta)
      removeEventListener('keydown', esc)
    }
  }, [])

  // a fala que está tocando fica sempre na mesma altura da lista (topo a ~15%), deixando a anterior à vista
  useEffect(() => {
    const box = rotRef.current
    const el = box?.querySelector<HTMLElement>('[data-i="' + fala + '"]')
    if (!box || !el || el.offsetParent === null) return
    // arrastando uma mídia na coluna do roteiro: a lista fica parada
    if (document.body.classList.contains('esticando') || document.body.classList.contains('movendo')) return
    if (box.scrollHeight <= box.clientHeight + 2) return
    const r = box.getBoundingClientRect()
    const e = el.getBoundingClientRect()
    rolarSuave(box, box.scrollTop + (e.top - r.top) - r.height * ALTURA_FALA)
  }, [fala])

  // tempo mantido de cada bloco
  const tempoBloco = new Map<number, number>()
  let bAtual = -1
  items.forEach((it, i) => {
    if (it.type === 'band') {
      bAtual = i
      tempoBloco.set(i, 0)
    } else if (bAtual >= 0) {
      const kd = it.start != null ? rowKeepDur(it, fontes, fps) : it.cut ? 0 : it.d || 0
      tempoBloco.set(bAtual, tempoBloco.get(bAtual)! + kd)
    }
  })
  const primeiraBanda = items.findIndex((x) => x.type === 'band')
  let ultParte: number | null | undefined = null

  return (
    <div className={'rot' + (editBl ? ' editando' : '')} ref={rotRef}>
      {ap.topo.map((c, k) => (
        <Falta key={'t' + k} c={c} />
      ))}
      {items.map((it, i) => {
        if (it.type === 'band') {
          return (
            <Bloco
              key={it.uid}
              it={it}
              i={i}
              primeira={i === primeiraBanda}
              segundos={tempoBloco.get(i) || 0}
              editBl={editBl}
              setEditBl={setEditBl}
              foco={focoBloco === it.uid}
              setFoco={setFocoBloco}
            />
          )
        }
        const ptag = fontes.length > 1 && it.parte != null && it.parte !== ultParte && fontes[it.parte] ? it.parte : null
        if (it.parte != null) ultParte = it.parte
        const marcas = ap.porFala.get(i)
        const linha = (
          <Linha
            key={it.uid}
            it={it}
            i={i}
            modo={modo}
            parte={ptag}
            nomeParte={ptag != null ? fontes[ptag].name : ''}
            quebrando={quebra === i}
            setQuebra={setQuebra}
            setFoco={setFocoBloco}
            wdiv={marcas?.wdiv}
            caixas={marcas?.caixas}
            motions={mo.porFala.get(it.uid!)}
            ped={mo.ped.get(it.uid!)}
            moSel={moSel}
            alvo={alvo === it.uid}
            setAlvo={setAlvo}
          />
        )
        const depois = ap.depois.get(i)
        if (!depois) return linha
        return (
          <Fragment key={it.uid}>
            {linha}
            {depois.map((c, k) => (
              <Falta key={k} c={c} />
            ))}
          </Fragment>
        )
      })}
      {modo === 'ed' && visao === 'pool' && <ColunaPool />}
    </div>
  )
}

let rolagem = 0
function rolarSuave(box: HTMLElement, alvo: number) {
  alvo = Math.max(0, Math.min(alvo, box.scrollHeight - box.clientHeight))
  clearInterval(rolagem)
  const ini = box.scrollTop
  const d = alvo - ini
  const t0 = Date.now()
  if (Math.abs(d) < 2) {
    box.scrollTop = alvo
    return
  }
  rolagem = window.setInterval(() => {
    const k = Math.min(1, (Date.now() - t0) / 260)
    box.scrollTop = ini + d * (1 - Math.pow(1 - k, 3))
    if (k >= 1) clearInterval(rolagem)
  }, 15)
}

interface PropsBloco {
  it: Banda
  i: number
  primeira: boolean
  segundos: number
  editBl: boolean
  setEditBl: (v: boolean) => void
  foco: boolean
  setFoco: (uid: number | null) => void
}

const Bloco = memo(function Bloco({ it, i, primeira, segundos, editBl, setEditBl, foco, setFoco }: PropsBloco) {
  const nmRef = useRef<HTMLSpanElement>(null)
  // o nome é editado direto no DOM (contentEditable); o React só escreve quando ele muda por fora
  useLayoutEffect(() => {
    const nm = nmRef.current!
    if (nm.textContent !== (it.name || '')) nm.textContent = it.name || ''
  }, [it.name])
  useEffect(() => {
    if (!foco) return
    const nm = nmRef.current!
    nm.focus()
    const r = document.createRange()
    r.selectNodeContents(nm)
    const s = getSelection()!
    s.removeAllRanges()
    s.addRange(r)
    setFoco(null)
  }, [foco, setFoco])
  return (
    <div className={'band' + (segundos <= 0 ? ' vazio' : '')}>
      <div className="gut">
        <button type="button" className="mini minus" aria-label="Remover bloco" title="Remover bloco" onClick={() => editar((items) => removerBloco(items, i))}>
          −
        </button>
      </div>
      <div className="bi">
        <span
          className="nm"
          ref={nmRef}
          contentEditable
          suppressContentEditableWarning
          spellCheck={false}
          onInput={(e) => editar((items) => renomearBloco(items, i, e.currentTarget.textContent || ''))}
        />
        <span className="bt">
          {primeira && (
            <button type="button" className="edbl" aria-pressed={editBl} onClick={(e) => (e.stopPropagation(), setEditBl(!editBl))}>
              {editBl ? 'Concluir edição' : 'Editar blocos'}
            </button>
          )}
          <span className="tm" hidden={primeira}>
            {Math.round(segundos)} s
          </span>
        </span>
      </div>
    </div>
  )
})

interface PropsLinha {
  it: Fala
  i: number
  modo: ModoRoteiro
  /** Validação: palavras que divergem do roteiro e as caixas dos apontamentos desta fala. */
  wdiv?: Set<number>
  caixas?: PontoComparacao[]
  parte: number | null
  nomeParte: string
  quebrando: boolean
  setQuebra: (i: number | null) => void
  setFoco: (uid: number | null) => void
  /** Motion: os motions desta fala, a marcação dela, o motion aberto e se um template está sendo arrastado por cima. */
  motions?: Motion[]
  ped?: Pedido
  moSel?: string | null
  alvo?: boolean
  setAlvo?: (uid: number | null) => void
}

const TESOURA = (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <circle cx="4.2" cy="11.8" r="2.1" fill="none" stroke="currentColor" strokeWidth="1.5" />
    <circle cx="11.8" cy="11.8" r="2.1" fill="none" stroke="currentColor" strokeWidth="1.5" />
    <path d="M5.7 10.3L12.2 2.6M10.3 10.3L3.8 2.6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
)
const LAPIS = (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <path d="M10.8 2.6l2.6 2.6-7.6 7.6-3.2.6.6-3.2z M9.6 3.8l2.6 2.6" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
  </svg>
)

function Caixa({ c }: { c: PontoComparacao }): ReactNode {
  return c.tipo === 'diverge' ? (
    <div className="cmpbox">
      <b>Diferente do roteiro</b>Roteiro: <q>{c.roteiro}</q>
      <small>{c.explicacao}</small>
    </div>
  ) : (
    <div className="cmpbox">
      <b>Não está no roteiro</b>
      <q>{c.gravado}</q>
      <small>{c.explicacao}</small>
    </div>
  )
}

const Linha = memo(function Linha({ it, i, modo, parte, nomeParte, quebrando, setQuebra, setFoco, wdiv, caixas, motions, ped, moSel, alvo, setAlvo }: PropsLinha) {
  const corta = modo === 'cut'
  const visao = usePool((s) => s.visao)
  // -2 = não está tocando; -1 = tocando, sem palavra sob a agulha
  const agora = useAgora((s) => (s.fala === i ? s.palavra : -2))
  const alternar = () => {
    if (!corta || quebrando) return
    editar((items) => alternarCorte(items, i))
  }
  const respiro = (e: React.MouseEvent, k: 'padIniF' | 'padFimF', d: number) => {
    e.stopPropagation()
    if (!corta) return
    editar((items) => ajustarRespiro(items, i, k, d * (e.shiftKey ? 15 : 3)))
    // mudou o respiro: toca a versão cortada a partir do início desta fala
    tocarFala(i)
  }
  const ws = it.words
  const sel = modo === 'ed' && it.sel && it.sel.length ? new Set(it.sel) : null
  const wmo = modo === 'mo' && ped ? new Set(ped.sel) : null
  const aberto = modo === 'mo' && motions ? motions.find((m) => m.id === moSel) : undefined
  const temLapis = !!ws && (ws.length > 1 || !!it.quebra) && !it.cut
  const rv = (k: 'padIniF' | 'padFimF') => {
    const n = it[k] || 0
    return (
      <b className={'rv' + (n !== 0 ? ' on' : '')}>
        {n > 0 ? '+' : ''}
        {n}
      </b>
    )
  }
  return (
    <div
      className={'row' + (it.cut ? ' cut' : '') + (quebrando ? ' quebrando' : '') + (agora > -2 ? ' playing' : '') + (wmo ? ' mo-sel' : '') + (alvo ? ' mo-alvo' : '')}
      data-i={i}
      onDragOver={
        modo === 'mo' && !it.cut
          ? (e) => {
              if (!e.dataTransfer.types.includes('text/x-motion')) return
              e.preventDefault()
              e.dataTransfer.dropEffect = 'copy'
              if (!alvo) setAlvo?.(it.uid!)
            }
          : undefined
      }
      onDragLeave={modo === 'mo' ? (e) => !e.currentTarget.contains(e.relatedTarget as Node) && setAlvo?.(null) : undefined}
      onDrop={
        modo === 'mo'
          ? (e) => {
              const k = e.dataTransfer.getData('text/x-motion')
              setAlvo?.(null)
              if (!ehTpl(k) || it.cut) return
              e.preventDefault()
              soltarTemplate(it.uid!, k)
            }
          : undefined
      }
    >
      <div className="gut">
        <button type="button" className="mini plus" aria-label="Adicionar bloco aqui" title="Adicionar bloco aqui" onClick={() => {
            // bloco novo logo acima desta fala, com o nome selecionado para digitar
            editar((items) => novoBloco(items, i))
            setFoco(useEditor.getState().items[i].uid ?? null)
          }}>
          +
        </button>
        <button
          type="button"
          className="tes"
          aria-label="Cortar ou devolver a fala inteira"
          title={it.cut ? 'Devolver a fala inteira' : 'Cortar a fala inteira'}
          onClick={(e) => (e.stopPropagation(), alternar())}
        >
          {TESOURA}
        </button>
      </div>
      <div className="vc">{modo === 'ed' && visao !== 'pool' && <CelulaInsert it={it} />}</div>
      <div
        className="ac"
        role={corta ? 'button' : undefined}
        tabIndex={corta ? 0 : undefined}
        onClick={alternar}
        onMouseDown={
          modo === 'mo'
            ? (e) => {
                // espaço vazio da fala: marca a fala inteira (ou desmarca)
                if (e.button !== 0 || it.cut) return
                if ((e.target as HTMLElement).closest('button,input,select,textarea,label,.medit,.mped,.mtag,.tx .w')) return
                e.preventDefault()
                alternarFalaMo(it.uid!)
              }
            : undefined
        }
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return
          e.preventDefault()
          alternar()
        }}
      >
        {parte != null && (
          <span className="ptag" title={nomeParte}>
            Parte {parte + 1}
          </span>
        )}
        {it.start != null && (
          <button
            type="button"
            className="tcode"
            title="Ouvir este trecho"
            onClick={(e) => {
              e.stopPropagation()
              // fala cortada inteira: toca o trecho original só para ouvir o que foi removido
              const { fontes, fps, ranges } = trechosAgora()
              const s = inicioFala(it, fontes, ranges, fps)
              if (s != null) previaAtual.p?.tocarDe(s)
              else previaAtual.p?.ouvirTrecho(it.start!, it.end)
            }}
          >
            ▶ {fmtDur(it.start)}
          </button>
        )}
        <span
          className="tx"
          onMouseDown={(e) => {
            const w = (e.target as HTMLElement).closest<HTMLElement>('.w')
            if (!w || it.cut) return
            if (modo === 'mo') {
              e.preventDefault()
              e.stopPropagation()
              const wi = +w.dataset.w!
              marcacao.liga = !(ped?.sel || []).includes(wi)
              marcacao.uid = it.uid!
              marcarPalavraMo(it.uid!, wi, marcacao.liga)
              return
            }
            if (modo === 'ed') {
              e.preventDefault()
              e.stopPropagation()
              const wi = +w.dataset.w!
              selecao.marcar = !(it.sel || []).includes(wi)
              selecao.uid = it.uid!
              marcarPalavra(it.uid!, wi, selecao.marcar)
              return
            }
            if (!corta) return
            e.preventDefault()
            e.stopPropagation()
            const wi = +w.dataset.w!
            // modo de quebra: a palavra clicada começa a fala nova (não corta a palavra)
            if (quebrando) {
              setQuebra(null)
              editar((items) => quebrarFala(items, i, wi))
              tocarFala(i + 1)
              return
            }
            arraste.cortar = !ws![wi].cut
            arraste.fala = i
            aplicarPalavra(i, wi, arraste.cortar)
          }}
          onMouseOver={(e) => {
            if (modo === 'mo') {
              const w = (e.target as HTMLElement).closest<HTMLElement>('.w')
              if (w && marcacao.uid === it.uid) marcarPalavraMo(it.uid!, +w.dataset.w!, marcacao.liga)
              return
            }
            if (modo === 'ed' && selecao.uid === it.uid) {
              const w = (e.target as HTMLElement).closest<HTMLElement>('.w')
              if (w) marcarPalavra(it.uid!, +w.dataset.w!, selecao.marcar)
              return
            }
            if (arraste.fala !== i) return
            const w = (e.target as HTMLElement).closest<HTMLElement>('.w')
            if (w) aplicarPalavra(i, +w.dataset.w!, arraste.cortar)
          }}
          onClick={(e) => {
            if ((e.target as HTMLElement).closest('.w') && !it.cut) e.stopPropagation()
          }}
        >
          {ws && ws.length
            ? ws.map((w, wi) => (
                <Fragment key={wi}>
                  {wi > 0 && ' '}
                  <span className={'w' + (w.cut ? ' wc' : '') + (sel?.has(wi) ? ' wsel' : '') + (wmo?.has(wi) ? ' wmo' : '') + (wdiv?.has(wi) ? ' wdiv' : '') + (agora === wi ? ' wnow' : '')} data-w={wi}>
                    {w.t}
                  </span>
                </Fragment>
              ))
            : it.t}
        </span>
        {modo === 'mo' && motions?.map((m) => <EtiquetaMotion key={m.id} m={m} on={m.id === moSel} />)}
        {it.tag && <span className={'tag ' + it.tag[1]}>{it.tag[0]}</span>}
        {temLapis && (
          <>
            <button
              type="button"
              className="lapis"
              title="Quebrar esta fala em um novo bloco"
              aria-label="Quebrar esta fala em um novo bloco"
              aria-pressed={quebrando}
              onClick={(e) => (e.stopPropagation(), setQuebra(quebrando ? null : i))}
            >
              {LAPIS}
            </button>
            <div className="qhint" onClick={(e) => e.stopPropagation()}>
              Clique na palavra que vai começar a nova fala{' '}
              <button type="button" className="qcancel" onClick={() => setQuebra(null)}>
                Cancelar
              </button>
              {it.quebra && (
                <button
                  type="button"
                  className="qjunta"
                  onClick={() => {
                    setQuebra(null)
                    // desfaz uma quebra: junta esta fala com a de cima (a outra metade, mesmo trecho da transcrição)
                    const r = juntarComAcima(useEditor.getState().items, i)
                    if (!r) return
                    useEditor.getState().setItems(r.items)
                    tocarFala(r.i)
                  }}
                >
                  Juntar com a fala de cima
                </button>
              )}
            </div>
          </>
        )}
        {caixas?.map((c, k) => (
          <Caixa key={k} c={c} />
        ))}
        {modo === 'mo' && ped && <PainelPedido it={it} p={ped} />}
        {aberto && <EditorMotion m={aberto} />}
        {it.start != null && (
          <div className="resp" onMouseDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
            <span className="rg" title="Respiro no início do trecho: + começa mais cedo, − começa mais tarde">
              <em>Respiro antes</em>
              <button type="button" aria-label="Mais respiro antes" onClick={(e) => respiro(e, 'padIniF', 1)}>
                +
              </button>
              {rv('padIniF')}
              <button type="button" aria-label="Menos respiro antes" onClick={(e) => respiro(e, 'padIniF', -1)}>
                −
              </button>
            </span>
            <span className="rg rfim" title="Respiro no fim do trecho: + termina mais tarde, − termina mais cedo">
              <button type="button" aria-label="Menos respiro depois" onClick={(e) => respiro(e, 'padFimF', -1)}>
                −
              </button>
              {rv('padFimF')}
              <button type="button" aria-label="Mais respiro depois" onClick={(e) => respiro(e, 'padFimF', 1)}>
                +
              </button>
              <em>Respiro depois</em>
            </span>
          </div>
        )}
      </div>
    </div>
  )
})
