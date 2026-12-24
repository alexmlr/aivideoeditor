// Roteiro (igual ao protótipo). Nos Cortes: clicar numa palavra corta só ela, arrastar corta várias, clicar no
// espaço vazio da fala (ou na tesoura) corta a fala inteira. Ao soltar, toca a versão cortada da fala. Respiro antes
// e depois, lápis para quebrar a fala, "Editar blocos" com + e −. A fala que toca fica a 15% do topo da lista.
// Com as falas cortadas ocultas (cortadas.ts), fica só o texto mantido. O que a comparação com o roteiro ainda aponta
// aparece nas falas.
// Na Inserção de Mídias: só o texto mantido; clicar na fala leva a agulha ao começo dela, e a coluna ao lado tem as mídias.
// No Motion: só o texto mantido; clicar ou arrastar sobre as palavras marca o que vira motion, clicar no espaço vazio
// marca a fala inteira; soltar um template numa fala fixa o template dela. A etiqueta ✦ abre o editor do motion.
import { Fragment, memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  alternarCorte, fimFala, inicioFala, juntarComAbaixo, juntarComAcima, novoBloco, quebrarFala, removerBloco, renomearBloco, setWord,
} from '../core/cortes'
import { tocarRespiro, toquesRespiro, type LadoRespiro } from '../core/respiro'
import { FPS_PADRAO, rowKeepDur } from '../core/trechos'
import { avaliarComparacao, type PontoComparacao } from '../core/validacao'
import { moFalaDe, ehTpl, type Motion, type Pedido } from '../core/motion'
import type { Banda, Fala, ItemRoteiro } from '../core/tipos'
import { trechosAgora, useAgora, useTrechos } from './agora'
import { IconeLapis } from './IconeLapis'
import { useJanelaTrecho } from './JanelaTrecho'
import { alternarAudioFala, FalaAudio, IconeOnda, ResumoAudio, useAudioAbertos } from './FalaAudio'
import { ColunaMotion } from './ColunaMotion'
import { alternarFalaMo, marcarPalavraMo, soltarMarcacao, soltarTemplate, useMotion } from './motionEstado'
import { EditorMotion, EtiquetaMotion, PainelPedido } from './MotionRoteiro'
import { fmtDur } from './formato'
import { irParaFala, largarMira, mirarFala, useImaFala } from './irFala'
import { previaAtual } from './previa'
import { alternarRespiroFala, useRespiroEd } from './respiroEdicao'
import { useEditor } from './store'

const ALTURA_FALA = 0.15

/** Respiro antes/depois de cada fala na Decupagem: desligado (ele abre pelo lápis da fala). */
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

const editar = (fn: (items: ItemRoteiro[]) => ItemRoteiro[]) => {
  const ed = useEditor.getState()
  ed.setItems(fn(ed.items))
}

// arrastar sobre as palavras: o modo (cortar ou devolver) vem da 1ª palavra. Só conta como arraste se o mouse andou
// (x, y = onde apertou): o texto que se ajeita depois do corte não corta a palavra que caiu embaixo do mouse.
const arraste: { fala: number | null; cortar: boolean; x: number; y: number } = { fala: null, cortar: true, x: 0, y: 0 }
// Motion: arrastar sobre as palavras marca (ou desmarca, conforme a 1ª palavra) o que vira motion
const marcacao: { uid: number | null; liga: boolean } = { uid: null, liga: true }

function aplicarPalavra(i: number, wi: number, cortar: boolean) {
  editar((items) => setWord(items, i, wi, cortar))
  // todas as palavras cortadas: a fala inteira vira cortada e o arraste para
  if ((useEditor.getState().items[i] as Fala).cut) arraste.fala = null
}

export type ModoRoteiro = 'cut' | 'au' | 'ed' | 'mo'

