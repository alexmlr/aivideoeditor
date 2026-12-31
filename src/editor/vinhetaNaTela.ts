// Mexer na abertura e no encerramento direto na prévia. O clique num texto dele abre o campo para escrever ali mesmo (textoNaTela.ts); a logo se
// arrasta para onde a pessoa quiser e muda de tamanho pelos cantos. Em qualquer outro ponto, o primeiro clique abre os controles e, com ela já
// escolhida, abre a cor do que foi clicado (JanelaCor.tsx).
import { create } from 'zustand'
import type { Lugar } from '../core/escrito'
import { ladoDe, ZONA, type LadoVinheta, type LugarLogo } from '../core/vinheta'
import { ehVinheta } from '../core/trechos'
import { abrirIntro } from './abrirIntro'
import { abrirCor, asCores, corNoPonto, fecharCor, mapaDe, nomeDaVaga, temMapa, useCorDela, vagasDe, type Vaga } from './coresVinheta'
import { aparece, focoDe } from './mapaCores'
import { quadroAgora } from './motionEstado'
import { areaPrevia } from './motionPrevia'
import { previaAtual } from './previa'
import { tamanhoDe } from './tamanhoCaixa'
import { abrirTexto, Contorno, FOLGA_TEXTO, textosDaVinheta, textoSob, useTextoNaTela, vinhetaParada, type NaTela } from './textoNaTela'
import { temDesenho } from './vinhetaDesenho'
import { mostrarVinheta, mudarModelo, noVideo, porLogoNaArte, useSelVinheta } from './vinhetas'

/** De quem é a logo que está com a moldura. */
export const useLogoNaTela = create<{ lado: LadoVinheta | null }>(() => ({ lado: null }))
/** Fecha a moldura dela (falso = não estava aberta). */
export function soltarLogo(): boolean {
  if (!useLogoNaTela.getState().lado) return false
  useLogoNaTela.setState({ lado: null })
  return true
}

export const LOGO_MIN = 0.3
export const LOGO_MAX = 4
const NO_LUGAR: LugarLogo = { x: 0, y: 0, s: 1 }
const fora = (l: LugarLogo) => Math.abs(l.x) > 1e-4 || Math.abs(l.y) > 1e-4 || Math.abs(l.s - 1) > 1e-3
/** Muda o lugar ou o tamanho da logo (null = volta ao do modelo). */
export function porLugarLogo(lado: LadoVinheta, p: Partial<LugarLogo> | null) {
  const v = noVideo(lado)
  const l = { ...NO_LUGAR, ...(p && v?.modelo.lugar), ...p }
  const n = { x: Math.round(l.x * 1e4) / 1e4, y: Math.round(l.y * 1e4) / 1e4, s: Math.round(Math.min(LOGO_MAX, Math.max(LOGO_MIN, l.s)) * 1000) / 1000 }
  mudarModelo(lado, { lugar: fora(n) ? n : undefined })
}
/** Tira a logo da abertura. */
export function tirarLogo(lado: LadoVinheta) {
  const m = noVideo(lado)?.modelo
  soltarLogo()
  if (!m?.logo) return
  if (m.arte && m.logo.daArte) return porLogoNaArte(m.arte.id, null)
  mudarModelo(lado, { logo: undefined, lugar: undefined })
  mostrarVinheta(lado)
}

const meio = (l: Lugar): [number, number] => [(l.x0 + l.x1) / 2, (l.y0 + l.y1) / 2]
const dentro = (l: Lugar, x: number, y: number, folga: number) => x >= l.x0 - folga && x <= l.x1 + folga && y >= l.y0 - folga && y <= l.y1 + folga
const area = (l: Lugar) => (l.x1 - l.x0) * (l.y1 - l.y0)
/** A logo gruda no meio do quadro quando passa a menos disto dele (fração). */
const IMA = 0.012

export class VinhetaNaTela {
  private box: HTMLElement
  private contorno: Contorno
  private giz: HTMLDivElement | null = null
  /** A moldura da logo enquanto é arrastada: não espera o desenho ser refeito. */
  private indo: Lugar | null = null
  private guias: [boolean, boolean] = [false, false]
  private linhas: HTMLElement[] = []
  /** O nome da cor junto do mouse, e a espera até ele parar (a primeira conta de cada quadro é a que pesa). */
  private dica: HTMLElement | null = null
  private espera: ReturnType<typeof setTimeout> | undefined
  /** O escuro em volta do que uma cor pinta. */
  private foco: HTMLCanvasElement | null = null
  private focada: unknown[] = []

