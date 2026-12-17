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
  ajustarRespiro, alternarCorte, fimFala, inicioFala, juntarComAbaixo, juntarComAcima, novoBloco, quebrarFala, removerBloco, renomearBloco, setWord,
} from '../core/cortes'
import { rowKeepDur } from '../core/trechos'
import { avaliarComparacao, type PontoComparacao } from '../core/validacao'
import { moFalaDe, ehTpl, type Motion, type Pedido } from '../core/motion'
import type { Banda, Fala, ItemRoteiro } from '../core/tipos'
import { trechosAgora, useAgora, useTrechos } from './agora'
import { marcarPalavra } from './buscaInserts'
import { ColunaPool } from './ColunaPool'
import { alternarFalaMo, marcarPalavraMo, soltarMarcacao, soltarTemplate, useMotion } from './motionEstado'
import { EditorMotion, EtiquetaMotion, PainelPedido } from './MotionRoteiro'
import { fmtDur } from './formato'
import { previaAtual } from './previa'
import { alternarRespiroFala, useRespiroEd } from './respiroEdicao'
import { useEditor } from './store'

const ALTURA_FALA = 0.15

/** Respiro antes/depois de cada fala na Decupagem: desligado (no Refinamento ele abre pelo botão de editar da fala). */
const RESPIRO_LIGADO = false
/** Botão "Editar blocos" (adicionar e remover blocos): desligado por enquanto em todas as etapas. */
const EDITAR_BLOCOS_LIGADO = false

const ICO_ATE_FIM = (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <path d="M2 3.2 7.6 8 2 12.8zM8.4 3.2 14 8l-5.6 4.8z" fill="currentColor" />
  </svg>
)

/** Toca a versão cortada a partir do início da fala i (lida do estado mais recente). */
function tocarFala(i: number) {
  const { items, fontes, fps, ranges } = trechosAgora()
  const it = items[i] as Fala | undefined
  const p = previaAtual.p
  if (!it || !p) return
  const s = inicioFala(it, fontes, ranges, fps)
  if (s != null) p.tocarDe(s)
}

