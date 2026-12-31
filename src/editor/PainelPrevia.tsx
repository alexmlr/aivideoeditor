// Cartão da prévia: vídeo editado, Tocar/Do começo com o tempo, zoom e linha do tempo (régua, trechos, marcas do
// que foi removido e agulha). Igual ao protótipo; a agulha e o tempo são pintados direto no DOM a cada quadro.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { GerandoNaFaixa, PlanoNaFaixa } from './PlanoNaLinha'
import { useGeracaoIA } from './geracaoIA'
import { TXT_INS_IA, useInsIA } from './insercaoIA'
import { useBarraLeg } from './legendasIA'
import { AlcaLinha } from './AlcasLinha'
import { MedidorAudio } from './MedidorAudio'
import { SairTelaCheia, TituloLinha, Tocador, VelocLinha, ZoomLinha } from './ControlesLinha'
import { Traco } from './ControleVoz'
import { marcasRemovidas } from '../core/cortes'
import { arrastarInsert, CAMADAS_MAX, insDe, insFaixas, insRange, limitesInsert, type FaixaInsert } from '../core/inserts'
import { donoDoVao, ed2src, ed2srcIni, ehVao, keptGroups, rowKeepDur, src2ed } from '../core/trechos'
import { tomados, type LadoVinheta } from '../core/vinheta'
import { acaoRoda, acumuladorRoda, PASSO_ZOOM_TECLA, teclaZoom } from './rodaLinha'
import { alturaLivre, aplicarJeito, blocoEm, blocosNoVideo, encaixe, fontePx, largLegenda, limitesLegenda, montarLegenda, mudarLegendas, palavraDaVez, pontoLegenda, posicionarLegenda, useLarguraLetra, useLegendas, useEspacoLeg, type BlocoNoVideo } from './legendas'
import type { Fala, Fonte, Intervalo, ItemRoteiro } from '../core/tipos'
import { sairDoControle, useAbaMeio } from './abaMeio'
import { trechosAgora, useAgora, useTrechos } from './agora'
import { controlarMidia, soltarEscolha } from './controle'
import { AvisoImagem } from './AvisoImagem'
import { tamanhoDe } from './tamanhoCaixa'
import { alternarTelaCheia, sairTelaCheia } from './telaCheia'
import { anguloComIma, enqLimpaMidia, enqPadrao, fmtAgulha, fmtT, geoMidia, girarPonto, type EnqMidia, type Recorte } from './enquadramento'
import { imaGrade } from './grade'
import { BarraPrevia, BotaoBarra } from './BarraPrevia'
import { gradeAtual, LinhasGrade, useGrade } from './BotaoGrade'
import { definirEnqInsert, definirTrecho, insertAtual, insRotulo, removerInsert, type Insert } from './buscaInserts'
import { abrirEnqInsert, duplicarClipe, selecionarMidia, useSelMidia, adicionarCamada, camadaLivre, camadaMaisAlta, fantVista, limparPool, marcarMovCamada, passarPool, pedeCamadaNova, moverParaCamada, removerCamada, rolarCamadas, soltarDoPool, useCamadas, useFantPool, useMovCamada, useNumCamadas, type MovCamada, alternarSelVarias, definirSelVarias, naSelVarias, removerSelVarias, useSelVarias, type RefMidia } from './insercaoPool'
import { JanelaEditarMidia } from './JanelaEditarMidia'
import { JanelaEnqInsert } from './JanelaEnqInsert'
import { abrirMenuMidia, BotaoAudio, BotaoMais, MenuMidia, temSom } from './MenuMidia'
import { MenuMotion } from './MenuMotion'
import { desmarcar, removerMotion, useMotion } from './motionEstado'
import { comSnap, marcarSnap, pontoPerto, pontosSnap, useSnap } from './snap'
import { iniciosFalas, marcarImaAgulha } from './irFala'
import { bordasTransicao, fracTransicao, hovMidia, Losango } from './Transicoes'
import { ARRASTE_POOL, idsArrastados, usePool, useSelPool } from './pool'
import { FaixaCarregando } from './FaixaCarregando'
import { blocosDoVideo, soEmArquivo, traducaoDoVideo, useTraducoes } from './legendasIdiomas'
import { useCargaVoz, useMoverCarga } from './cargaVoz'
import { andou, falaAcesa } from './tocaFala'
import { Previa, previaAtual, prontoPrevia, type Quadro } from './previa'
import { guardarQuadro, segurarQuadro } from './quadroPreso'
import { ehVertical, useEditor } from './store'
import type { ModoRoteiro } from './Roteiro'
import { Sobreposicao } from './sobreposicao'
import { aplicarJuntas, midiasPorCamada, type Rabo } from './juntas'
import { FaixaMotions } from './MotionFaixa'
import { FaixaSons } from './FaixaSons'
import { FaixaVideo } from './FaixaVideo'
import { MenuTrilha } from './MenuTrilha'
import { MenuVideo } from './MenuVideo'
import { cortarBloco, mudarEspaco, selecionarBloco, useSelVideo } from './montagemVideo'
import { cenaNaTela, MotionPrevia, motionsNaTela } from './motionPrevia'
import { VinhetaPrevia } from './vinhetaPrevia'
import { soltarLogo, tirarLogo, useLogoNaTela, VinhetaNaTela } from './vinhetaNaTela'
import { TextoNaPrevia } from './TextoNaPrevia'
import { JanelaCor } from './JanelaCor'
import { useArquivosNoAr } from './arrasteAbertura'
import { abrirIntro } from './abrirIntro'
import { abrirMenuVinheta, ConvitesVinheta, MenuVinheta, VinhetasNaLinha } from './VinhetaNaLinha'
import { removerVinheta, selecionarVinheta, useSelVinheta } from './vinhetas'
import { OndaVoz } from './OndaVoz'
import { PalavrasNaLinha } from './PalavrasNaLinha'
import { abrirTrecho, useJanelaTrecho } from './JanelaTrecho'
import { useVoz } from './vozEstado'
import { useIaNoSom } from './iaNoSom'
import { tirarSom, useSonsIA } from './sonsIA'

const PASSOS_REGUA = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300]
/** Distância mínima (px) entre dois números da régua. */
const REGUA_PX = 80
/** Só mexe no texto (ou no atributo) quando ele muda: escrever o mesmo a cada quadro obriga o navegador a repintar, mesmo parado. */
function escrever(el: Element, v: string, atributo?: string) {
  if (!atributo) {
    if (el.textContent !== v) el.textContent = v
  } else if (el.getAttribute(atributo) !== v) el.setAttribute(atributo, v)
}

interface Props {
  /** Vídeo vertical: os controles e a linha do tempo vão para esta faixa na largura toda (embaixo). */
  faixa?: HTMLElement | null
  /** Etapa: dos Inserts em diante, a faixa dos inserts e os inserts por cima da
   *  prévia; no Motion, a faixa dos motions e os motions desenhados por cima de tudo. */
  modo: ModoRoteiro
  expandido: boolean
  aoExpandir: () => void
  aoEnquadrar: () => void
}


/** O espaço entre as faixas da linha do tempo de Mídias (o --vao de linha.css) e a menor altura de uma faixa antes de as camadas rolarem (px). */
const VAO = 5
const FAIXA_MIN = 24
/** Mais baixa que isto (px), a faixa mostra só o nome de cada coisa, sem as miniaturas dos motions. */
const FAIXA_BAIXA = 40