  constructor(box: HTMLElement) {
    this.box = box
    this.contorno = new Contorno(box)
    box.addEventListener('pointermove', this.mexe)
    box.addEventListener('pointerleave', this.saiu)
  }
  destruir() {
    this.box.removeEventListener('pointermove', this.mexe)
    this.box.removeEventListener('pointerleave', this.saiu)
    this.saiu()
    this.tirarMoldura()
    this.foco?.remove()
    soltarLogo()
    fecharCor()
  }
  private area() {
    return areaPrevia(tamanhoDe(this.box), quadroAgora())
  }
  /** O ponto do mouse em px do quadro. */
  private ponto(e: MouseEvent) {
    const r = this.box.getBoundingClientRect()
    const a = this.area()
    return { x: (e.clientX - r.left - a.ox) / a.k, y: (e.clientY - r.top - a.oy) / a.k }
  }
  /** Ela e o instante em que está (null = ela não está na tela, ou não tem desenho). */
  private naTela(lado: LadoVinheta) {
    const v = noVideo(lado)
    const T = previaAtual.p?.currentTime
    if (!v || T == null || !temDesenho(v) || !ehVinheta(T) || ladoDe(T) !== lado) return null
    return { v, x: Math.max(0, Math.min(v.dur, T - ZONA[lado])) }
  }
  /** Os textos e a logo como estão na tela agora. */
  private agora(lado: LadoVinheta): NaTela | null {
    const n = this.naTela(lado)
    return n && textosDaVinheta(n.v, n.x, quadroAgora())
  }
  /** A cor do que está neste ponto. */
  private corSob(lado: LadoVinheta, p: { x: number; y: number }): Vaga | null {
    const n = this.naTela(lado)
    return n && corNoPonto(n.v, n.x, quadroAgora(), p)
  }
  private tocando() {
    const p = previaAtual.p
    return !!p && (!p.paused || p.tocando)
  }
  private ladoSob = (e: MouseEvent) => (e.target as HTMLElement).closest?.<HTMLElement>('.vinov')?.dataset.lado as LadoVinheta | undefined
  /** O texto e a logo neste ponto: com um dentro do outro, vale o menor. */
  private sob(n: NaTela | null, p: { x: number; y: number }) {
    const texto = n && textoSob(n, p.x, p.y)
    const logo = n?.logo && dentro(n.logo, p.x, p.y, FOLGA_TEXTO) ? n.logo : null
    return texto && logo ? (area(logo) < area(texto) ? { logo } : { texto }) : { texto, logo }
  }

  private mexe = (e: PointerEvent) => {
    if (this.indo) return
    const lado = this.ladoSob(e)
    const n = lado && !this.tocando() && !useTextoNaTela.getState().aberto ? this.agora(lado) : null
    if (!n) return this.saiu()
    const { texto, logo } = this.sob(n, this.ponto(e))
    this.contorno.mostrar(texto ?? logo ?? null, this.area())
    this.box.classList.toggle('sobrelogo', !!logo)
    // (com ela escolhida, o clique no resto troca a cor)
    if (texto || logo || useSelVinheta.getState().lado !== lado || useCorDela.getState().aberta) return this.semDica()
    this.contarCor(e, lado!)
  }
  private saiu = () => {
    this.contorno.mostrar(null, { k: 1, ox: 0, oy: 0 })
    this.box.classList.remove('sobrelogo')
    this.semDica()
  }
  private semDica() {
    clearTimeout(this.espera)
    this.dica?.remove()
    this.dica = null
  }
  /** Diz, junto do mouse, qual cor o clique vai abrir. */
  private contarCor(e: PointerEvent, lado: LadoVinheta) {
    clearTimeout(this.espera)
    const mostra = () => {
      const n = this.naTela(lado)
      const vaga = n && !this.tocando() && this.corSob(lado, this.ponto(e))
      if (!vaga) return this.semDica()
      if (!this.dica?.isConnected) {
        this.dica = document.createElement('span')
        this.dica.className = 'cordica'
        this.dica.setAttribute('aria-hidden', 'true')
        this.dica.innerHTML = '<i></i><b></b>'
        this.box.append(this.dica)
      }
      const d = this.dica
      const nome = nomeDaVaga(vaga)
      if (d.lastElementChild!.textContent !== nome) d.lastElementChild!.textContent = nome
      d.style.setProperty('--c', asCores(n.v)[vaga])
      const r = this.box.getBoundingClientRect()
      const [x, y] = [e.clientX - r.left, e.clientY - r.top]
      const [w, h] = [d.offsetWidth, d.offsetHeight]
      d.style.transform = 'translate(' + Math.round(x + 16 + w > r.width - 4 ? x - w - 10 : x + 16) + 'px,' + Math.round(y + 18 + h > r.height - 4 ? y - h - 10 : y + 18) + 'px)'
    }
    const n = this.naTela(lado)
    if (n && temMapa(n.v, n.x, quadroAgora())) return mostra()
    this.dica?.remove()
    this.espera = setTimeout(mostra, 110)
  }

