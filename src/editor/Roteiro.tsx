// Roteiro. Na Decupagem: clicar numa palavra corta só ela, arrastar corta várias, a tesoura corta a fala inteira, e o lápis
// abre os cortes finos (CortesFinos.tsx). Cada fala tem o botão de tocar (TocarFala.tsx). A fala que toca fica a 15% do topo
// da lista; a que acabou de ser clicada, se o texto dela já aparece inteiro, não sai de baixo do mouse.
// Com as falas cortadas ocultas (cortadas.ts), fica só o texto mantido. O que a comparação com o roteiro ainda aponta
// aparece nas falas.
// Na Inserção de Mídias: só o texto mantido; clicar na fala leva a agulha ao começo dela, e a coluna ao lado tem as mídias.
// No Motion: só o texto mantido; clicar ou arrastar sobre as palavras marca o que vira motion, clicar no espaço vazio
// marca a fala inteira; soltar um template numa fala fixa o template dela. A etiqueta ✦ abre o editor do motion.
import { Fragment, memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { alternarCorte, juntarComAbaixo, novoBloco, removerBloco, renomearBloco, setWord } from '../core/cortes'
import { rowKeepDur } from '../core/trechos'
import { avaliarComparacao, type PontoComparacao } from '../core/validacao'
import { moFalaDe, ehTpl, type Motion, type Pedido } from '../core/motion'
import { correcaoDe } from '../core/regravar'
import type { Banda, Fala, ItemRoteiro, PalavraFala } from '../core/tipos'
import { achadoAtual, lerMarcas, marcasDaFala, useAchar } from './acharPalavra'
import { useAgora, useTrechos } from './agora'
import { Apontamento } from './Apontamento'
import { CortesFinos, JuntarFalas } from './CortesFinos'
import { IconeLapis } from './IconeLapis'
import { useJanelaTrecho } from './JanelaTrecho'
import { alternarAudioFala, FalaAudio, IconeOnda, ResumoAudio, useAudioAbertos } from './FalaAudio'
import { ColunaMotion } from './ColunaMotion'
import { alternarFalaMo, marcarPalavraMo, soltarMarcacao, soltarTemplate, useMotion } from './motionEstado'
import { EditorMotion, EtiquetaMotion, PainelPedido } from './MotionRoteiro'
import { irParaFala, largarMira, mirarFala, useImaFala } from './irFala'
import { usePalavraIA } from './palavraIA'
import { previaAtual } from './previa'
import { alternarRespiroFala, useRespiroEd } from './respiroEdicao'
import { useEditor } from './store'
import { andamento, useToca } from './tocaFala'
import { TocarFala } from './TocarFala'

const ALTURA_FALA = 0.15

/** Botão "Editar blocos" (adicionar e remover blocos): desligado por enquanto em todas as etapas. */
const EDITAR_BLOCOS_LIGADO = false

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

export function Roteiro({ modo = 'cut' }: { modo?: ModoRoteiro }) {
  const { items, fontes, fps } = useTrechos()
  const ap = useApontamentos(modo, items)
  const mo = useMotionsPorFala(modo, items)
  const moSel = useMotion((s) => s.sel)
  const [alvo, setAlvo] = useState<number | null>(null)
  const [editBl, setEditBl] = useState(false)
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
    document.addEventListener('mouseup', solta)
    return () => document.removeEventListener('mouseup', solta)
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
      // ouvindo a emenda de um corte fino (um pouco de cada lado dela) ou uma fala cortada: a lista não sai do lugar, nem no fim
      if (/emenda|cortada/.test(useToca.getState().modo)) return
      if (box.scrollHeight <= box.clientHeight + 2) return
      const r = box.getBoundingClientRect()
      const e = el.getBoundingClientRect()
      // a palavra que a procura achou aparece mesmo no fim de uma fala mais alta que a lista
      const x = achadoAtual()
      const w = x?.i === fala ? el.querySelector('.w[data-w="' + x.ate + '"]') : null
      const fim = el.querySelector('.tx')?.getBoundingClientRect().bottom ?? e.bottom
      if (!w && e.top >= r.top && fim <= r.bottom && el.matches(':hover')) return
      let y = e.top - r.top - r.height * ALTURA_FALA
      if (w) y = Math.max(y, w.getBoundingClientRect().bottom - r.top - r.height * 0.75)
      rolarSuave(box, box.scrollTop + y)
    }
    mostrar(useAgora.getState().fala)
    // (quebrar ou juntar falas muda a numeração delas com a agulha parada: aí a lista fica onde está)
    const sair = useAgora.subscribe((s, a) => s.fala !== a.fala && previaAtual.p?.currentTime !== andamento().t && mostrar(s.fala))
    // "Corrigir palavra": o roteiro vai até a vez escolhida
    const sairAchar = useAchar.subscribe((s, a) => s.ida !== a.ida && mostrar(achadoAtual(s)?.i ?? -1))
    // a lista andou sozinha com o mouse parado: nada se abre nas falas que passam por baixo dele (rolarSuave)
    const box = rotRef.current
    const mexeu = (e: PointerEvent) => (e.movementX || e.movementY) && box?.classList.remove('andou')
    box?.addEventListener('pointermove', mexeu)
    return () => {
      sair()
      sairAchar()
      box?.removeEventListener('pointermove', mexeu)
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
        <Apontamento key={'t' + k} c={c} fora />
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
              <Apontamento key={k} c={c} fora />
            ))}
          </Fragment>
        )
      })}
      {/* Mídias e Motion Graphics: a coluna ao lado do texto recebe só os motions */}
      {modo === 'ed' && <ColunaMotion />}
    </div>
  )
}