export function PainelPrevia({ faixa, modo, expandido, aoExpandir, aoEnquadrar }: Props) {
  const comInserts = modo === 'ed' || modo === 'mo'
  // motions (faixa, desenho e gizmo): na etapa Mídias, Trilha Sonora, Efeitos e Motion; soMotion = a etapa Motion antiga, sem mexer nas mídias
  const comMotion = modo === 'mo' || modo === 'ed'
  const soMotion = modo === 'mo'
  const { items, fontes, fps, ranges, edDur } = useTrechos()
  // Mídias: as faixas dividem a altura da linha do tempo em partes iguais (motions, cada camada de mídia, vídeo e trilha; a conta de linha.css).
  // Camadas demais para a altura rolam no lugar delas
  const nCam = useNumCamadas()
  const [alto, setAlto] = useState(0)
  const area = Math.max(90, alto - 41)
  const visiveis = Math.max(2, Math.min(6, Math.floor((area + VAO) / (FAIXA_MIN + VAO)) - 3))
  const camVis = Math.min(nCam, visiveis)
  const altoFaixa = (area - VAO * (2 + camVis)) / (3 + camVis)
  useLayoutEffect(() => {
    if (comInserts && useCamadas.getState().vis !== visiveis) useCamadas.setState({ vis: visiveis })
  }, [comInserts, visiveis])
  // sair da etapa solta o que estava escolhido na linha do tempo
  useEffect(() => {
    if (modo === 'ed')
      return () => {
        soltarEscolha()
        sairDoControle()
      }
  }, [modo])
  const prevRef = useRef<HTMLDivElement>(null)
  // Decupagem e Inserção de Mídias: o botão de expandir põe a prévia em tela cheia (Esc sai)
  const enquadrarRef = useRef(aoEnquadrar)
  enquadrarRef.current = aoEnquadrar
  // o enquadramento do vídeo gravado, para quem está fora daqui (o Controle de Efeitos)
  useEffect(() => {
    const abrir = () => {
      previaAtual.p?.pause()
      enquadrarRef.current()
    }
    previaAtual.enquadrar = abrir
    return () => {
      if (previaAtual.enquadrar === abrir) previaAtual.enquadrar = undefined
    }
  }, [])
  const usaTelaCheia = modo !== 'mo'
  // Decupagem e Tratamento da Voz: clicar na prévia toca ou pausa (em Mídias também, onde não há nada por cima do vídeo: `baixo`, mais abaixo)
  const clicaToca = modo === 'cut' || modo === 'au'
  // (a etapa trocou: a tela cheia era desta)
  useEffect(() => () => void sairTelaCheia(), [])
  const tlineRef = useRef<HTMLDivElement>(null)
  const tscrollRef = useRef<HTMLDivElement>(null)
  const agRef = useRef<HTMLDivElement>(null)
  const tipRef = useRef<HTMLSpanElement>(null)
  // marcador do mouse em cima da linha do tempo (o tempo daquele ponto, acima da régua)
  const hovRef = useRef<HTMLDivElement>(null)
  const timeRef = useRef<HTMLElement>(null)
  const totRef = useRef<HTMLElement>(null)
  const anelRef = useRef<HTMLDivElement>(null)
  const [tocando, setTocando] = useState(false)
  const [zoom, setZoom] = useState(0)
  const [largura, setLargura] = useState(800)
  // a legenda e o jeito dela (aba Legendas Animadas)
  const leg = useLegendas()
  const legOn = leg.on
  // grade de composição (BotaoGrade): só uma ajuda visual na prévia; com ela ligada, mover a mídia gruda nas linhas
  const grade = useGrade()
  const legRef = useRef<HTMLDivElement>(null)
  // as letras por linha seguem o espaço da legenda (largura), o tamanho e o estilo: mudou, refaz os blocos
  const vertical = ehVertical(fontes)
  const letra = useLarguraLetra(leg)
  const legLim = limitesLegenda(leg, vertical, letra.em)
  // (no idioma falado ou na tradução escolhida)
  const legTrad = useTraducoes(traducaoDoVideo)
  const legBlocos = useMemo(
    () => (soEmArquivo(legTrad?.id) ? [] : blocosNoVideo(blocosDoVideo(items, fontes, leg, legLim.bloco, legTrad), ranges, edDur, !!legTrad?.blocos)),
    [items, fontes, ranges, edDur, leg, legLim.bloco, legTrad],
  )
  const verEspaco = useEspacoLeg() && leg.estilo !== 'palavra'
  // inserts que aparecem por cima da prévia (nos Inserts)
  // (mídias coladas com transição: a que sai continua por baixo da que entra, sem aparecer o apresentador no meio)
  const insAtivos = useMemo(() => aplicarJuntas(comInserts ? midiasPorCamada({ items, fontes, fps, ranges, edDur }) : []), [comInserts, items, fontes, fps, ranges, edDur])
  const sobRef = useRef<Sobreposicao[]>([])
  const raboRef = useRef<Sobreposicao[]>([])
  const vinRef = useRef<VinhetaPrevia | null>(null)
  const naTelaRef = useRef<VinhetaNaTela | null>(null)
  const pronto = prontoPrevia(fontes)
  const copiando = fontes.some((f) => f.proxying)
  // dados mais recentes para o laço da prévia (que não re-renderiza)
  // Tratamento da Voz: arrastar na onda escolhe um trecho (p0 = onde começou, de 0 a 1)
  const selAu = useRef<{ p0: number; p1: number; ativo: boolean } | null>(null)
  const selRef = useRef<HTMLDivElement>(null)
  const at = useRef({ items, ranges, edDur, fps, arrastando: false, posArraste: 0, ultAg: -1, fator: 1, leg: [] as BlocoNoVideo[], legLetra: 25, legTxt: '', legY: leg.y, legPx: 0, legCabe: 1, legBloco: -1, comMotion, ins: insAtivos.camadas, rabos: insAtivos.rabos as Rabo[][] })
  at.current = { ...at.current, items, ranges, edDur, fps, leg: legBlocos, legLetra: legLim.letra, comMotion, ins: insAtivos.camadas, rabos: insAtivos.rabos }

  const zoomMax = Math.max(1, (edDur || 0) / 5)
  const fator = Math.pow(zoomMax, zoom / 100)
  at.current.fator = fator

  // legenda: o bloco do roteiro sob a agulha (palavras mantidas), no estilo escolhido (a palavra falada marcada)
  const pintaLegenda = useCallback((x: number) => {
    const el = legRef.current
    if (!el) return
    const c = at.current
    const cfg = useLegendas.getState()
    const bi = blocoEm(c.leg, x)
    const b = bi >= 0 ? c.leg[bi] : null
    const i = b ? palavraDaVez(b, x) : -1
    const txt = b ? bi + '|' + i + '|' + c.legLetra + cfg.estilo + cfg.x + ',' + cfg.y + cfg.caixa + cfg.fonte + cfg.peso + cfg.cor + cfg.ac : ''
    const movendo = el.classList.contains('movendo')
    // (com um motion na tela, ela fica acima ou abaixo dele; aparecendo agora, já nasce no lugar, sem deslizar)
    const y = b && c.comMotion ? alturaLivre(cfg, ehVertical(useEditor.getState().fontes), motionsNaTela(x)) : cfg.y
    if (y !== c.legY) el.style.setProperty('--leg-anda', el.childElementCount ? '.28s' : '0s')
    const mudou = txt !== c.legTxt
    if (mudou) {
      c.legTxt = txt
      aplicarJeito(el, { ...cfg, y }, 'prevleg' + (movendo ? ' movendo' : ''), !movendo)
      if (b) montarLegenda(el, b.l, i, cfg.estilo, c.legLetra)
      else el.replaceChildren()
    } else if (y !== c.legY && !movendo) posicionarLegenda(el, cfg.x, y)
    c.legY = y
    const pv = prevRef.current ? tamanhoDe(prevRef.current) : null
    const w = pv?.w || 533
    const px = fontePx(cfg, w, pv?.h || 300)
    // (uma linha que passaria da borda encolhe até caber; dentro do mesmo bloco, o tamanho não muda de uma palavra para outra)
    if (b && (mudou || px !== c.legPx)) {
      el.style.fontSize = px.toFixed(1) + 'px'
      const cabe = encaixe(el, cfg, w)
      c.legCabe = c.legBloco === bi && px === c.legPx && cfg.estilo !== 'palavra' ? Math.min(c.legCabe, cabe) : cabe
      c.legPx = px
      c.legBloco = bi
    }
    el.style.fontSize = Math.max(5, px * c.legCabe).toFixed(1) + 'px'
  }, [])
  // arrastar a legenda na prévia muda o lugar dela (gruda no centro, com a linha-guia; Alt solta)
  const guiaXRef = useRef<HTMLElement>(null)
  const guiaYRef = useRef<HTMLElement>(null)
  const moverLegenda = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    const el = e.currentTarget
    const pv = prevRef.current
    if (!pv) return
    const r = pv.getBoundingClientRect()
    const { x: x0 } = useLegendas.getState()
    // (com um motion na tela, ela pode não estar na altura escolhida)
    const y0 = at.current.legY
    const px0 = e.clientX
    const py0 = e.clientY
    let pt = { x: x0, y: y0 }
    el.classList.add('movendo')
    const mv = (ev: PointerEvent) => {
      const p = pontoLegenda(x0 + ((ev.clientX - px0) / r.width) * 100, y0 + ((ev.clientY - py0) / r.height) * 100, ev.altKey)
      pt = p
      posicionarLegenda(el, p.x, p.y)
      if (guiaXRef.current) guiaXRef.current.hidden = !p.gx
      if (guiaYRef.current) guiaYRef.current.hidden = !p.gy
    }
    const up = () => {
      removeEventListener('pointermove', mv)
      removeEventListener('pointerup', up)
      removeEventListener('pointercancel', up)
      el.classList.remove('movendo')
      if (guiaXRef.current) guiaXRef.current.hidden = true
      if (guiaYRef.current) guiaYRef.current.hidden = true
      if (pt.x !== x0 || pt.y !== y0) mudarLegendas({ x: pt.x, y: pt.y })
    }
    addEventListener('pointermove', mv)
    addEventListener('pointerup', up)
    addEventListener('pointercancel', up)
  }
  // mudou o jeito da legenda (ou ligou): redesenha já, mesmo parado
  useEffect(() => {
    at.current.legTxt = '-'
    at.current.legBloco = -1
    const p = previaAtual.p
    if (p) pintaLegenda(src2ed(at.current.ranges, at.current.edDur, p.currentTime))
  }, [leg, legBlocos, letra.chegou, pintaLegenda])

  const pintaAgulha = useCallback((x: number, seguir: boolean) => {
    const n = agRef.current
    const tln = tlineRef.current
    const { edDur: D, fator: F } = at.current
    if (!n || !tln) return
    const p = D ? Math.min(1, Math.max(0, x / D)) : 0
    n.style.left = p * 100 + '%'
    escrever(tipRef.current!, fmtAgulha(x))
    if (seguir && F > 1) {
      const sc = tscrollRef.current!
      const px = p * tln.offsetWidth
      if (px < sc.scrollLeft + 30 || px > sc.scrollLeft + sc.clientWidth - 30) sc.scrollLeft = px - sc.clientWidth * 0.15
    }
    n.classList.toggle('borda-esq', p < 0.06)
    n.classList.toggle('borda-dir', p > 0.94)
    escrever(tln, String(Math.round(x)), 'aria-valuenow')
    escrever(tln, String(Math.round(D)), 'aria-valuemax')
    escrever(tln, fmtAgulha(x) + ' de ' + fmtAgulha(D), 'aria-valuetext')
  }, [])

  const aoQuadro = useCallback(
    (q: Quadro) => {
      const c = at.current
      const t = q.t
      if (timeRef.current && totRef.current) {
        escrever(timeRef.current, fmtT(q.trecho ? t : src2ed(c.ranges, c.edDur, t)))
        escrever(totRef.current, q.trecho ? 'trecho original' : '/ ' + fmtT(c.edDur))
        escrever(totRef.current, q.trecho ? 'Tocando o trecho como foi gravado, sem pular os cortes' : '', 'title')
      }
      setTocando(q.tocando)
      const ed = src2ed(c.ranges, c.edDur, t)
      const xAg = c.arrastando ? c.posArraste * c.edDur : ed
      pintaAgulha(xAg, !c.arrastando && Math.abs(xAg - c.ultAg) > 1e-3)
      c.ultAg = xAg
      // a fala e a palavra sob a agulha ficam destacadas (o roteiro rola para mostrá-las)
      const fala = falaAcesa(c.items, c.ranges, q, c.fps)
      let palavra = -1
      const it = c.items[fala] as Fala | undefined
      if (it && it.words && it.words.length) palavra = it.words.findIndex((w) => t >= w.s - 0.02 && t <= w.e + 0.08)
      const a = useAgora.getState()
      const vao = ehVao(t) ? donoDoVao(t) : null
      if (a.fala !== fala || a.palavra !== palavra || a.vao !== vao) useAgora.setState({ fala, palavra, vao })
      andou(q, ed, c.edDur, fala)
      const p = (c.edDur ? Math.min(1, xAg / c.edDur) : 0).toFixed(4)
      if (anelRef.current && anelRef.current.style.getPropertyValue('--p') !== p) anelRef.current.style.setProperty('--p', p)
      pintaLegenda(ed)
      // (ouvindo uma fala cortada como foi gravada, não há mídia: ela não está no vídeo; num momento de impacto, quem aparece é a pessoa)
      const semMidia = q.trecho || cenaNaTela.sim
      sobRef.current.forEach((s, k) => s.pintar(ed, q.tocando, (!semMidia && c.ins[k]?.find((x) => ed >= x.rg[0] && ed < x.rg[1])) || null))
      // o pedaço a mais da mídia que sai numa junção (antes da junção: invisível, só carregando)
      raboRef.current.forEach((s, k) => {
        const r = (!semMidia && c.rabos[k]?.find((x) => ed >= x.de && ed < x.rg[1])) || null
        s.pintar(ed, q.tocando, r, r && ed < r.ate ? 0 : 1)
      })
      vinRef.current?.pintar(c.ranges, c.edDur, ed, q.tocando, q.trecho)
      naTelaRef.current?.pintar()
    },
    [pintaAgulha, pintaLegenda],
  )

  // a prévia nasce quando todas as partes tocam no navegador e morre ao sair da etapa
  const chaveFontes = fontes.map((f) => f.url).join('|')
  // trocar de etapa não pisca: o último quadro da etapa anterior fica na frente até esta ter imagem
  useLayoutEffect(() => {
    if (!pronto || !prevRef.current) return
    const soltar = segurarQuadro(prevRef.current, fontes, () => previaAtual.p?.el)
    return () => {
      const v = previaAtual.p?.el
      guardarQuadro(v, v?.dataset.src)
      soltar()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pronto, chaveFontes])
  useEffect(() => {
    if (!pronto || !prevRef.current) return
    const p = new Previa(prevRef.current, fontes, aoQuadro)
    previaAtual.p = p
    // na etapa do áudio o som já passa pelos medidores, mesmo sem tratamento
    if (modo === 'au') p.tratarSom()
    return () => {
      p.destruir()
      if (previaAtual.p === p) previaAtual.p = null
      useAgora.setState({ fala: -1, palavra: -1, vao: null })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pronto, chaveFontes, aoQuadro])

  // teclado: espaço toca/pausa (Decupagem, Inserção de Mídias e Motion); Delete remove a mídia selecionada
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return
      const t = e.target as HTMLElement | null
      // digitando num campo, ou com uma janela aberta, as teclas são do campo/janela
      const tipo = t?.tagName === 'INPUT' ? (t as HTMLInputElement).type : ''
      if (t && (t.isContentEditable || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || (t.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'range'].includes(tipo)))) return
      if (document.querySelector('dialog[open], .mmenu, .trpainel')) return
      if (e.code === 'Space' || e.key === ' ') {
        // Shift + espaço: toca do começo
        e.preventDefault()
        if (!e.repeat) document.getElementById(e.shiftKey ? 'bRestart' : 'bPlay')?.click()
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && comInserts && useLogoNaTela.getState().lado) {
        // a logo da abertura, com a moldura dela à vista
        e.preventDefault()
        tirarLogo(useLogoNaTela.getState().lado!)
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && comInserts && useSelVinheta.getState().lado) {
        // a abertura ou o encerramento
        e.preventDefault()
        removerVinheta(useSelVinheta.getState().lado!)
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && (comInserts || soMotion) && useMotion.getState().sel) {
        // motion selecionado (caixa na coluna, bloco na faixa ou o gizmo na prévia)
        e.preventDefault()
        removerMotion(useMotion.getState().sel!)
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && (comInserts || soMotion) && useMotion.getState().pedFoco != null) {
        // trecho marcado em foco (painel "Fala marcada" aberto): desmarca
        e.preventDefault()
        desmarcar(useMotion.getState().pedFoco!)
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && modo === 'ed' && useSonsIA.getState().sel) {
        // a trilha ou o efeito escolhido na linha do tempo
        e.preventDefault()
        tirarSom(useSonsIA.getState().sel)
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && modo === 'ed' && useSelVideo.getState().sel) {
        // o bloco do vídeo gravado (sai do vídeo) ou o espaço em branco (fecha)
        e.preventDefault()
        const { uid, vao } = useSelVideo.getState().sel!
        if (vao) mudarEspaco(uid, 0)
        else cortarBloco(uid)
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && comInserts && !soMotion && useSelVarias.getState().sel.length > 1) {
        // várias mídias selecionadas na linha do tempo: tira todas
        e.preventDefault()
        removerSelVarias()
      } else if (e.key === 'Escape' && comInserts) {
        if (!soltarLogo()) soltarEscolha()
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && comInserts && !soMotion && useSelMidia.getState().sel) {
        e.preventDefault()
        removerSelecionada()
      }
    }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  }, [comInserts, soMotion, modo])

  // inserts por cima da prévia (clicar neles escolhe; no vídeo, toca ou pausa)
  useEffect(() => {
    if (!pronto || !comInserts || !prevRef.current) return
    const box = prevRef.current
    const ss = Array.from({ length: CAMADAS_MAX }, (_, c) => new Sobreposicao(box, c))
    sobRef.current = ss
    const rs = Array.from({ length: CAMADAS_MAX }, (_, c) => new Sobreposicao(box, c - 0.5, true))
    raboRef.current = rs
    // arrastar a mídia (enviada) na prévia muda a posição dela no quadro; pode passar da borda (clicar na prévia não
    // toca/pausa). Vale a camada de cima que tem mídia sob o ponteiro.
    // a mídia de cima sob o ponteiro
    const achar = (x: number, y: number, qualquer = false) => {
      for (let c = ss.length - 1; c >= 0; c--) {
        const a = ss[c].alvoArraste(x, y, qualquer)
        if (a) return { ...a, s: ss[c], c }
      }
      return null
    }
    // a seleção fica no estado (moldura na prévia e botão embaixo dela)
    const pintarSel = (sel: { uid: number; camada: number } | null) => ss.forEach((s, c) => s.selecionar(sel && sel.camada === c ? sel.uid : null))
    pintarSel(useSelMidia.getState().sel)
    const semSel = useSelMidia.subscribe((st) => pintarSel(st.sel))
    // alças da moldura: nos cantos mudam o tamanho (zoom; o canto oposto fica parado), nos lados recortam a mídia
    const redimensionar = (e: PointerEvent, k: string, c: number) => {
      const s = ss[c]
      const m = s?.midiaSelecionada()
      if (!m || m.v.kind !== 'up') return
      e.preventDefault()
      e.stopPropagation()
      const e0: EnqMidia = (insertAtual(m.uid, c) || m.v).enq || enqPadrao()
      const c0: Recorte = e0.c || [0, 0, 0, 0]
      // a mídia inteira (com a parte recortada) na tela, sem a rotação; o ponteiro entra no espaço da mídia (desgirado)
      const bx = box.getBoundingClientRect()
      const g = m.g
      const gcx = bx.left + g.cx
      const gcy = bx.top + g.cy
      const loc = (x: number, y: number) => (g.r ? girarPonto(x, y, gcx, gcy, -g.r) : [x, y])
      const r = { left: bx.left + g.full.left, top: bx.top + g.full.top, right: bx.left + g.full.right, bottom: bx.top + g.full.bottom, width: g.full.width, height: g.full.height }
      const vis = { l: r.left + r.width * c0[0], t: r.top + r.height * c0[1], r: r.right - r.width * c0[2], b: r.bottom - r.height * c0[3] }
      const vert = ehVertical(useEditor.getState().fontes)
      const [x0, y0] = loc(e.clientX, e.clientY)
      const lado = k.length === 1
      let atual = e0
      let mexeu = false
      const cur = lado ? (k === 'e' || k === 'w' ? 'ew' : 'ns') : k === 'nw' || k === 'se' ? 'nwse' : 'nesw'
      document.body.classList.add('redimmidia', 'redim-' + cur)
      let mv: (ev: PointerEvent) => void
      if (lado) {
        const MIN = 0.05 // sempre sobra um pedaço da mídia
        const lim = (v: number, max: number) => Math.max(0, Math.min(max, v))
        mv = (ev) => {
          mexeu = true
          const [px, py] = loc(ev.clientX, ev.clientY)
          const dx = (px - x0) / r.width
          const dy = (py - y0) / r.height
          const n: Recorte = [...c0]
          if (k === 'w') n[0] = lim(c0[0] + dx, 1 - c0[2] - MIN)
          if (k === 'e') n[2] = lim(c0[2] - dx, 1 - c0[0] - MIN)
          if (k === 'n') n[1] = lim(c0[1] + dy, 1 - c0[3] - MIN)
          if (k === 's') n[3] = lim(c0[3] - dy, 1 - c0[1] - MIN)
          atual = { ...e0, c: n }
          s.moverTemp(atual)
        }
      } else {
        const sx = k.includes('e') ? 1 : -1
        const sy = k.includes('s') ? 1 : -1
        // canto oposto (âncora) e a diagonal da parte que aparece
        const ax = sx > 0 ? vis.l : vis.r
        const ay = sy > 0 ? vis.t : vis.b
        const vw = vis.r - vis.l
        const vh = vis.b - vis.t
        const d2 = vw * vw + vh * vh || 1
        const proj = (x: number, y: number) => ((x - ax) * sx * vw + (y - ay) * sy * vh) / d2
        const p0 = Math.max(0.05, proj(x0, y0))
        const cx0 = r.left + r.width / 2
        const cy0 = r.top + r.height / 2
        mv = (ev) => {
          mexeu = true
          const b = box.getBoundingClientRect()
          const [px, py] = loc(ev.clientX, ev.clientY)
          const z = Math.max(0.05, Math.min(3, e0.z * (proj(px, py) / p0)))
          const f = z / e0.z
          // o centro novo (no espaço da mídia) volta para a tela girado em volta do centro antigo
          const [cx, cy] = g.r ? girarPonto(ax + (cx0 - ax) * f, ay + (cy0 - ay) * f, gcx, gcy, g.r) : [ax + (cx0 - ax) * f, ay + (cy0 - ay) * f]
          atual = enqLimpaMidia({ ...e0, z, ox: (cx - b.left) / b.width - 0.5, oy: (cy - b.top) / b.height - 0.5 }, m.v.w, m.v.h, vert)
          s.moverTemp(atual)
        }
      }
      const up = () => {
        removeEventListener('pointermove', mv)
        removeEventListener('pointerup', up)
        removeEventListener('pointercancel', up)
        document.body.classList.remove('redimmidia', 'redim-nwse', 'redim-nesw', 'redim-ew', 'redim-ns')
        if (!mexeu) return
        definirEnqInsert(m.uid, atual, c)
        s.moverTemp(null)
        const p = previaAtual.p
        if (p && p.paused) p.irPara(p.currentTime, true)
      }
      addEventListener('pointermove', mv)
      addEventListener('pointerup', up)
      addEventListener('pointercancel', up)
    }
    // alça de girar: o ângulo segue o ponteiro em volta do centro da mídia, com ímã de 45 em 45 graus e o valor ao lado
    const girar = (e: PointerEvent, c: number) => {
      const s = ss[c]
      const m = s?.midiaSelecionada()
      if (!m || m.v.kind !== 'up') return
      e.preventDefault()
      e.stopPropagation()
      const e0: EnqMidia = (insertAtual(m.uid, c) || m.v).enq || enqPadrao()
      const bx = box.getBoundingClientRect()
      const cx = bx.left + m.g.cx
      const cy = bx.top + m.g.cy
      const ang = (x: number, y: number) => (Math.atan2(y - cy, x - cx) * 180) / Math.PI
      const a0 = ang(e.clientX, e.clientY)
      const r0 = e0.r || 0
      const tip = document.createElement('div')
      tip.className = 'giratip'
      box.appendChild(tip)
      let atual = e0
      let mexeu = false
      document.body.classList.add('girando')
      const mv = (ev: PointerEvent) => {
        mexeu = true
        const r = anguloComIma(r0 + ang(ev.clientX, ev.clientY) - a0)
        atual = { ...e0, r }
        s.moverTemp(atual)
        tip.textContent = Math.round(r) + '°'
        const b = box.getBoundingClientRect()
        tip.style.left = Math.min(b.width - tip.offsetWidth - 4, Math.max(4, ev.clientX - b.left + 18)) + 'px'
        tip.style.top = Math.min(b.height - tip.offsetHeight - 4, Math.max(4, ev.clientY - b.top + 18)) + 'px'
      }
      const up = () => {
        removeEventListener('pointermove', mv)
        removeEventListener('pointerup', up)
        removeEventListener('pointercancel', up)
        document.body.classList.remove('girando')
        tip.remove()
        if (!mexeu) return
        definirEnqInsert(m.uid, atual, c)
        s.moverTemp(null)
        const p = previaAtual.p
        if (p && p.paused) p.irPara(p.currentTime, true)
      }
      addEventListener('pointermove', mv)
      addEventListener('pointerup', up)
      addEventListener('pointercancel', up)
    }
    // barra flutuante da mídia selecionada (embaixo da moldura)
    const acao = (ev: Event) => {
      const d = (ev as CustomEvent<{ acao: string; uid: number; camada: number; botao: HTMLElement }>).detail
      if (d.acao === 'enq') abrirEnqInsert(d.uid, d.camada)
      else if (d.acao === 'dup') duplicarClipe(d.uid, d.camada)
      else if (d.acao === 'rem') removerSelecionada()
      else if (d.acao === 'mais') {
        const r = d.botao.getBoundingClientRect()
        abrirMenuMidia({ preventDefault() {}, stopPropagation() {}, clientX: r.left, clientY: r.bottom + 6 }, d.uid, d.camada)
      }
    }
    const pararSeToca = () => {
      const p = previaAtual.p
      if (p && (!p.paused || p.tocando)) p.pause()
    }
    // um clique (sem arrastar) no vídeo toca ou pausa; o segundo, logo depois, desfaz o primeiro, e o enquadramento abre onde a agulha estava
    let clique = { quando: -1e4, t: 0 }
    const tocarNoClique = (e: PointerEvent) => {
      const up = (ev: PointerEvent) => {
        removeEventListener('pointerup', up)
        removeEventListener('pointercancel', up)
        const p = previaAtual.p
        if (!p || ev.type !== 'pointerup' || Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) > 5) return
        if (ev.timeStamp - clique.quando > 600) clique = { quando: ev.timeStamp, t: p.currentTime }
        p.alternar()
      }
      addEventListener('pointerup', up)
      addEventListener('pointercancel', up)
    }
    // a abertura e o encerramento cobrem o quadro: o clique é neles
    const naVinheta = (e: MouseEvent) => (e.target as HTMLElement).closest?.<HTMLElement>('.vinov')?.dataset.lado as LadoVinheta | undefined
    const baixo = (e: PointerEvent) => {
      // (a legenda tem o arrasto dela: a mídia que está por baixo não vai junto)
      if (e.button !== 0 || soMotion || (e.target as HTMLElement).closest?.('.prevleg')) return
      const vin = naVinheta(e)
      if (vin) {
        pararSeToca()
        return naTelaRef.current ? naTelaRef.current.apertou(e, vin) : abrirIntro(vin)
      }
      const alca = (e.target as HTMLElement).closest?.('.selalca, .selgira') as HTMLElement | null
      const selAgora = useSelMidia.getState().sel
      if (alca && selAgora && alca.dataset.alca === 'gira') return girar(e, selAgora.camada)
      if (alca && selAgora) return redimensionar(e, alca.dataset.alca || 'se', selAgora.camada)
      const alvo = achar(e.clientX, e.clientY)
      // clicar fora das mídias solta o que estava escolhido e toca ou pausa (com a moldura de uma mídia à vista, o primeiro clique só a solta); com o
      // Controle de Efeitos aberto, ele passa a mostrar o vídeo gravado que está na tela
      if (!alvo) {
        if (!ss.some((s) => s.midiaSelecionada()) && !(e.target as HTMLElement).closest?.('button')) tocarNoClique(e)
        soltarEscolha()
        const { fala, vao } = useAgora.getState()
        const uid = vao ?? trechosAgora().items[fala]?.uid
        if (uid != null && useAbaMeio.getState().aba === 'efeitos') selecionarBloco({ uid, ...(vao != null && { vao: true }) })
        return
      }
      // a mídia clicada fica selecionada (moldura); sem arrastar, abrem os controles dela
      pararSeToca()
      selecionarVinheta(null)
      selecionarMidia({ uid: alvo.uid, camada: alvo.c })
      e.preventDefault()
      const A = alvo
      const W = box.clientWidth || 1
      const H = box.clientHeight || 1
      const e0 = (insertAtual(A.uid, A.c) || A.v).enq || enqPadrao()
      const vert = ehVertical(useEditor.getState().fontes)
      const x0 = e.clientX
      const y0 = e.clientY
      let mexeu = false
      let atual = e0
      const mv = (ev: PointerEvent) => {
        const dx = ev.clientX - x0
        const dy = ev.clientY - y0
        if (!mexeu && Math.hypot(dx, dy) < 4) return
        if (!mexeu) {
          mexeu = true
          document.body.classList.add('movendomidia')
        }
        atual = enqLimpaMidia({ ...e0, ox: e0.ox + dx / W, oy: e0.oy + dy / H }, A.v.w, A.v.h, vert)
        // as bordas da mídia grudam de leve nas bordas do quadro; com a grade ligada, também nas linhas dela
        // (Alt solta o ímã)
        const d = gradeAtual() || 1
        if (!ev.altKey) {
          const g = geoMidia(atual, A.v.w, A.v.h, W, H)
          let { l, t, r, b } = g.vis
          if (g.r) {
            // girada: vale a caixa em volta da parte que aparece
            const ps = [[l, t], [r, t], [r, b], [l, b]].map(([x, y]) => girarPonto(x, y, g.cx, g.cy, g.r))
            l = Math.min(...ps.map((p) => p[0]))
            r = Math.max(...ps.map((p) => p[0]))
            t = Math.min(...ps.map((p) => p[1]))
            b = Math.max(...ps.map((p) => p[1]))
          }
          const im = imaGrade({ l, t, r, b }, W, H, d)
          if (im.dx || im.dy) atual = enqLimpaMidia({ ...atual, ox: atual.ox + im.dx / W, oy: atual.oy + im.dy / H }, A.v.w, A.v.h, vert)
        }
        A.s.moverTemp(atual)
      }
      const up = () => {
        removeEventListener('pointermove', mv)
        removeEventListener('pointerup', up)
        removeEventListener('pointercancel', up)
        document.body.classList.remove('movendomidia')
        if (!mexeu) return controlarMidia(A.uid, A.c)
        definirEnqInsert(A.uid, atual, A.c)
        A.s.moverTemp(null)
        // o clique que vem depois de arrastar não toca/pausa
        const trava = (ev: MouseEvent) => {
          ev.stopPropagation()
          ev.preventDefault()
        }
        addEventListener('click', trava, true)
        setTimeout(() => removeEventListener('click', trava, true), 80)
        const p = previaAtual.p
        if (p && p.paused) p.irPara(p.currentTime, true)
      }
      addEventListener('pointermove', mv)
      addEventListener('pointerup', up)
      addEventListener('pointercancel', up)
    }
    // nada de arrastar nativo (imagem fantasma) dentro da prévia
    const semNativo = (e: DragEvent) => e.preventDefault()
    // botão direito na mídia: seleciona e abre o mesmo menu da linha do tempo e do roteiro
    const menu = (e: MouseEvent) => {
      if (soMotion) return
      const vin = naVinheta(e)
      if (vin) {
        e.preventDefault()
        selecionarVinheta(vin)
        return abrirMenuVinheta(vin, e.clientX, e.clientY)
      }
      const alvo = achar(e.clientX, e.clientY, true)
      if (!alvo) return
      selecionarMidia({ uid: alvo.uid, camada: alvo.c })
      abrirMenuMidia(e, alvo.uid, alvo.c)
    }
    // dois cliques na mídia: abre o enquadramento dela; fora das mídias, o do vídeo principal
    const duplo = (e: MouseEvent) => {
      if (soMotion || e.button !== 0 || naVinheta(e)) return
      const alvo = achar(e.clientX, e.clientY, true)
      if (!alvo) {
        const p = previaAtual.p
        p?.pause()
        if (p && e.timeStamp - clique.quando < 1200) p.irPara(clique.t, true)
        enquadrarRef.current()
        return
      }
      e.preventDefault()
      selecionarMidia({ uid: alvo.uid, camada: alvo.c })
      abrirEnqInsert(alvo.uid, alvo.c)
    }
    box.addEventListener('pointerdown', baixo)
    box.addEventListener('selacao', acao)
    box.addEventListener('contextmenu', menu)
    box.addEventListener('dblclick', duplo)
    box.addEventListener('dragstart', semNativo)
    return () => {
      box.removeEventListener('pointerdown', baixo)
      box.removeEventListener('selacao', acao)
      box.removeEventListener('contextmenu', menu)
      box.removeEventListener('dblclick', duplo)
      box.removeEventListener('dragstart', semNativo)
      semSel()
      ss.forEach((s) => s.destruir())
      sobRef.current = []
      rs.forEach((s) => s.destruir())
      raboRef.current = []
    }
  }, [pronto, comInserts, soMotion])

  // motions por cima da prévia (canvas redesenhado a cada quadro) e o gizmo
  useEffect(() => {
    if (!pronto || !comMotion || !prevRef.current) return
    const m = new MotionPrevia(prevRef.current)
    return () => m.destruir()
  }, [pronto, comMotion])

  // a abertura e o encerramento, por cima de tudo
  useEffect(() => {
    if (!pronto || !comInserts || !prevRef.current) return
    const v = new VinhetaPrevia(prevRef.current)
    vinRef.current = v
    const toque = new VinhetaNaTela(prevRef.current)
    naTelaRef.current = toque
    return () => {
      v.destruir()
      vinRef.current = null
      toque.destruir()
      naTelaRef.current = null
    }
  }, [pronto, comInserts])

  useEffect(() => {
    previaAtual.p?.setRanges(ranges, edDur, fontes)
    previaAtual.p?.aplicarEnquadramento(fontes)
  }, [ranges, edDur, fontes, pronto])

  useLayoutEffect(() => {
    const tln = tlineRef.current
    if (!tln) return
    // (a altura em passos de 4 px: puxando a borda, nem todo pixel refaz as faixas)
    const mede = () => {
      setLargura(tln.offsetWidth || 800)
      setAlto(Math.round(tln.offsetHeight / 4) * 4)
    }
    mede()
    const ro = new ResizeObserver(mede)
    ro.observe(tln)
    return () => ro.disconnect()
  }, [faixa])

  // ---- zoom: mantém o ponto sob a âncora (a agulha, ou o mouse na roda) ----
  const ancoraZoom = useRef<{ frac: number; ancora: number } | null>(null)
  const aplicaZoom = (v: number, ancoraX?: number) => {
    const sc = tscrollRef.current!
    const antes = tlineRef.current!.offsetWidth || 1
    const ancora = ancoraX == null ? sc.clientWidth / 2 : ancoraX
    ancoraZoom.current = { frac: (sc.scrollLeft + ancora) / antes, ancora }
    setZoom(Math.min(100, Math.max(0, v)))
  }
  useLayoutEffect(() => {
    const a = ancoraZoom.current
    if (!a) return
    ancoraZoom.current = null
    const sc = tscrollRef.current!
    sc.scrollLeft = a.frac * tlineRef.current!.offsetWidth - a.ancora
  }, [zoom])
  const ancoraAgulha = () => agRef.current!.offsetLeft - tscrollRef.current!.scrollLeft
  useEffect(() => {
    const sc = tscrollRef.current!
    const soma = acumuladorRoda()
    const roda = (e: WheelEvent) => {
      // roda = anda com a agulha; Ctrl + roda (ou a pinça) = zoom no ponto do mouse; Shift + roda rola a linha
      const { edDur: D, ranges: rg, arrastando } = at.current
      const a = acaoRoda(e, D * (sc.clientWidth / (tlineRef.current!.offsetWidth || 1)))
      if (!a) return
      e.preventDefault()
      if (a.tipo === 'zoom') {
        const r = sc.getBoundingClientRect()
        setZoom((z) => {
          const antes = tlineRef.current!.offsetWidth || 1
          const ancora = e.clientX - r.left
          ancoraZoom.current = { frac: (sc.scrollLeft + ancora) / antes, ancora }
          return Math.min(100, Math.max(0, z + a.d))
        })
        return
      }
      const v = previaAtual.p
      if (!v || !v.pronto || !D || arrastando) return
      v.irPara(ed2srcIni(rg, soma(src2ed(rg, D, v.currentTime), a.d, D - 0.01)), true)
    }
    sc.addEventListener('wheel', roda, { passive: false })
    return () => sc.removeEventListener('wheel', roda)
  }, [faixa])
  // teclas − e =: zoom out e zoom in da linha do tempo (a agulha fica no lugar)
  const zoomTecla = useRef<(s: number) => void>(() => {})
  zoomTecla.current = (s) => tscrollRef.current?.offsetParent && aplicaZoom(zoom + s * PASSO_ZOOM_TECLA, ancoraAgulha())
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const s = teclaZoom(e)
      if (!s) return
      e.preventDefault()
      zoomTecla.current(s)
    }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  }, [])

  // ---- arrastar a agulha e teclado ----
  const ir = (e: React.PointerEvent) => {
    const tl = tlineRef.current!.querySelector('.tl')!.getBoundingClientRect()
    let p = Math.min(1, Math.max(0, (e.clientX - tl.left) / tl.width))
    // ímã leve: perto do começo de uma fala (a até 6 px), a agulha gruda nele; com Alt ela corre solta
    const ima = e.altKey ? null : pontoPerto(p * edDur, iniciosFalas(), (6 / Math.max(1, tl.width)) * edDur)
    if (ima != null) p = ima / edDur
    agRef.current?.classList.toggle('ima', ima != null)
    marcarImaAgulha(ima)
    at.current.posArraste = p
    pintaAgulha(p * edDur, false)
    const v = previaAtual.p
    if (v && v.pronto) v.irPara(ed2srcIni(ranges, p * edDur))
  }
  const teclado = (e: React.KeyboardEvent) => {
    const v = previaAtual.p
    if (!v || !edDur) return
    const fr = 1 / fps
    const d = ({ ArrowRight: e.shiftKey ? 5 : fr, ArrowLeft: e.shiftKey ? -5 : -fr, Home: -1e9, End: 1e9 } as Record<string, number>)[e.key]
    if (d == null) return
    e.preventDefault()
    v.irPara(ed2srcIni(ranges, Math.min(edDur - 0.01, Math.max(0, src2ed(ranges, edDur, v.currentTime) + d))), true)
  }

  // ---- régua, trechos e marcas ----
  const regua = useMemo(() => {
    const D = edDur || 0
    if (!D) return []
    // um número a cada ~80 px da linha do tempo (mais números com a linha larga ou com zoom)
    const step = PASSOS_REGUA.find((s) => s >= (D * REGUA_PX) / Math.max(1, largura)) || 600
    const minor = step / 5
    const rot = (x: number) => (step < 1 ? x.toFixed(1).replace('.', ',') + 's' : x < 60 ? Math.round(x) + 's' : fmtT(x))
    const n = Math.round(D / minor)
    const out: { left: number; mj: boolean; rot: string | null }[] = []
    for (let k = 0; k <= n; k++) {
      const x = k * minor
      const mj = Math.abs(x / step - Math.round(x / step)) < 1e-6
      const left = (x / D) * 100
      // rótulo só se couber inteiro antes do fim da linha do tempo
      out.push({ left, mj, rot: mj && (left / 100) * largura + 38 <= largura ? rot(x) : null })
    }
    return out
  }, [edDur, fator, largura])

  const segs = useMemo(() => {
    if (!edDur) return []
    const out: { a: number; b: number; ins?: boolean }[] = []
    for (const it of items) {
      if (it.type !== 'row' || it.start == null || rowKeepDur(it, fontes, fps) <= 0) continue
      const g = keptGroups(it, fontes, fps)
      const a = src2ed(ranges, edDur, g[0].s)
      const b = src2ed(ranges, edDur, g[g.length - 1].e)
      out.push({ a, b })
      // o azul do insert cobre só o trecho onde ele entra, por cima da fala (nos Inserts ele tem faixa própria)
      const ir = comInserts ? null : insRange(it, fontes, fps)
      if (ir) {
        const ia = src2ed(ranges, edDur, ir[0])
        const ib = src2ed(ranges, edDur, ir[1])
        if (ib > ia) out.push({ a: ia, b: ib, ins: true })
      }
    }
    return out
  }, [items, fontes, fps, ranges, edDur, comInserts])

  const marcas = useMemo(() => marcasRemovidas(items, fontes, ranges, edDur, fontes[0]?.dur || 0), [items, fontes, ranges, edDur])

  // a agulha acompanha as edições mesmo com a prévia parada
  useEffect(() => {
    const v = previaAtual.p
    if (v && v.pronto) pintaAgulha(src2ed(ranges, edDur, v.currentTime), false)
  }, [ranges, edDur, fator, pintaAgulha, faixa])

  const Dv = edDur || 1
  // Inserção de Mídias e Motion: os cortes já foram validados
  const validado = comInserts || comMotion || modo === 'au'
  const temVideo = fontes.some((f) => f.thumb || f.ok)
  const controles = (
    <>
      {/* a borda de cima (só onde há a faixa das mídias): arrastar para cima aumenta a altura da linha do tempo */}
      {comInserts && <AlcaLinha />}
      <Tocador
        agora="0:00"
        total={'/ ' + fmtT(edDur)}
        refAgora={timeRef}
        refTotal={totRef}
        refAnel={anelRef}
        tocando={tocando}
        parado={!pronto}
        aoTocar={() => {
          const v = previaAtual.p
          if (!v) return
          if (!v.paused || v.tocando) {
            v.pause()
            setTocando(false)
          } else v.tocar()
        }}
        aoComeco={() => previaAtual.p?.doComeco()}
      />
      <div className="tlhead">
        <TituloLinha />
        <VelocLinha />
        <ZoomLinha id="tzoom" zoom={zoom} fator={fator} aoMudar={(v) => aplicaZoom(v, ancoraAgulha())} />
        <SairTelaCheia />
      </div>
      {/* as camadas: na linha da régua, em cima do tocador */}
      {comInserts && <ControleCamadas />}
      <div className={'tscroll' + (fator > 1 ? ' rolando' : '')} ref={tscrollRef}>
        <div
          className={'tline' + (comInserts && altoFaixa < FAIXA_BAIXA ? ' baixas' : '')}
          ref={tlineRef}
          style={{ width: fator * 100 + '%', '--ncam': camVis } as React.CSSProperties}
          role="slider"
          tabIndex={0}
          aria-label="Linha do tempo da prévia editada"
          onPointerDown={(e) => {
            if (!edDur || e.button !== 0) return
            const alvo = e.target as HTMLElement
            // clicar no fundo das faixas solta o que estava escolhido (a régua e a agulha só mudam o ponto do vídeo)
            if (modo === 'ed' && !alvo.closest('.truler, .tneedle')) soltarEscolha()
            // com o enquadramento aberto, a linha do tempo só move a agulha
            if (modo === 'au' && !document.body.classList.contains('enq-aberto') && alvo.closest('.tl') && !alvo.closest('.ttrecho')) {
              const tl = tlineRef.current!.querySelector('.tl')!.getBoundingClientRect()
              const p = Math.min(1, Math.max(0, (e.clientX - tl.left) / tl.width))
              selAu.current = { p0: p, p1: p, ativo: false }
              e.currentTarget.setPointerCapture(e.pointerId)
              return
            }
            at.current.arrastando = true
            e.currentTarget.setPointerCapture(e.pointerId)
            e.currentTarget.classList.add('arrastando')
            ir(e)
          }}
          onPointerMove={(e) => {
            if (at.current.arrastando) ir(e)
            const sa = selAu.current
            if (sa) {
              const tl = tlineRef.current!.querySelector('.tl')!.getBoundingClientRect()
              sa.p1 = Math.min(1, Math.max(0, (e.clientX - tl.left) / tl.width))
              if (!sa.ativo && Math.abs(sa.p1 - sa.p0) * tl.width > 5) sa.ativo = true
              const b = selRef.current
              if (b && sa.ativo) {
                b.hidden = false
                b.style.left = Math.min(sa.p0, sa.p1) * 100 + '%'
                b.style.width = Math.abs(sa.p1 - sa.p0) * 100 + '%'
                b.firstElementChild!.textContent = fmtAgulha(Math.abs(sa.p1 - sa.p0) * edDur)
              }
            }
            const h = hovRef.current
            const tl = tlineRef.current?.querySelector('.tl')?.getBoundingClientRect()
            if (!h || !tl || !edDur) return
            const p = Math.min(1, Math.max(0, (e.clientX - tl.left) / tl.width))
            // perto da agulha o rótulo dela já mostra o tempo
            const ag = agRef.current ? parseFloat(agRef.current.style.left || '0') / 100 : -1
            h.hidden = Math.abs(p - ag) * tl.width < 46
            h.style.left = p * 100 + '%'
            h.classList.toggle('borda-esq', p < 0.03)
            h.classList.toggle('borda-dir', p > 0.97)
            h.firstElementChild!.textContent = fmtAgulha(p * edDur)
          }}
          onPointerLeave={() => {
            if (hovRef.current) hovRef.current.hidden = true
          }}
          onClickCapture={() => {
            // a agulha acaba de vir para cá, com o rótulo dela
            if (hovRef.current) hovRef.current.hidden = true
          }}
          onPointerUp={(e) => {
            at.current.arrastando = false
            e.currentTarget.classList.remove('arrastando')
            agRef.current?.classList.remove('ima')
            marcarImaAgulha(null)
            const sa = selAu.current
            if (!sa) return
            selAu.current = null
            if (selRef.current) selRef.current.hidden = true
            const a = Math.min(sa.p0, sa.p1) * edDur
            const b = Math.max(sa.p0, sa.p1) * edDur
            // arrastou um pedaço: abre o tratamento dele; só clicou: a agulha vai para lá
            if (sa.ativo && b - a >= 0.2) {
              const t = edParaT(ranges, a, b)
              if (t.length) {
                previaAtual.p?.pause()
                abrirTrecho(t)
              }
            } else ir(e)
          }}
          onPointerCancel={(e) => {
            at.current.arrastando = false
            e.currentTarget.classList.remove('arrastando')
            selAu.current = null
            if (selRef.current) selRef.current.hidden = true
          }}
          onKeyDown={teclado}
        >
          <div className="truler">
            {regua.map((r, k) => (
              <span key={k}>
                <i className={r.mj ? 'mj' : ''} style={{ left: r.left + '%' }} />
                {r.rot && <b style={{ left: r.left + '%' }}>{r.rot}</b>}
              </span>
            ))}
          </div>
          <div className={'tl' + (validado ? ' validado' : '')}>
            {/* depois da validação: uma faixa contínua, com uma linha fina onde houve corte */}
            {modo === 'au' && edDur > 0 && <OndaVoz de={0} ate={edDur} barra={3} vao={2} />}
            {modo === 'au' && edDur > 0 && <FaixaTrechosAudio ranges={ranges} edDur={edDur} />}
            {modo === 'au' && edDur > 0 && <PalavrasNaLinha ranges={ranges} edDur={edDur} />}
            {modo === 'au' && <CarregandoOnda />}
            {modo === 'au' && (
              <div className="tselecao" ref={selRef} hidden>
                <span />
              </div>
            )}
            {/* (em Mídias, cada fala já é um bloco) */}
            {validado &&
              modo !== 'ed' &&
              marcas.map((m, k) => (
                <span key={'c' + k} className="tcorte" style={{ left: (m.x / Dv) * 100 + '%' }} title={'Corte: ' + fmtAgulha(m.dur) + (m.txt ? ' · "' + m.txt + '"' : ' · pausa')} />
              ))}
            {!validado && segs.map((s, k) => (
              <div key={k} className={'tseg ' + (s.ins ? 'ins' : 'ap')} style={{ left: (s.a / Dv) * 100 + '%', width: (Math.max(0, s.b - s.a) / Dv) * 100 + '%', zIndex: s.ins ? 1 : undefined }} />
            ))}
            {!validado && marcas.map((m, k) => (
              <span
                key={'m' + k}
                className={'tmk' + (m.dur >= 3 ? ' grande' : '')}
                style={{ left: (m.x / Dv) * 100 + '%' }}
                title={'Removido: ' + fmtAgulha(m.dur) + (m.txt ? ' · "' + m.txt + '"' : ' · pausa')}
              />
            ))}
            {modo === 'ed' && edDur > 0 && <FaixaVideo items={items} fontes={fontes} fps={fps} ranges={ranges} edDur={edDur} />}
            {comInserts && edDur > 0 && <FaixaInserts items={items} fontes={fontes} fps={fps} ranges={ranges} edDur={edDur} vis={visiveis} />}
            {comMotion && edDur > 0 && <FaixaMotions items={items} ranges={ranges} edDur={edDur} figura={altoFaixa >= FAIXA_BAIXA} />}
            {/* embaixo da fala, a trilha e os efeitos */}
            {modo === 'ed' && edDur > 0 && <FaixaSons ranges={ranges} edDur={edDur} />}
            {modo === 'ed' && edDur > 0 && <VinhetasNaLinha ranges={ranges} edDur={edDur} />}
          </div>
          <div className="thover" ref={hovRef} hidden>
            <span className="thovtip" />
          </div>
          <div className="tneedle" ref={agRef}>
            <span className="thead" />
            <span className="ttip" ref={tipRef}>
              0,0s
            </span>
          </div>
        </div>
      </div>
      <div className="legend">
        <p className="tldica">
          {modo === 'au'
            ? 'Clique para mover a agulha. Arraste sobre a onda para tratar só um trecho'
            : 'Arraste a agulha ou clique em algum ponto para mover na Linha do Tempo'}
        </p>
        <div className="legitens">
          <span style={{ ['--c' as string]: 'var(--accent)' }}>Apresentador</span>
          {comInserts && <span style={{ ['--c' as string]: 'var(--ok)' }}>{comMotion ? 'Inserts e motions' : 'Com insert'}</span>}
          <span style={{ ['--c' as string]: 'var(--cortado-marca)' }}>Ponto onde algo foi removido (passe o mouse)</span>
        </div>
      </div>
      {/* o medidor de pico no canto direito da linha do tempo */}
      <MedidorAudio />
    </>
  )
  return (
    <div className="card">
      <div
        className={'prev' + (pronto && (clicaToca || modo === 'ed') ? ' clicavel' : '')}
        ref={prevRef}
        onClick={pronto && clicaToca ? () => previaAtual.p?.alternar() : undefined}
      >
        {!pronto && <span className="play" aria-hidden="true" />}
        {legOn && <div className="prevleg" aria-live="off" ref={legRef} title="Arraste para mudar o lugar da legenda (Alt solta do centro)" onPointerDown={moverLegenda} onClick={(e) => e.stopPropagation()} />}
        {legOn && verEspaco && (
          <i
            className="legespaco"
            aria-hidden="true"
            style={{ left: leg.x + '%', top: at.current.legY + '%', width: largLegenda(leg, vertical) + '%', height: (parseFloat(legRef.current?.style.fontSize || '16') * 1.3 * (leg.estilo === 'letra' ? 2 : leg.linhas)) + 14 }}
          />
        )}
        {legOn && <i className="legguia gx" ref={guiaXRef} hidden />}
        {legOn && <i className="legguia gy" ref={guiaYRef} hidden />}
        {pronto && <LinhasGrade d={grade} />}
        <AvisoImagem fundo={fontes[0]?.thumb} />
      </div>
      <BarraPrevia
        rotulo="Ferramentas da prévia"
        midia={comInserts && !soMotion ? <BotoesMidia /> : undefined}
        legendas={{
          on: legOn,
          mudar: () => {
            at.current.legTxt = ''
            mudarLegendas({ on: !legOn })
          },
        }}
        semVideo={!temVideo}
        dicaEnq="Ajustar enquadramento"
        aoEnquadrar={() => {
          previaAtual.p?.pause()
          aoEnquadrar()
        }}
        tela={
          usaTelaCheia
            ? { nome: 'Tela cheia', dica: 'Tela cheia, com a linha do tempo ao passar o mouse embaixo (Esc para sair)', aoClicar: alternarTelaCheia }
            : { nome: expandido ? 'Reduzir' : 'Expandir', dica: expandido ? 'Voltar ao layout normal' : 'Expandir o preview', aberta: expandido, aoClicar: aoExpandir }
        }
      />
      {faixa ? createPortal(controles, faixa) : controles}
      {comInserts && <TextoNaPrevia caixa={prevRef} />}
      {comInserts && <JanelaCor />}
      {comInserts && <JanelaEnqInsert />}
      {comInserts && <JanelaEditarMidia />}
      {comInserts && <MenuMidia />}
      {modo === 'ed' && <MenuTrilha />}
      {modo === 'ed' && <MenuVideo />}
      {modo === 'ed' && <MenuVinheta />}
      <MenuMotion />
      {!pronto && (
        <div className="prevcap" style={{ display: 'block' }}>
          {copiando
            ? 'Preparando a cópia leve da prévia (o formato da câmera não toca no navegador). Ela aparece aqui sozinha quando terminar.'
            : 'O navegador não conseguiu tocar este vídeo.'}
        </div>
      )}
    </div>
  )
}