  /** O clique na abertura (ou no encerramento). */
  apertou(e: PointerEvent, lado: LadoVinheta) {
    const p = this.ponto(e)
    const { texto, logo } = this.sob(this.agora(lado), p)
    // (o primeiro clique só a escolhe e abre os controles)
    const cor = !texto && !logo && useSelVinheta.getState().lado === lado ? this.corSob(lado, p) : null
    abrirIntro(lado)
    if (!cor) fecharCor()
    if (logo) return this.pegar(e, lado, logo, false)
    soltarLogo()
    if (!texto && !cor) return
    const solta = (ev: PointerEvent) => {
      removeEventListener('pointerup', solta)
      removeEventListener('pointercancel', solta)
      if (ev.type !== 'pointerup' || Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) > 6) return
      this.saiu()
      if (texto) return abrirTexto({ k: 'vinheta', lado }, texto.id)
      const r = this.box.getBoundingClientRect()
      abrirCor(lado, cor!, { x0: r.left, y0: e.clientY, x1: r.right, y1: e.clientY, x: e.clientX })
    }
    addEventListener('pointerup', solta)
    addEventListener('pointercancel', solta)
  }

  /** Segura a logo (ou um canto dela). */
  private pegar(e: PointerEvent, lado: LadoVinheta, onde: Lugar, canto: boolean) {
    e.preventDefault()
    const v = noVideo(lado)
    if (!v) return
    useLogoNaTela.setState({ lado })
    this.saiu()
    const l0 = v.modelo.lugar ?? NO_LUGAR
    const Q = quadroAgora()
    // (no instante em que ela já parou no lugar dela)
    mostrarVinheta(lado)
    const l = vinhetaParada(v, Q).logo ?? onde
    const p0 = this.ponto(e)
    const [cx, cy] = meio(l)
    const d0 = Math.hypot(p0.x - cx, p0.y - cy) || 1
    let quadro = 0
    let novo: LugarLogo | null = null
    const aplica = () => {
      quadro = 0
      if (novo) porLugarLogo(lado, novo)
    }
    const mover = (ev: PointerEvent) => {
      if (!novo) {
        if (Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 3) return
        // (o contorno de antes não fica para trás)
        this.saiu()
      }
      const p = this.ponto(ev)
      let [x, y, k] = [cx, cy, 1]
      if (canto) k = Math.min(LOGO_MAX, Math.max(LOGO_MIN, (l0.s * Math.hypot(p.x - cx, p.y - cy)) / d0)) / l0.s
      else {
        // (o meio dela não sai do quadro)
        x = Math.min(Q.w, Math.max(0, cx + p.x - p0.x))
        y = Math.min(Q.h, Math.max(0, cy + p.y - p0.y))
        const [gx, gy] = [Math.abs(x - Q.w / 2) < Q.w * IMA && !ev.altKey, Math.abs(y - Q.h / 2) < Q.w * IMA && !ev.altKey]
        if (gx) x = Q.w / 2
        if (gy) y = Q.h / 2
        this.guias = [gx, gy]
      }
      novo = { x: l0.x + (x - cx) / Q.w, y: l0.y + (y - cy) / Q.h, s: l0.s * k }
      const [w, h] = [((l.x1 - l.x0) / 2) * k, ((l.y1 - l.y0) / 2) * k]
      this.indo = { x0: x - w, x1: x + w, y0: y - h, y1: y + h }
      quadro ||= requestAnimationFrame(aplica)
    }
    const fim = () => {
      removeEventListener('pointermove', mover)
      removeEventListener('pointerup', fim)
      removeEventListener('pointercancel', fim)
      cancelAnimationFrame(quadro)
      aplica()
      this.indo = null
      this.guias = [false, false]
    }
    addEventListener('pointermove', mover)
    addEventListener('pointerup', fim)
    addEventListener('pointercancel', fim)
  }

  // ---------- a moldura ----------
  private tirarMoldura() {
    this.giz?.remove()
    this.giz = null
    for (const x of this.linhas) x.remove()
    this.linhas = []
  }
  private moldura() {
    if (this.giz?.isConnected) return this.giz
    const g = document.createElement('div')
    g.className = 'mogiz logiz'
    g.innerHTML =
      '<div class="gbox" title="Arraste para mover"><div class="gtag"><span></span>' +
      '<button type="button" data-g="reset" title="Volta ao lugar e ao tamanho do modelo">Restaurar</button>' +
      '<button type="button" data-g="x" title="Fechar" aria-label="Fechar">✕</button></div>' +
      '<i class="gh nw"></i><i class="gh ne"></i><i class="gh sw"></i><i class="gh se"></i></div>'
    g.addEventListener('pointerdown', (e) => {
      e.stopPropagation()
      const { lado } = useLogoNaTela.getState()
      const alvo = e.target as HTMLElement
      if (e.button !== 0 || !lado || alvo.closest('button')) return
      const l = this.agora(lado)?.logo
      if (l) this.pegar(e, lado, l, !!alvo.closest('.gh'))
    })
    for (const t of ['click', 'dblclick']) g.addEventListener(t, (e) => e.stopPropagation())
    g.addEventListener('click', (e) => {
      const bt = (e.target as HTMLElement).closest<HTMLElement>('button[data-g]')
      const { lado } = useLogoNaTela.getState()
      if (!bt || !lado) return
      if (bt.dataset.g === 'x') return soltarLogo()
      porLugarLogo(lado, null)
      mostrarVinheta(lado)
    })
    this.box.append(g)
    this.giz = g
    return g
  }
  /** O mouse está em cima de uma cor, nos controles: na prévia, só o que ela pinta continua aceso. */
  private pintarFoco() {
    const { aponta } = useCorDela.getState()
    const n = aponta && !this.tocando() ? this.naTela(aponta.lado) : null
    const i = n ? vagasDe(n.v).findIndex(([k]) => k === aponta!.vaga) : -1
    if (!n || i < 0) return this.foco?.classList.remove('on')
    const Q = quadroAgora()
    const mapa = mapaDe(n.v, n.x, Q)
    const f = (this.foco ??= Object.assign(document.createElement('canvas'), { className: 'corfoco' }))
    if (!f.isConnected) this.box.append(f)
    const a = this.area()
    const chave = [mapa, i, a.k, a.ox, a.oy]
    if (chave.some((x, j) => x !== this.focada[j])) {
      this.focada = chave
      f.width = mapa.w
      f.height = mapa.h
      // (uma cor que ainda não entrou na tela não apaga o resto)
      if (aparece(mapa, i)) f.getContext('2d')!.putImageData(new ImageData(focoDe(mapa, i), mapa.w, mapa.h), 0, 0)
      Object.assign(f.style, { left: a.ox + 'px', top: a.oy + 'px', width: Q.w * a.k + 'px', height: Q.h * a.k + 'px' })
    }
    // (no quadro seguinte: assim ele entra aos poucos também da primeira vez)
    requestAnimationFrame(() => useCorDela.getState().aponta && f.classList.add('on'))
  }
  /** A cada quadro, depois de a vinheta ser pintada: a moldura acompanha a logo. */
  pintar() {
    this.pintarFoco()
    const { lado } = useLogoNaTela.getState()
    if (!lado) return this.giz ? this.tirarMoldura() : undefined
    // (tocando, com outra coisa escolhida ou sem a logo, ela fecha)
    const l = this.tocando() || useSelVinheta.getState().lado !== lado || !noVideo(lado)?.modelo.logo || useTextoNaTela.getState().aberto ? null : (this.indo ?? this.agora(lado)?.logo)
    if (!l) return void soltarLogo()
    const box = this.moldura().firstElementChild as HTMLElement
    const a = this.area()
    const s = box.style
    s.left = a.ox + l.x0 * a.k + 'px'
    s.top = a.oy + l.y0 * a.k + 'px'
    s.width = (l.x1 - l.x0) * a.k + 'px'
    s.height = (l.y1 - l.y0) * a.k + 'px'
    const tag = box.firstElementChild as HTMLElement
    tag.style.top = l.y0 * a.k < 30 ? 'calc(100% + 6px)' : ''
    tag.classList.toggle('dir', l.x0 > quadroAgora().w * 0.55)
    const nome = 'Logo · ' + Math.round((noVideo(lado)!.modelo.lugar?.s ?? 1) * 100) + '%'
    const sp = tag.firstElementChild!
    if (sp.textContent !== nome) sp.textContent = nome
    this.guias.forEach((on, i) => {
      if (!this.linhas[i]) {
        if (!on) return
        this.linhas[i] = Object.assign(document.createElement('i'), { className: 'legguia vguia ' + (i ? 'gy' : 'gx') })
      }
      const el = this.linhas[i]
      if (!el.isConnected) this.box.append(el)
      el.hidden = !on
    })
  }
}