/** Os cortes finos abriram no fim da lista: ela sobe o bastante para eles aparecerem inteiros. */
function caberNaLista(fala: HTMLElement | null) {
  const box = fala?.closest<HTMLElement>('.rot')
  if (!fala || !box) return
  const falta = fala.getBoundingClientRect().bottom + 8 - box.getBoundingClientRect().bottom
  if (falta > 0) rolarSuave(box, box.scrollTop + falta)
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
  box.classList.add('andou')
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
    <circle cx="4.2" cy="11.8" r="2.1" fill="none" stroke="currentColor" strokeWidth="1.3" />
    <circle cx="11.8" cy="11.8" r="2.1" fill="none" stroke="currentColor" strokeWidth="1.3" />
    <path d="M5.7 10.3L12.2 2.6M10.3 10.3L3.8 2.6" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
  </svg>
)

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

/** As palavras da fala, com as que a procura achou dentro de um marca-texto (a vez escolhida, mais forte). */
function comMarcas(ws: PalavraFala[], marcas: string, palavra: (w: PalavraFala, wi: number, espaco: boolean) => ReactNode) {
  const out: ReactNode[] = []
  let i = 0
  for (const m of lerMarcas(marcas)) {
    for (; i < m.de; i++) out.push(palavra(ws[i], i, i > 0))
    out.push(
      <Fragment key={'m' + m.de}>
        {m.de > 0 && ' '}
        <mark className={m.on ? 'on' : undefined}>{ws.slice(m.de, m.ate + 1).map((w, k) => palavra(w, m.de + k, k > 0))}</mark>
      </Fragment>,
    )
    i = m.ate + 1
  }
  for (; i < ws.length; i++) out.push(palavra(ws[i], i, i > 0))
  return out
}