/**
 * Faixa dos inserts na linha do tempo (só nos Inserts): arrastar o bloco move o insert; o selecionado ganha alças nas
 * pontas (esquerda = começo, direita = fim). Um insert não passa por cima do vizinho. Grava v.ini/v.fim (tempo T).
 */
/** Camadas de mídia: + abre mais uma, por cima das outras (na linha do tempo e no roteiro); − tira a de cima. */
function ControleCamadas() {
  const n = useNumCamadas()
  const items = useEditor((s) => s.items)
  return (
    <div className="camctl" role="group" aria-label="Camadas de mídia">
      <span>Camadas</span>
      <button
        type="button"
        disabled={n < 2}
        aria-label={'Tirar a camada ' + n}
        title={n < 2 ? 'Só há uma camada' : 'Tirar a camada ' + n + ' (a de cima)'}
        onClick={() => {
          if (camadaMaisAlta(items) >= n - 1 && !confirm('Tirar a camada ' + n + '? As mídias dela saem do vídeo (continuam em Minhas mídias).')) return
          removerCamada(n - 1)
        }}
      >
        <Traco d="M6 12h12" />
      </button>
      <b title="Camadas abertas">{n}</b>
      <button
        type="button"
        aria-label="Mais uma camada de mídias"
        disabled={n >= CAMADAS_MAX}
        onClick={adicionarCamada}
        title={n >= CAMADAS_MAX ? 'Limite de camadas atingido' : 'Mais uma camada de mídias, por cima das outras'}
      >
        <Traco d="M6 12h12M12 6v12" />
      </button>
    </div>
  )
}