/** Leva a agulha ao começo da fala i (versão cortada), sem começar a tocar. */
function irParaFala(i: number) {
  const { items, fontes, fps, ranges } = trechosAgora()
  const it = items[i] as Fala | undefined
  const p = previaAtual.p
  if (!it || !p || it.start == null) return
  p.irPara(inicioFala(it, fontes, ranges, fps) ?? it.start)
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
  const fala = useAgora((s) => s.fala)

  // soltar o mouse depois de cortar/devolver palavras: a agulha vai para o começo da fala (sem tocar)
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
      if (i != null) irParaFala(i)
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
      {modo === 'ed' && <ColunaPool />}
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
          {EDITAR_BLOCOS_LIGADO && primeira && (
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
  // -2 = não está tocando; -1 = tocando, sem palavra sob a agulha
  const agora = useAgora((s) => (s.fala === i ? s.palavra : -2))
  const alternar = () => {
    if (!corta || quebrando) return
    editar((items) => alternarCorte(items, i))
  }
  // clique no espaço vazio da fala: a agulha vai para o começo dela (cortar a fala inteira é pela tesoura)
  // (no Refinamento também: clicar na fala, inclusive numa palavra, leva a agulha ao começo dela)
  const posicionar = () => {
    if ((!corta && modo !== 'val') || quebrando) return
    irParaFala(i)
  }
  // Refinamento: o ajuste de frames da fala aparece só com a edição aberta (nela ou em todas, pelo cabeçalho)
  // cortes finos (frames antes e depois): pelo lápis da fala, na Decupagem e no Refinamento
  const refina = (modo === 'val' || corta) && it.start != null && !it.cut
  const respAberto = useRespiroEd((s) => refina && (s.todos || (it.uid != null && s.abertos.has(it.uid))))
  const respiro = (e: React.MouseEvent, k: 'padIniF' | 'padFimF', d: number) => {
    e.stopPropagation()
    if (!corta && !refina) return
    editar((items) => ajustarRespiro(items, i, k, d * (e.shiftKey ? 15 : 3)))
    // mudou o respiro: toca a versão cortada a partir do início desta fala
    tocarFala(i)
  }
  const ws = it.words
  const sel = modo === 'ed' && it.sel && it.sel.length ? new Set(it.sel) : null
  const wmo = modo === 'mo' && ped ? new Set(ped.sel) : null
  const aberto = modo === 'mo' && motions ? motions.find((m) => m.id === moSel) : undefined
  const temLapis = !!ws && (ws.length > 1 || !!it.quebra) && !it.cut
  // a fala logo abaixo pode entrar nesta ("Juntar com a fala de baixo", nos cortes finos)
  const podeJuntar = useEditor((s) => corta && s.items[i] === it && juntarComAbaixo(s.items, i) != null)
  // ...e esta pode entrar na de cima ("Juntar com a fala de cima")
  const podeJuntarCima = useEditor((s) => corta && i > 0 && s.items[i] === it && juntarComAbaixo(s.items, i - 1) != null)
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
      className={'row' + (it.cut ? ' cut' : '') + (quebrando ? ' quebrando' : '') + (respAberto ? ' resp-on' : '') + (agora > -2 ? ' playing' : '') + (wmo ? ' mo-sel' : '') + (alvo ? ' mo-alvo' : '')}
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
      <div className="vc" />
      <div
        className="ac"
        role={corta || modo === 'val' ? 'button' : undefined}
        tabIndex={corta || modo === 'val' ? 0 : undefined}
        onClick={posicionar}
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
          posicionar()
        }}
      >
        {parte != null && (
          <span className="ptag" title={nomeParte}>
            Parte {parte + 1}
          </span>
        )}
        {it.cut && <span className="cortada">Cortada</span>}
        {it.start != null && (
          <span className="tplays" onMouseDown={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="tcode"
              title={it.cut ? 'Ouvir o que foi cortado' : 'Tocar só esta fala'}
              onClick={(e) => {
                e.stopPropagation()
                const { fontes, fps, ranges } = trechosAgora()
                const s = inicioFala(it, fontes, ranges, fps)
                const fim = fimFala(it, fontes, fps)
                if (s != null && fim != null) previaAtual.p?.tocarAte(s, fim)
                // fala cortada inteira: toca o trecho original só para ouvir o que foi removido
                else previaAtual.p?.ouvirTrecho(it.start!, it.end)
              }}
            >
              <span className="tri" aria-hidden="true">
                ▶
              </span>
              {it.start > 0 ? fmtDur(it.start) : '0:00'}
            </button>
            <button
              type="button"
              className="tate"
              aria-label="Tocar desta fala até o fim"
              title="Tocar desta fala até o fim"
              onClick={(e) => {
                e.stopPropagation()
                const { fontes, fps, ranges } = trechosAgora()
                // fala cortada: começa no próximo trecho mantido
                previaAtual.p?.tocarDe(inicioFala(it, fontes, ranges, fps) ?? it.start!)
              }}
            >
              {ICO_ATE_FIM}
            </button>
          </span>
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
              // (sem tocar: a quebra não muda o que se ouve)
              editar((items) => quebrarFala(items, i, wi))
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
            if (modo !== 'val' && (e.target as HTMLElement).closest('.w') && !it.cut) e.stopPropagation()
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
        {refina && it.uid != null && (
          <button
            type="button"
            className="edresp"
            title={respAberto ? 'Fechar os cortes finos desta fala' : corta ? 'Cortes finos: cortar frames antes ou depois desta fala, ou quebrar a fala' : 'Cortes finos: cortar frames antes ou depois desta fala'}
            aria-label={respAberto ? 'Fechar os cortes finos desta fala' : 'Cortes finos desta fala'}
            aria-pressed={respAberto}
            onClick={(e) => {
              e.stopPropagation()
              const uids = useEditor
                .getState()
                .items.filter((x): x is Fala => x.type === 'row' && x.start != null && !x.cut && x.uid != null)
                .map((x) => x.uid!)
              alternarRespiroFala(it.uid!, uids)
            }}
          >
            {LAPIS}
          </button>
        )}
        {((RESPIRO_LIGADO && corta) || respAberto) && it.start != null && (
          <div className="resp" onMouseDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
            <span className="rg" title="Frames no início da fala: − corta frames (começa mais tarde), + devolve frames (começa mais cedo)">
              <em>
                Cortar ou adicionar frames <span className="lado">antes</span> da frase
              </em>
              <button type="button" aria-label="Mais respiro antes" onClick={(e) => respiro(e, 'padIniF', 1)}>
                +
              </button>
              {rv('padIniF')}
              <button type="button" aria-label="Menos respiro antes" onClick={(e) => respiro(e, 'padIniF', -1)}>
                −
              </button>
            </span>
            {corta && temLapis && (
              <button
                type="button"
                className={'qbtn' + (quebrando ? ' on' : '')}
                title="Quebrar esta fala em um novo bloco: depois clique na palavra que vai começar a nova fala"
                aria-pressed={quebrando}
                onClick={(e) => (e.stopPropagation(), setQuebra(quebrando ? null : i))}
              >
                Quebrar fala
              </button>
            )}
            {corta && podeJuntarCima && (
              <button
                type="button"
                className="qbtn"
                title="Juntar esta fala no fim da fala de cima (vira uma fala só)"
                onClick={(e) => {
                  e.stopPropagation()
                  const n = juntarComAbaixo(useEditor.getState().items, i - 1)
                  if (n) useEditor.getState().setItems(n)
                }}
              >
                Juntar com a fala de cima
              </button>
            )}
            {corta && podeJuntar && (
              <button
                type="button"
                className="qbtn"
                title="Juntar a fala de baixo no fim desta (vira uma fala só)"
                onClick={(e) => {
                  e.stopPropagation()
                  const n = juntarComAbaixo(useEditor.getState().items, i)
                  if (n) useEditor.getState().setItems(n)
                }}
              >
                Juntar com a fala de baixo
              </button>
            )}
            <span className="rg rfim" title="Frames no fim da fala: − corta frames (termina mais cedo), + devolve frames (termina mais tarde)">
              <button type="button" aria-label="Menos respiro depois" onClick={(e) => respiro(e, 'padFimF', -1)}>
                −
              </button>
              {rv('padFimF')}
              <button type="button" aria-label="Mais respiro depois" onClick={(e) => respiro(e, 'padFimF', 1)}>
                +
              </button>
              <em>
                Cortar ou adicionar frames <span className="lado">depois</span> da frase
              </em>
            </span>
          </div>
        )}
      </div>
    </div>
  )
})