/** Motion: os motions de cada fala (pela hora em que entram), a fala marcada e o motion aberto. */
function useMotionsPorFala(modo: ModoRoteiro, items: ItemRoteiro[]) {
  const motions = useEditor((s) => s.motions)
  const peds = useEditor((s) => s.moPeds)
  return useMemo(() => {
    const porFala = new Map<number, Motion[]>()
    const ped = new Map<number, Pedido>()
    if (modo !== 'mo' && modo !== 'ed') return { porFala, ped }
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
    if (modo !== 'cut') return { porFala, depois, topo }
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

  // soltar o mouse depois de cortar/devolver palavras: a agulha vai para o começo da fala (sem tocar)
  useEffect(() => {
    const solta = () => {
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
  // (fora do React: trocar de fala não redesenha a lista, só a fala que sai e a que entra)
  useEffect(() => {
    const mostrar = (fala: number) => {
      const box = rotRef.current
      const el = box?.querySelector<HTMLElement>('[data-i="' + fala + '"]')
      if (!box || !el || el.offsetParent === null) return
      // arrastando uma mídia na coluna do roteiro: a lista fica parada
      if (document.body.classList.contains('esticando') || document.body.classList.contains('movendo')) return
      if (box.scrollHeight <= box.clientHeight + 2) return
      const r = box.getBoundingClientRect()
      const e = el.getBoundingClientRect()
      rolarSuave(box, box.scrollTop + (e.top - r.top) - r.height * ALTURA_FALA)
    }
    mostrar(useAgora.getState().fala)
    const sair = useAgora.subscribe((s, a) => s.fala !== a.fala && mostrar(s.fala))
    return () => {
      sair()
      cancelAnimationFrame(rolagem)
      largarMira()
    }
  }, [])

  // tempo mantido de cada bloco
  const tempoBloco = useMemo(() => {
    const m = new Map<number, number>()
    let b = -1
    items.forEach((it, i) => {
      if (it.type === 'band') {
        b = i
        m.set(i, 0)
      } else if (b >= 0) {
        const kd = it.start != null ? rowKeepDur(it, fontes, fps) : it.cut ? 0 : it.d || 0
        m.set(b, m.get(b)! + kd)
      }
    })
    return m
  }, [items, fontes, fps])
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
      {/* Mídias e Motion Graphics: a coluna ao lado do texto recebe só os motions */}
      {modo === 'ed' && <ColunaMotion />}
    </div>
  )
}

let rolagem = 0
function rolarSuave(box: HTMLElement, alvo: number) {
  alvo = Math.max(0, Math.min(alvo, box.scrollHeight - box.clientHeight))
  cancelAnimationFrame(rolagem)
  const ini = box.scrollTop
  const d = alvo - ini
  // aba em segundo plano: não há quadros para animar
  if (Math.abs(d) < 2 || document.hidden) {
    box.scrollTop = alvo
    return
  }
  // um passo por quadro da tela (o relógio começa no 1º quadro: se a página atrasar, a rolagem não dá um pulo)
  let t0 = 0
  const passo = (agora: number) => {
    t0 ||= agora
    const k = Math.min(1, (agora - t0) / 260)
    box.scrollTop = ini + d * (1 - Math.pow(1 - k, 3))
    if (k < 1) rolagem = requestAnimationFrame(passo)
  }
  rolagem = requestAnimationFrame(passo)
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
  /** Decupagem: palavras que divergem do roteiro e as caixas dos apontamentos desta fala. */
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

/** As palavras da fala (índices, separados por vírgula) que estão no trecho (tempo T); '-' = a fala está, sem palavras. */
function palavrasNoTrecho(it: Fala, t: [number, number][]): string {
  const dentro = (s: number, e: number) => t.some(([a, b]) => (s + e) / 2 >= a && (s + e) / 2 < b)
  if (it.words?.length) {
    const ws: number[] = []
    it.words.forEach((w, i) => !w.cut && dentro(w.s, w.e) && ws.push(i))
    return ws.join(',')
  }
  return it.start != null && t.some(([a, b]) => it.start! < b && it.end > a) ? '-' : ''
}

const Linha = memo(function Linha({ it, i, modo, parte, nomeParte, quebrando, setQuebra, setFoco, wdiv, caixas, motions, ped, moSel, alvo, setAlvo }: PropsLinha) {
  const corta = modo === 'cut'
  // -2 = não está tocando; -1 = tocando, sem palavra sob a agulha
  const agora = useAgora((s) => (s.fala === i ? s.palavra : -2))
  // o ímã da linha do tempo (agulha ou mídia) grudou no começo desta fala: o começo dela acende aqui também
  const ima = useImaFala((s) => (s.mo === i ? 2 : s.ag === i || s.mid === i ? 1 : 0))
  const alternar = () => {
    if (!corta || quebrando) return
    editar((items) => alternarCorte(items, i))
  }
  // clique no espaço vazio da fala: a agulha vai para o começo dela (cortar a fala inteira é pela tesoura)
  // (na Inserção de Mídias, clicar em qualquer ponto da fala, inclusive nas palavras)
  const vai = corta || modo === 'ed' || modo === 'au'
  const posicionar = () => {
    if (!vai || quebrando) return
    irParaFala(i)
  }
  // cortes finos (frames antes e depois): só com a edição aberta, pelo lápis da fala ou em todas, pelo cabeçalho
  const refina = corta && it.start != null && !it.cut
  // Tratamento de áudio: o volume da fala só aparece com o bloco aberto (botão da onda)
  const temAudio = modo === 'au' && !it.cut && !it.silencio && it.uid != null && it.start != null
  const auAberto = useAudioAbertos((s) => temAudio && s.abertos.has(it.uid!))
  const respAberto = useRespiroEd((s) => refina && (s.todos || (it.uid != null && s.abertos.has(it.uid))))
  // a janela do trecho aberta: as palavras dentro dele ('' = a fala não está no trecho; '-' = está, sem palavras)
  const noTrecho = useJanelaTrecho((s) => (modo === 'au' && s.t && !it.cut ? palavrasNoTrecho(it, s.t) : ''))
  const wtr = noTrecho && noTrecho !== '-' ? new Set(noTrecho.split(',').map(Number)) : null
  const respiro = (e: React.MouseEvent, k: LadoRespiro, d: 1 | -1) => {
    e.stopPropagation()
    if (!corta && !refina) return
    const { fontes, fps } = trechosAgora()
    editar((items) => tocarRespiro(items, i, k, d, e.shiftKey ? 5 : 1, fontes, fps))
    // mudou o respiro: toca a versão cortada a partir do início desta fala
    tocarFala(i)
  }
  // só dá para clicar onde há frames: sem eles (a fala vizinha já começa ali, ou o vídeo acabou), o botão fica cinza
  const mostraResp = ((RESPIRO_LIGADO && corta) || respAberto) && it.start != null
  const toques = useEditor((s) => (mostraResp && s.items[i] === it ? toquesRespiro(s.items, i, s.fontes, s.fontes[0]?.fps || FPS_PADRAO) : 0))
  const botaoResp = (k: LadoRespiro, d: 1 | -1) => {
    const antes = k === 'padIniF'
    const pode = !!(toques & ((antes ? 1 : 4) * (d > 0 ? 1 : 2)))
    const onde = antes ? 'antes' : 'depois'
    return (
      <button
        type="button"
        disabled={!pode}
        aria-label={(d > 0 ? 'Adicionar' : 'Cortar') + ' frames ' + onde + ' da frase'}
        title={pode ? undefined : d > 0 ? `Não há mais frames para adicionar ${onde} desta frase` : `Não há mais frames para cortar ${onde} desta frase`}
        onClick={(e) => respiro(e, k, d)}
      >
        {d > 0 ? '+' : '−'}
      </button>
    )
  }
  const ws = it.words
  // motion: na etapa Mídias e Motion Graphics (e no Motion antigo) as palavras marcadas viram motion; o editor do motion
  // aberto fica na coluna do meio
  const moOn = modo === 'mo' || modo === 'ed'
  const wmo = moOn && ped ? new Set(ped.sel) : null
  const aberto = modo === 'mo' && motions ? motions.find((m) => m.id === moSel) : undefined
  const temLapis = !!ws && (ws.length > 1 || !!it.quebra) && !it.cut
  // a fala logo abaixo pode entrar nesta ("Juntar com a fala de baixo", nos cortes finos)
  const podeJuntar = useEditor((s) => corta && s.items[i] === it && juntarComAbaixo(s.items, i) != null)
  // ...e esta pode entrar na de cima ("Juntar com a fala de cima")
  const podeJuntarCima = useEditor((s) => corta && i > 0 && s.items[i] === it && juntarComAbaixo(s.items, i - 1) != null)
  const comBotao = corta || modo === 'au'
  const embaixo = auAberto || (temLapis && quebrando) || (modo === 'mo' && !!ped) || !!aberto || mostraResp
  const rv = (k: LadoRespiro) => {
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
      className={'row' + (it.cut ? ' cut' : '') + (quebrando ? ' quebrando' : '') + (respAberto || auAberto ? ' resp-on' : '') + (agora > -2 ? ' playing' : '') + (wmo ? ' mo-sel' : '') + (alvo ? ' mo-alvo' : '') + (noTrecho ? ' notrecho' : '') + (ima ? ' imafala' + (ima === 2 ? ' imamo' : '') : '')}
      data-i={i}
      // (só com o mouse se mexendo: a lista rolando sozinha sob o ponteiro não conta)
      onMouseMove={vai && it.start != null && !it.cut ? (e) => (e.movementX || e.movementY) && mirarFala(i) : undefined}
      onMouseLeave={largarMira}
      onDragOver={
        moOn && !it.cut
          ? (e) => {
              if (!e.dataTransfer.types.includes('text/x-motion')) return
              e.preventDefault()
              e.dataTransfer.dropEffect = 'copy'
              if (!alvo) setAlvo?.(it.uid!)
            }
          : undefined
      }
      onDragLeave={moOn ? (e) => !e.currentTarget.contains(e.relatedTarget as Node) && setAlvo?.(null) : undefined}
      onDrop={
        moOn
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
        role={vai ? 'button' : undefined}
        tabIndex={vai ? 0 : undefined}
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
        {/* colunas com uma linha entre elas: os plays | o texto | o botão da fala; embaixo, o que ela abre */}
        <div className={'acg' + (comBotao ? ' combt' : '')}>
          <div className="acplays">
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
          </div>
          <div className="actx">
            {parte != null && (
              <span className="ptag" title={nomeParte}>
                Parte {parte + 1}
              </span>
            )}
            {it.cut && <span className="cortada">Cortada</span>}
            <span
              className="tx"
              onMouseDown={(e) => {
                const w = (e.target as HTMLElement).closest<HTMLElement>('.w')
                if (!w || it.cut) return
                if (moOn) {
                  e.preventDefault()
                  e.stopPropagation()
                  const wi = +w.dataset.w!
                  marcacao.liga = !(ped?.sel || []).includes(wi)
                  marcacao.uid = it.uid!
                  marcarPalavraMo(it.uid!, wi, marcacao.liga)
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
                arraste.x = e.clientX
                arraste.y = e.clientY
                aplicarPalavra(i, wi, arraste.cortar)
              }}
              onMouseOver={(e) => {
                if (moOn) {
                  const w = (e.target as HTMLElement).closest<HTMLElement>('.w')
                  if (w && marcacao.uid === it.uid) marcarPalavraMo(it.uid!, +w.dataset.w!, marcacao.liga)
                  return
                }
                if (arraste.fala !== i || Math.hypot(e.clientX - arraste.x, e.clientY - arraste.y) < 4) return
                const w = (e.target as HTMLElement).closest<HTMLElement>('.w')
                if (w) aplicarPalavra(i, +w.dataset.w!, arraste.cortar)
              }}
              onClick={(e) => {
                if (modo !== 'ed' && modo !== 'au' && (e.target as HTMLElement).closest('.w') && !it.cut) e.stopPropagation()
              }}
            >
              {ws && ws.length
                ? ws.map((w, wi) => (
                    <Fragment key={wi}>
                      {/* marcando motion: o espaço entre duas palavras marcadas entra no traço do marca-texto */}
                      {wi > 0 && (wmo ? <span className={'wsp' + (wmo.has(wi - 1) && wmo.has(wi) ? ' on' : '')}> </span> : ' ')}
                      <span className={'w' + (w.cut ? ' wc' : '') + (wmo?.has(wi) ? ' wmo' + (wmo.has(wi - 1) ? '' : ' mi') + (wmo.has(wi + 1) ? '' : ' mf') : '') + (wdiv?.has(wi) ? ' wdiv' : '') + (agora === wi && modo !== 'au' ? ' wnow' : '') + (wtr?.has(wi) ? ' wtr' : '')} data-w={wi}>
                        {w.t}
                      </span>
                    </Fragment>
                  ))
                : it.t}
            </span>
            {temAudio && !auAberto && <ResumoAudio it={it} />}
            {modo === 'mo' && motions?.map((m) => <EtiquetaMotion key={m.id} m={m} on={m.id === moSel} />)}
            {it.tag && <span className={'tag ' + it.tag[1]}>{it.tag[0]}</span>}
            {caixas?.map((c, k) => (
              <Caixa key={k} c={c} />
            ))}
          </div>
          {comBotao && (
            <div className="acbt">
              {temAudio && (
                <button
                  type="button"
                  className="edresp"
                  title={auAberto ? 'Fechar o volume desta fala' : 'Volume desta fala: aumentar, abaixar ou tirar o som'}
                  aria-label={auAberto ? 'Fechar o volume desta fala' : 'Volume desta fala'}
                  aria-pressed={auAberto}
                  onClick={(e) => (e.stopPropagation(), alternarAudioFala(it.uid!))}
                >
                  <IconeOnda />
                </button>
              )}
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
                  <IconeLapis />
                </button>
              )}
            </div>
          )}
          {embaixo && (
            <div className="acbaixo">
              {auAberto && <FalaAudio it={it} />}
              {temLapis && quebrando && (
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
              )}
              {/* em Mídias e Motion Graphics o painel da fala marcada fica na coluna do meio */}
              {modo === 'mo' && ped && <PainelPedido it={it} p={ped} />}
              {aberto && <EditorMotion m={aberto} />}
              {mostraResp && (
                <div className="resp" onMouseDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
                  <span className={'rg' + (toques & 3 ? '' : ' off')} title="Frames no início da fala: − corta frames (começa mais tarde), + devolve frames (começa mais cedo)">
                    <em>
                      Cortar ou adicionar frames <span className="lado">antes</span> da frase
                    </em>
                    {botaoResp('padIniF', 1)}
                    {rv('padIniF')}
                    {botaoResp('padIniF', -1)}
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
                  <span className={'rg rfim' + (toques & 12 ? '' : ' off')} title="Frames no fim da fala: − corta frames (termina mais cedo), + devolve frames (termina mais tarde)">
                    {botaoResp('padFimF', -1)}
                    {rv('padFimF')}
                    {botaoResp('padFimF', 1)}
                    <em>
                      Cortar ou adicionar frames <span className="lado">depois</span> da frase
                    </em>
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
})