const Linha = memo(function Linha({ it, i, modo, parte, nomeParte, setFoco, wdiv, caixas, motions, ped, moSel, alvo, setAlvo }: PropsLinha) {
  const corta = modo === 'cut'
  // -2 = não está tocando; -1 = tocando, sem palavra sob a agulha
  const agora = useAgora((s) => (s.fala === i ? s.palavra : -2))
  // o ímã da linha do tempo (agulha ou mídia) grudou no começo desta fala: o começo dela acende aqui também
  const ima = useImaFala((s) => (s.mo === i ? 2 : s.ag === i || s.mid === i ? 1 : 0))
  const alternar = () => {
    if (!corta) return
    editar((items) => alternarCorte(items, i))
  }
  // clique no espaço vazio da fala: a agulha vai para o começo dela (cortar a fala inteira é pela tesoura)
  // (na Inserção de Mídias, clicar em qualquer ponto da fala, inclusive nas palavras)
  const vai = corta || modo === 'ed' || modo === 'au'
  const posicionar = () => {
    if (!vai) return
    irParaFala(i)
  }
  // cortes finos (frames antes e depois): só com a edição aberta, pelo lápis da fala ou em todas, pelo cabeçalho
  const refina = corta && it.start != null && !it.cut
  // Tratamento de áudio: o volume da fala só aparece com o bloco aberto (botão da onda)
  const temAudio = modo === 'au' && !it.cut && !it.silencio && it.uid != null && it.start != null
  const auAberto = useAudioAbertos((s) => temAudio && s.abertos.has(it.uid!))
  const finos = useRespiroEd((s) => refina && (s.todos || (it.uid != null && s.abertos.has(it.uid))))
  const emTodas = useRespiroEd((s) => refina && s.todos)
  // com o mouse no clipe dos cortes finos: a palavra que começaria a fala nova
  const [nova, setNova] = useState<number | null>(null)
  // a janela do trecho aberta: as palavras dentro dele ('' = a fala não está no trecho; '-' = está, sem palavras)
  const noTrecho = useJanelaTrecho((s) => (modo === 'au' && s.t && !it.cut ? palavrasNoTrecho(it, s.t) : ''))
  const wtr = noTrecho && noTrecho !== '-' ? new Set(noTrecho.split(',').map(Number)) : null
  // "Corrigir palavra": o que a procura achou nesta fala ('' = nada)
  const achou = useAchar((s) => (modo === 'au' ? marcasDaFala(s, i) : ''))
  // a que acabou de ser regravada (ou está sendo ouvida) fica acesa enquanto a ferramenta está aberta
  const feita = usePalavraIA((s) => (s.feita && modo === 'au' && it.words?.some((w) => correcaoDe(w) === s.feita) ? s.feita : ''))
  const acesa = useAchar((s) => !!feita && s.aberto)
  const ws = it.words
  // motion: na etapa Mídias e Motion Graphics (e no Motion antigo) as palavras marcadas viram motion; o editor do motion
  // aberto fica na coluna do meio
  const moOn = modo === 'mo' || modo === 'ed'
  const wmo = moOn && ped ? new Set(ped.sel) : null
  const aberto = modo === 'mo' && motions ? motions.find((m) => m.id === moSel) : undefined
  const palavra = (w: PalavraFala, wi: number, espaco: boolean) => (
    <Fragment key={wi}>
      {/* marcando motion: o espaço entre duas palavras marcadas entra no traço do marca-texto */}
      {espaco && (wmo ? <span className={'wsp' + (wmo.has(wi - 1) && wmo.has(wi) ? ' on' : '')}> </span> : ' ')}
      <span className={'w' + (w.cut ? ' wc' : '') + (wmo?.has(wi) ? ' wmo' + (wmo.has(wi - 1) ? '' : ' mi') + (wmo.has(wi + 1) ? '' : ' mf') : '') + (wdiv?.has(wi) ? ' wdiv' : '') + (nova != null && wi >= nova ? ' wnova' + (wi === nova ? ' ini' : '') : '') + (agora === wi && modo !== 'au' ? ' wnow' : '') + (wtr?.has(wi) ? ' wtr' : '') + (w.nova ? ' wia' + (acesa && correcaoDe(w) === feita ? ' feita' : '') : '')} data-w={wi} title={w.nova ? 'Regravada com IA' : undefined}>
        {w.t}
      </span>
    </Fragment>
  )
  // nos cortes finos: esta fala pode se juntar com a de baixo e com a de cima (a divisa com uma fala também aberta é dela)
  const juntaBaixo = useEditor((s) => finos && s.items[i] === it && juntarComAbaixo(s.items, i) != null)
  const acima = useEditor((s) => (finos && !emTodas && s.items[i] === it && i > 0 && juntarComAbaixo(s.items, i - 1) ? s.items[i - 1].uid : undefined))
  const juntaCima = useRespiroEd((s) => acima != null && !s.abertos.has(acima))
  const comBotao = corta || modo === 'au'
  const embaixo = auAberto || (modo === 'mo' && !!ped) || !!aberto || finos
  return (
    <div
      className={'row' + (it.cut ? ' cut' : '') + (finos || auAberto ? ' aberta' : '') + (emTodas ? ' emtodas' : '') + (agora > -2 ? ' playing' : '') + (wmo ? ' mo-sel' : '') + (alvo ? ' mo-alvo' : '') + (noTrecho ? ' notrecho' : '') + (ima ? ' imafala' + (ima === 2 ? ' imamo' : '') : '')}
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
        {/* colunas com uma linha entre elas: tocar | o texto | o botão da fala; embaixo, o que ela abre */}
        <div className={'acg' + (comBotao ? ' combt' : '')}>
          <div className="acplays">{it.start != null && <TocarFala i={i} cortada={it.cut} atual={agora > -2} />}</div>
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
              {ws && ws.length ? (achou ? comMarcas(ws, achou, palavra) : ws.map((w, wi) => palavra(w, wi, wi > 0))) : it.t}
            </span>
            {temAudio && !auAberto && <ResumoAudio it={it} />}
            {modo === 'mo' && motions?.map((m) => <EtiquetaMotion key={m.id} m={m} on={m.id === moSel} />)}
            {it.tag && <span className={'tag ' + it.tag[1]}>{it.tag[0]}</span>}
            {caixas?.map((c, k) => (
              <Apontamento key={k} c={c} />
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
                  title={finos ? 'Fechar os cortes finos desta fala' : 'Cortes finos: ajustar o começo e o fim, quebrar ou juntar'}
                  aria-label={finos ? 'Fechar os cortes finos desta fala' : 'Cortes finos desta fala'}
                  aria-pressed={finos}
                  onClick={(e) => {
                    e.stopPropagation()
                    const uids = useEditor
                      .getState()
                      .items.filter((x): x is Fala => x.type === 'row' && x.start != null && !x.cut && x.uid != null)
                      .map((x) => x.uid!)
                    alternarRespiroFala(it.uid!, uids)
                    const fala = e.currentTarget.closest<HTMLElement>('.row')
                    if (!finos) requestAnimationFrame(() => caberNaLista(fala))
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
              {/* em Mídias e Motion Graphics o painel da fala marcada fica na coluna do meio */}
              {modo === 'mo' && ped && <PainelPedido it={it} p={ped} />}
              {aberto && <EditorMotion m={aberto} />}
              {finos && <CortesFinos it={it} i={i} mirar={setNova} />}
            </div>
          )}
        </div>
      </div>
      {juntaCima && <JuntarFalas i={i - 1} onde="cima" />}
      {juntaBaixo && <JuntarFalas i={i} onde="baixo" />}
    </div>
  )
})