/** vis: quantas camadas cabem à vista sem rolar. */
function FaixaInserts({ items, fontes, fps, ranges, edDur, vis }: { items: ItemRoteiro[]; fontes: Fonte[]; fps: number; ranges: Intervalo[]; edDur: number; vis: number }) {
  // cada camada é uma faixa, com a de cima (na frente) no alto, como no Premiere
  const n = useNumCamadas()
  // mídia arrastada acima da camada de cima, ou de Minhas mídias por cima de outra mídia: aparece a sugestão de uma camada
  // nova (some se voltar)
  const sugerida = pedeCamadaNova(n, useFantPool((s) => s.f), useMovCamada((s) => s.alvo))
  const nv = sugerida ? n + 1 : n
  // (a sugerida divide o espaço das outras: nenhuma faixa em volta sai do lugar)
  const vaos = Math.min(nv, vis) - 1
  const snap = useSnap()
  const faixasC = useMemo(
    () => Array.from({ length: n }, (_, c) => insFaixas(items, fontes, ranges, edDur, fps, c)),
    [items, fontes, ranges, edDur, fps, n],
  )
  // os pedaços só da abertura e do encerramento: nenhuma mídia entra ali
  const presas = useMemo(() => tomados(ranges), [ranges])
  // quanto da faixa está livre no começo e no fim (os convites da abertura e do encerramento)
  const [largLn, setLargLn] = useState(0)
  useArquivosNoAr()
  const pontas = useMemo((): [number, number] => {
    const fs = faixasC.flat()
    return [Math.min(edDur, ...fs.map((f) => f.a)) / edDur, 1 - Math.max(0, ...fs.map((f) => f.b)) / edDur]
  }, [faixasC, edDur])
  // com uma abertura no começo, o nome da faixa vazia vem depois dela
  const abre = ranges.find((r) => r.vazio === 'abre')
  const fimAbre = abre && (abre.acc / edDur) * largLn < 70 ? (abre.acc + abre.e - abre.s) / edDur : 0
  // a seleção é a mesma da prévia (moldura, botões embaixo dela e tecla Delete)
  const sel = useSelMidia((s) => s.sel)
  const setSel = selecionarMidia
  const [arr, setArr] = useState<{ i: number; camada: number; s: number; e: number } | null>(null)
  // várias selecionadas (caixa de seleção ou Ctrl + clique); arrastando o grupo: quanto ele andou
  const varias = useSelVarias((s) => s.sel)
  const [arrG, setArrG] = useState<number | null>(null)
  // a caixa de seleção sendo desenhada (em px dentro da faixa, com a rolagem)
  const [caixa, setCaixa] = useState<{ x: number; y: number; w: number; h: number } | null>(null)
  // ímã pegou: o ponto onde grudou (linha na faixa toda e a borda da outra mídia acesa)
  // (vale também quando o arraste é na coluna do roteiro)
  const snapT = snap ? snap.t : null
  const JUNTA = 0.02
  // mídia do pool passando por cima da faixa: onde ela entraria
  // (em cima de outra mídia ela vai para a camada de cima: rot diz para qual)
  // (o mesmo fantasma aparece na coluna do roteiro; o ímã gruda o começo ou o fim dela na borda de outra mídia)
  const fantP = useFantPool((s) => s.f)
  const planejando = useGeracaoIA((s) => s.planejando)
  const planPct = useGeracaoIA((s) => s.planPct)
  const gerandoBarra = useGeracaoIA((s) => (s.gerando?.length ? s.barra : null))
  const insPct = useInsIA((s) => (s.enviando ? s.pct : null))
  const legBarra = useBarraLeg()
  const fant = fantP ? { ...fantP, ...fantVista(fantP) } : null
  // arrastando uma seleção de Minhas mídias: o fantasma é o da primeira e diz quantas entram
  const nLev = useSelPool((s) => s.levando.length)
  // mídia arrastada para outra camada (daqui ou do roteiro): o fantasma dela na camada de destino
  const mov = useMovCamada((s) => s.alvo)
  const lnRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const ro = new ResizeObserver(([x]) => setLargLn(Math.round(x.contentRect.width)))
    ro.observe(lnRef.current!)
    return () => ro.disconnect()
  }, [])
  // rolagem das camadas: anda junto com as barras do roteiro (scrollTop 0 = as camadas de cima à vista)
  // (o roteiro mostra até 3 colunas; a primeira camada à vista é a mesma nas duas vistas, até onde cada uma deixa)
  const rola = n > vis
  useLayoutEffect(() => {
    const ln = lnRef.current
    if (!ln || !rola) return
    const poe = () => {
      const max = ln.scrollHeight - ln.clientHeight
      const ini = Math.max(0, Math.min(n - vis, useCamadas.getState().ini))
      const alvo = max - (ini / (n - vis)) * max
      if (Math.abs(ln.scrollTop - alvo) > 1) {
        ln.scrollTop = alvo
        ln.dataset.prog = String(ln.scrollTop) // o scroll que isso dispara não volta para o estado
      }
    }
    poe()
    return useCamadas.subscribe(poe)
  }, [rola, n, vis])
  const ir = (x: number) => previaAtual.p?.irPara(ed2srcIni(ranges, Math.max(0, Math.min(edDur - 0.01, x))), true)
  const xDe = (clientX: number) => {
    const r = lnRef.current!.getBoundingClientRect()
    return Math.max(0, Math.min(edDur, ((clientX - r.left) / r.width) * edDur))
  }
  /** A camada sob o ponteiro, lida da tela (a sugerida conta); entre duas, a mais perto. */
  const camadaPerto = (clientY: number) => {
    let [perto, dist] = [0, Infinity]
    for (const el of lnRef.current!.querySelectorAll<HTMLElement>('.insfx')) {
      const r = el.getBoundingClientRect()
      const d = Math.max(r.top - clientY, clientY - r.bottom, 0)
      if (d < dist) [perto, dist] = [Number(el.dataset.camada), d]
    }
    return perto
  }
  /** A que recebe o que vem de Minhas mídias: uma das que já existem. */
  const camadaDe = (clientY: number) => Math.min(n - 1, camadaPerto(clientY))
  /** Arrastando uma mídia: acima da camada de cima, uma camada nova (sugerida); abaixo da faixa, a camada 1. */
  const camadaMovendo = (clientY: number) => {
    const r = lnRef.current!.getBoundingClientRect()
    if (clientY < r.top) return n < CAMADAS_MAX ? n : n - 1
    return clientY >= r.bottom ? 0 : camadaPerto(clientY)
  }
  const ultIr = useRef(0)
  const doPool = (e: React.DragEvent) => [...e.dataTransfer.types].includes(ARRASTE_POOL)
  /** Arrastando uma das várias selecionadas: todas andam juntas (sem passar por cima das outras mídias). */
  const moverGrupo = (e: React.PointerEvent, grupo: RefMidia[], uid: number, camada: number) => {
    const r = lnRef.current!.getBoundingClientRect()
    const edT = (x: number) => ((x - r.left) / r.width) * edDur
    const t0 = edT(e.clientX)
    const x0 = e.clientX
    const membros = grupo.flatMap((g) => {
      const f = (faixasC[g.camada] || []).find((x) => items[x.i].uid === g.uid)
      return f ? [{ ...g, a: f.a, b: f.b }] : []
    })
    // quanto o grupo pode andar: o espaço livre de cada uma (as outras do grupo não contam, andam junto)
    let dmin = 0
    let dmax = 0
    if (membros.length) {
      dmin = -Infinity
      dmax = Infinity
      for (const m of membros) {
        const outras = (faixasC[m.camada] || []).filter((x) => !naSelVarias(grupo, { uid: items[x.i].uid!, camada: m.camada }))
        const [lo, hi] = limitesInsert([...outras, ...presas], -1, m.a, m.b, edDur)
        dmin = Math.max(dmin, lo - m.a)
        dmax = Math.min(dmax, hi - m.b)
      }
      dmin = Math.min(0, dmin)
      dmax = Math.max(0, dmax)
    }
    let d = 0
    let mexeu = false
    let quadro = 0
    const grava = () => {
      quadro = 0
      for (const m of membros) definirTrecho(m.uid, ed2srcIni(ranges, m.a + d), ed2src(ranges, m.b + d), m.camada)
    }
    const mv = (ev: PointerEvent) => {
      if (!mexeu && Math.abs(ev.clientX - x0) < 3) return
      mexeu = true
      d = Math.max(dmin, Math.min(dmax, edT(ev.clientX) - t0))
      setArrG(d)
      if (!quadro) quadro = requestAnimationFrame(grava)
    }
    const up = () => {
      removeEventListener('pointermove', mv)
      removeEventListener('pointerup', up)
      removeEventListener('pointercancel', up)
      if (quadro) cancelAnimationFrame(quadro)
      setArrG(null)
      if (mexeu) return grava()
      // clique sem arrastar numa delas: fica só ela escolhida
      definirSelVarias([])
      controlarMidia(uid, camada)
      ir(t0)
    }
    addEventListener('pointermove', mv)
    addEventListener('pointerup', up)
    addEventListener('pointercancel', up)
  }
  /** Caixa de seleção: arrastando no fundo da faixa, seleciona as mídias que ela toca (Ctrl/Shift somam). Clique sem arrastar: solta a escolha e move a agulha. */
  const caixaNaFaixa = (e: React.PointerEvent) => {
    e.stopPropagation()
    e.preventDefault()
    const ln = lnRef.current!
    const x0 = e.clientX
    const y0 = e.clientY
    const sozinha = useSelMidia.getState().sel
    const base = e.ctrlKey || e.metaKey || e.shiftKey ? (useSelVarias.getState().sel.length ? useSelVarias.getState().sel : sozinha ? [sozinha] : []) : []
    let ativo = false
    const mv = (ev: PointerEvent) => {
      if (!ativo && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return
      ativo = true
      const R = ln.getBoundingClientRect()
      const x1 = Math.min(x0, ev.clientX)
      const x2 = Math.max(x0, ev.clientX)
      const y1 = Math.min(y0, ev.clientY)
      const y2 = Math.max(y0, ev.clientY)
      setCaixa({ x: x1 - R.left, y: y1 - R.top + ln.scrollTop, w: x2 - x1, h: y2 - y1 })
      const dentro = [...ln.querySelectorAll<HTMLElement>('.ib[data-uid]')]
        .filter((b) => {
          const q = b.getBoundingClientRect()
          return q.right > x1 && q.left < x2 && q.bottom > y1 && q.top < y2
        })
        .map((b) => ({ uid: Number(b.dataset.uid), camada: Number(b.dataset.camada) }))
      const sel = [...base, ...dentro.filter((x) => !naSelVarias(base, x))]
      definirSelVarias(sel)
      selecionarMidia(sel.length ? sel[sel.length - 1] : null)
    }
    const up = (ev: PointerEvent) => {
      removeEventListener('pointermove', mv)
      removeEventListener('pointerup', up)
      removeEventListener('pointercancel', up)
      setCaixa(null)
      if (ativo) return
      soltarEscolha()
      ir(xDe(ev.clientX))
    }
    addEventListener('pointermove', mv)
    addEventListener('pointerup', up)
    addEventListener('pointercancel', up)
  }
  const comecar = (e: React.PointerEvent, f: FaixaInsert, lado: 'm' | 'e' | 'd', camada: number) => {
    e.stopPropagation()
    e.preventDefault()
    if (lado === 'm') {
      const u = items[f.i].uid!
      // Ctrl + clique: põe ou tira da seleção de várias
      if (e.ctrlKey || e.metaKey) return alternarSelVarias({ uid: u, camada })
      const grupo = useSelVarias.getState().sel
      if (grupo.length > 1 && naSelVarias(grupo, { uid: u, camada })) return moverGrupo(e, grupo, u, camada)
    }
    const r = lnRef.current!.getBoundingClientRect()
    const edT = (x: number) => Math.max(0, Math.min(edDur, ((x - r.left) / r.width) * edDur))
    const t0 = edT(e.clientX)
    const x0 = e.clientX
    const y0 = e.clientY
    const [lo, hi] = limitesInsert([...faixasC[camada], ...presas], f.i, f.a, f.b, edDur)
    // ímã: as bordas das outras mídias (todas as camadas) e o começo de cada fala, a 8 px
    const pontos = [...pontosSnap(faixasC, camada, f.i), ...iniciosFalas()]
    const tol = (8 / Math.max(1, r.width)) * edDur
    const uid = items[f.i].uid!
    let mexeu = false
    let s = f.a
    let en = f.b
    // movendo para outra camada: o fantasma lá; a mídia fica no lugar até soltar
    let alvo: MovCamada | null = null
    // o trecho é gravado enquanto arrasta (no máximo uma vez por quadro): a prévia mostra o insert no lugar novo
    let quadro = 0
    const grava = () => {
      quadro = 0
      definirTrecho(uid, ed2srcIni(ranges, s), ed2src(ranges, en), camada)
      ir(lado === 'd' ? en - 0.05 : s + 0.02)
    }
    const mv = (ev: PointerEvent) => {
      if (!mexeu && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 3) return
      mexeu = true
      const cam = lado === 'm' ? camadaMovendo(ev.clientY) : camada
      if (cam !== camada) {
        if (!alvo) {
          // saiu da camada: a mídia volta ao trecho original enquanto o fantasma anda na outra
          if (quadro) cancelAnimationFrame(quadro)
          quadro = 0
          s = f.a
          en = f.b
          setArr(null)
          marcarSnap(uid, camada, undefined)
          definirTrecho(uid, ed2srcIni(ranges, f.a), ed2src(ranges, f.b), camada)
        }
        const len = f.b - f.a
        const a0 = Math.max(0, Math.min(edDur - len, f.a + edT(ev.clientX) - t0))
        const r = comSnap('m', { s: a0, e: a0 + len }, pontos, tol, 0, edDur)
        const nova = cam >= n
        alvo = { uid, de: camada, camada: cam, a: r.s, b: r.e, ok: camadaLivre(nova ? presas : [...faixasC[cam], ...presas], r.s, r.e), nova }
        marcarMovCamada(alvo)
        return
      }
      if (alvo) {
        alvo = null
        marcarMovCamada(null)
      }
      const rs = comSnap(lado, arrastarInsert(lado, f.a, f.b, t0, edT(ev.clientX), lo, hi), pontos, tol, lo, hi)
      s = rs.s
      en = rs.e
      marcarSnap(uid, camada, rs.lado, rs.lado === 's' ? rs.s : rs.e)
      setArr({ i: f.i, camada, s, e: en })
      if (!quadro) quadro = requestAnimationFrame(grava)
    }
    const up = () => {
      removeEventListener('pointermove', mv)
      removeEventListener('pointerup', up)
      removeEventListener('pointercancel', up)
      if (quadro) cancelAnimationFrame(quadro)
      marcarSnap(uid, camada, undefined)
      setArr(null)
      if (alvo) {
        // soltou em outra camada: muda se couber (sem sobrepor outra mídia); senão fica onde estava
        const m = alvo
        alvo = null
        marcarMovCamada(null)
        if (m.ok && m.nova) adicionarCamada()
        if (!(m.ok && moverParaCamada(uid, camada, m.camada, m.a, m.b))) setSel({ uid, camada })
        return
      }
      if (mexeu) {
        setSel({ uid, camada })
        return definirTrecho(uid, ed2srcIni(ranges, s), ed2src(ranges, en), camada)
      }
      // clique sem arrastar: abrem os controles da mídia, e a agulha vai para o ponto clicado
      controlarMidia(uid, camada)
      ir(t0)
    }
    addEventListener('pointermove', mv)
    addEventListener('pointerup', up)
    addEventListener('pointercancel', up)
  }
  return (
    <div
      className={'inslane' + (fant ? ' alvo' : '') + (nv > vis ? ' rola' : '')}
      style={{ '--abre': fimAbre * 100 + '%', '--fx': 'calc((var(--famid) - var(--vao)*' + vaos + ')/' + (vaos + 1) + ')' } as React.CSSProperties}
      ref={lnRef}
      onScroll={(e) => {
        if (!rola) return
        const el = e.currentTarget
        if (el.dataset.prog != null && Math.abs(+el.dataset.prog - el.scrollTop) <= 1) return
        delete el.dataset.prog
        const max = el.scrollHeight - el.clientHeight
        if (max > 0) rolarCamadas(((max - el.scrollTop) / max) * (n - vis), n)
      }}
      onPointerDown={(e) => {
        // clique na barra de rolagem das camadas: não move a agulha
        const el = e.currentTarget
        if (e.clientX > el.getBoundingClientRect().left + el.clientWidth) return e.stopPropagation()
        // no fundo da faixa (fora das mídias): caixa de seleção
        if (e.button === 0 && !document.body.classList.contains('enq-aberto') && !(e.target as HTMLElement).closest('.ib, .iplano, button, .trlos')) caixaNaFaixa(e)
      }}
      aria-label="Inserts na linha do tempo"
      onDragOver={(e) => {
        if (!doPool(e)) return
        const m = usePool.getState().arrastando
        e.preventDefault()
        e.dataTransfer.dropEffect = 'copy'
        const camada = camadaDe(e.clientY)
        // ímã a uns 12 px
        const tol = (12 / Math.max(1, lnRef.current!.getBoundingClientRect().width)) * edDur
        if (m) passarPool(xDe(e.clientX), m, camada, tol)
        const p = useFantPool.getState().f
        // a prévia acompanha o ponto onde a mídia vai entrar
        const agora = performance.now()
        if (p && agora - ultIr.current > 80) {
          ultIr.current = agora
          ir(p.a + 0.02)
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) limparPool()
      }}
      onDrop={(e) => {
        if (!doPool(e)) return
        e.preventDefault()
        const ids = idsArrastados(e.dataTransfer)
        const m = usePool.getState().arrastando
        const camada = camadaDe(e.clientY)
        const tol = (12 / Math.max(1, lnRef.current!.getBoundingClientRect().width)) * edDur
        const x = m ? (passarPool(xDe(e.clientX), m, camada, tol) ?? xDe(e.clientX)) : xDe(e.clientX)
        limparPool()
        usePool.setState({ arrastando: null })
        soltarDoPool(x, ids, camada)
      }}
    >
      {snapT != null && <i className="isnapline" style={{ left: (snapT / edDur) * 100 + '%' }} />}
      {!arr && arrG == null && !mov && !planejando && !gerandoBarra && insPct == null && !legBarra && <ConvitesVinheta livre={[pontas[0] * largLn, pontas[1] * largLn]} />}
      {caixa && <div className="iscaixa" style={{ left: caixa.x, top: caixa.y, width: caixa.w, height: caixa.h }} />}
      {Array.from({ length: nv }, (_, k) => {
        const camada = nv - 1 - k
        return (
          <div key={camada} className={'insfx' + (camada >= n ? ' sugerida' : '')} data-camada={camada} style={{ top: 'calc((var(--fx) + var(--vao))*' + k + ')' }}>
            {nv > 1 && <span className="insrot">{'Camada ' + (camada + 1) + (camada >= n ? ' · nova' : '')}</span>}
            {fant && fant.camada === camada && (
              <div className="ifant" style={{ left: (fant.a / edDur) * 100 + '%', width: ((fant.b - fant.a) / edDur) * 100 + '%' }}>
                <span>{(fant.rot || 'solte aqui') + (nLev > 1 ? ' (' + nLev + ' mídias, uma depois da outra)' : '') + ' · ' + fmtT(fant.a)}</span>
              </div>
            )}
            {mov && mov.camada === camada && (
              <div className={'ifant mov' + (mov.ok ? '' : ' nao')} style={{ left: (mov.a / edDur) * 100 + '%', width: ((mov.b - mov.a) / edDur) * 100 + '%' }}>
                <span>{mov.nova ? 'solte para criar a Camada ' + (camada + 1) : mov.ok ? 'mover para a Camada ' + (camada + 1) : 'não cabe: já tem mídia aqui'}</span>
              </div>
            )}
            {/* o plano da IA (Gerar com IA): onde cada mídia planejada vai entrar; enquanto a IA planeja, a faixa roxa */}
            {/* gerando: a faixa roxa enche por trás das mídias que estão sendo geradas (cada uma enche a sua por cima) */}
            {camada === 0 && gerandoBarra && <FaixaCarregando txt={gerandoBarra.txt} pct={gerandoBarra.pct * 100} tipo="api" mudo />}
            {camada === 0 && <PlanoNaFaixa edDur={edDur} />}
            {camada === 0 && <GerandoNaFaixa edDur={edDur} />}
            {camada === 0 && insPct != null && <FaixaCarregando txt={TXT_INS_IA} pct={insPct * 100} tipo="api" />}
            {camada === 0 && legBarra && insPct == null && !planejando && !gerandoBarra && <FaixaCarregando txt={legBarra.txt} pct={legBarra.pct * 100} tipo="api" />}
            {camada === 0 && planejando && <FaixaCarregando txt="A Zivo IA está lendo as falas e planejando as mídias…" pct={planPct * 100} tipo="api" />}
            {/* losangos de transição nas bordas (o da junção de duas mídias coladas é um só) */}
            {!arr && camada < n && bordasTransicao(faixasC[camada] || [], items, camada).map((bd) => (
              <Losango key={bd.uid + bd.lado} b={bd} camada={camada} style={{ left: (bd.t / edDur) * 100 + '%' }} />
            ))}
            {(faixasC[camada] || []).map((f) => {
              const it = items[f.i] as Fala
              const v = insDe(it, camada) as Insert
              const on = !!sel && it.uid === sel.uid && sel.camada === camada
              const meu = !!arr && arr.i === f.i && arr.camada === camada
              const doGrupo = varias.length > 1 && naSelVarias(varias, { uid: it.uid!, camada })
              const dg = doGrupo && arrG != null ? arrG : 0
              const a = meu ? arr!.s : f.a + dg
              const b = meu ? arr!.e : f.b + dg
              const rot = insRotulo(v)
              const perto = (t: number) => Math.abs(t - (snapT ?? -1)) < JUNTA
              // a outra mídia em que a arrastada grudou (qualquer camada): a borda dela acende também
              const alvoSnap = snapT != null && !meu && !(snap && snap.uid === it.uid && snap.camada === camada) ? (perto(a) ? ' snapalvo-s' : perto(b) ? ' snapalvo-e' : '') : ''
              return (
                <div
                  key={it.uid}
                  className={'ib ' + v.kind + (v.kind === 'up' && v.thumb ? ' comth' : '') + (temSom(v) && v.aud ? ' audon' : '') + (snap && snap.uid === it.uid && snap.camada === camada ? ' snap-' + snap.lado : '') + (on && !doGrupo ? ' on alcas' : '') + (doGrupo ? ' msel' : '') + (meu || (doGrupo && arrG != null) ? ' arrastando' : '') + (mov && mov.uid === it.uid && mov.de === camada ? ' saindo' : '') + alvoSnap}
                  style={{ left: (a / edDur) * 100 + '%', width: ((b - a) / edDur) * 100 + '%', ...(v.kind === 'up' && v.thumb ? { ['--th' as string]: 'url("' + v.thumb + '")' } : {}) }}
                  title={rot + ' · ' + fmtT(a) + ' → ' + fmtT(b) + (on ? ' · arraste para mover; puxe as alças para mudar começo e fim' : ' · arraste para mover; clique para ver as alças')}
                  data-uid={it.uid}
                  data-camada={camada}
                  onPointerDown={(e) => (e.button === 2 ? e.stopPropagation() : comecar(e, f, 'm', camada))}
                  onPointerEnter={() => hovMidia(camada, it.uid!)}
                  onPointerLeave={() => hovMidia(camada, null)}
                  onContextMenu={(e) => {
                    // numa das várias selecionadas, a seleção continua (o Remover do menu vale para todas)
                    if (!doGrupo) setSel({ uid: it.uid!, camada })
                    abrirMenuMidia(e, it.uid!, camada)
                  }}
                >
                  {(['e', 'd'] as const).map((l) =>
                    v.tr?.[l] ? <i key={'fx' + l} className={'trfx ' + l} style={{ width: fracTransicao(b - a, v.tr[l]!) * 100 + '%' }} /> : null,
                  )}
                  {/* opções da mídia (enquadramento, remover, opacidade, transições) num botão só */}
                  <BotaoMais uid={it.uid!} camada={camada} className="ibmais" />
                  <BotaoAudio uid={it.uid!} camada={camada} v={v} className="ibaud" />
                  {/* alças de começo e fim: sempre na mídia selecionada; nas outras, aparecem com o mouse na borda */}
                  {(on || !arr) &&
                    (['e', 'd'] as const).map((lado) => (
                      <i
                        key={lado}
                        className={'mh ' + lado}
                        title={lado === 'd' ? 'Arraste para mudar o fim' : 'Arraste para mudar o começo'}
                        onPointerDown={(e) => comecar(e, f, lado, camada)}
                      />
                    ))}
                </div>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}

/** Remove a mídia selecionada na prévia (botão da lixeira embaixo dela e tecla Delete). */
function removerSelecionada() {
  const sel = useSelMidia.getState().sel
  if (!sel) return
  const it = useEditor.getState().items.find((x) => x.uid === sel.uid)
  const v = it && it.type === 'row' ? (insDe(it, sel.camada) as Insert | undefined) : undefined
  selecionarMidia(null)
  if (!v || v.kind === 'ap') return
  removerInsert(sel.uid, sel.camada)
  const p = previaAtual.p
  if (p && p.paused) p.irPara(p.currentTime, true)
}

/** Botões da mídia selecionada na prévia (enquadramento e remover): cinza sem seleção; com a cor da moldura quando valem. */
function BotoesMidia() {
  const sel = useSelMidia((s) => s.sel)
  const v = useEditor((s) => {
    if (!sel) return undefined
    const it = s.items.find((x) => x.uid === sel.uid)
    return it && it.type === 'row' ? (insDe(it, sel.camada) as Insert | undefined) : undefined
  })
  const ok = !!sel && v?.kind === 'up'
  const dica = ok ? 'Enquadramento da mídia selecionada' : sel && v ? 'Esta mídia não tem enquadramento' : 'Selecione uma mídia na prévia'
  const podeRemover = !!sel && !!v && v.kind !== 'ap'
  // restaurar: volta tamanho, posição e recorte ao padrão (preenche o quadro, centralizada)
  const podeRestaurar = ok && !!v?.enq
  const dicaRest = podeRestaurar ? 'Restaurar o formato padrão da mídia' : ok ? 'A mídia já está no formato padrão' : 'Selecione uma mídia na prévia'
  const dicaRem = podeRemover ? 'Remover a mídia selecionada' : 'Selecione uma mídia na prévia'
  return (
    <>
      <BotaoBarra
        d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M7.5 15.6l2.9-3.5 2.2 2.4 1.6-1.7 2.3 2.8"
        dica={dica}
        classe={'pbmidia' + (ok ? ' on' : '')}
        parado={!ok}
        aoClicar={() => sel && abrirEnqInsert(sel.uid, sel.camada)}
      />
      <BotaoBarra
        d="M5.5 12a6.5 6.5 0 1 0 2.1-4.8M4.6 4v4.6h4.6"
        dica={dicaRest}
        classe={'pbmidia' + (podeRestaurar ? ' on' : '')}
        parado={!podeRestaurar}
        aoClicar={() => {
          if (!sel) return
          definirEnqInsert(sel.uid, null, sel.camada)
          const p = previaAtual.p
          if (p && p.paused) p.irPara(p.currentTime, true)
        }}
      />
      <BotaoBarra
        d="M4.5 7h15M9.5 7V5.3c0-.7.6-1.3 1.3-1.3h2.4c.7 0 1.3.6 1.3 1.3V7M6.6 7l.8 11.2c.1 1 .9 1.8 1.9 1.8h5.4c1 0 1.8-.8 1.9-1.8L17.4 7M10.2 11v5M13.8 11v5"
        dica={dicaRem}
        classe={'pbmidia pbrem' + (podeRemover ? ' on' : '')}
        parado={!podeRemover}
        aoClicar={removerSelecionada}
      />
    </>
  )
}

/** Um pedaço do vídeo editado [a, b) → os pedaços do tempo T que ele mostra (os trechos mantidos estão em ordem). */
function edParaT(ranges: Intervalo[], a: number, b: number): [number, number][] {
  const out: [number, number][] = []
  for (const r of ranges) {
    const x = Math.max(a, r.acc)
    const y = Math.min(b, r.acc + (r.e - r.s))
    if (y - x > 0.01) out.push([r.s + (x - r.acc), r.s + (y - r.acc)])
  }
  return out
}

/** Tratamento da Voz: o carregamento por cima da onda (ler e analisar o som e o 1 clique, em azul; a IA separando a voz,
 * ou regravando uma palavra, em roxo). Refazendo só a conta do volume, fica a luz na borda. */
function CarregandoOnda() {
  useMoverCarga()
  const p = useCargaVoz((s) => s.p)
  const txt = useCargaVoz((s) => s.txt)
  const calculando = useVoz((s) => s.calculando)
  const ia = useIaNoSom()
  const comIA = useEditor((s) => s.audio.ia)
  if (ia && p == null) return <FaixaCarregando txt={ia.txt} pct={ia.pct * 100} tipo="api" />
  if (p != null) return <FaixaCarregando txt={txt} pct={p} tipo="local" />
  return calculando ? <FaixaCarregando tipo={comIA ? 'api' : 'local'} /> : null
}

/** Tratamento da Voz: os trechos com tratamento próprio aplicado, por cima da onda (clicar abre o tratamento do
 * trecho). Com a janela do trecho aberta, o trecho dela fica em destaque e o resto da Linha do Tempo, escurecido. */
function FaixaTrechosAudio({ ranges, edDur }: { ranges: Intervalo[]; edDur: number }) {
  const atuais = useEditor((s) => s.audio.trechos)
  const { t: foco, id: aberto, antes } = useJanelaTrecho()
  // com a janela aberta, o trecho dela é rascunho: as faixas são as de antes, sem a dele
  const trechos = (foco ? antes : atuais || []).filter((t) => t.id !== aberto)
  const pos = (s: number, e: number) => [src2ed(ranges, edDur, s), src2ed(ranges, edDur, e)]
  let sombra = ''
  let rotulo: { l: number; txt: string } | null = null
  if (foco && edDur > 0) {
    const p = foco.map(([s, e]) => pos(s, e).map((x) => (x / edDur) * 100))
    const veu = 'var(--apaga)'
    sombra = 'linear-gradient(90deg,' + p.map(([a, b]) => `${veu} ${a}%,transparent ${a}%,transparent ${b}%,${veu} ${b}%`).join(',') + ')'
    const ini = pos(foco[0][0], foco[0][1])[0]
    const fim = pos(foco[foco.length - 1][0], foco[foco.length - 1][1])[1]
    const f = (x: number) => Math.floor(x / 60) + ':' + (x % 60).toFixed(1).padStart(4, '0').replace('.', ',')
    rotulo = { l: (((ini + fim) / 2) / edDur) * 100, txt: f(ini) + ' → ' + f(fim) }
  }
  return (
    <>
      {foco && (
        <>
          <i className="tsombra" style={{ background: sombra }} />
          {foco.map(([s, e], k) => {
            const [a, b] = pos(s, e)
            return b - a > 0.01 ? <i key={k} className="tfoco" style={{ left: (a / edDur) * 100 + '%', width: ((b - a) / edDur) * 100 + '%' }} /> : null
          })}
          {rotulo && (
            <span className="tfocorot" style={{ left: rotulo.l + '%' }}>
              {rotulo.txt}
            </span>
          )}
        </>
      )}
      {trechos.flatMap((t) =>
        t.t.map(([s, e], k) => {
          const [a, b] = pos(s, e)
          if (b - a <= 0.01) return null
          const rot = [t.vol <= -60 ? 'sem som' : t.vol ? (t.vol > 0 ? '+' : '−') + Math.abs(t.vol) + ' dB' : '', t.ia ? 'IA' : ''].filter(Boolean).join(' · ')
          return (
            <button
              type="button"
              key={t.id + ':' + k}
              className={'ttrecho' + (t.vol <= -60 ? ' mudo' : t.ia ? ' ia' : '')}
              style={{ left: (a / edDur) * 100 + '%', width: ((b - a) / edDur) * 100 + '%' }}
              title="Trecho com tratamento aplicado (clique para mudar)"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation()
                previaAtual.p?.pause()
                abrirTrecho(t.t, t.id)
              }}
            >
              {k === 0 && <span>{rot || 'trecho'}</span>}
            </button>
          )
        }),
      )}
    </>
  )
}
