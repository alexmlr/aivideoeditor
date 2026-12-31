// Mexer nos gráficos de um vídeo curto na própria prévia: clicar num motion, na legenda ou na frase do alto o escolhe; arrastar muda o lugar, e
// os cantos mudam o tamanho. Com ele na mão, o tocador só desloca o desenho pronto; ao soltar, o lugar vai para o vídeo curto (clipes.ts), e a
// cena é refeita com ele.
import { create } from 'zustand'
import { MO_TPL, type Xf } from '../core/motion'
import { CHEIO } from './gancho'
import type { Caixa } from './motionLugar'
import { caixasDaCena, cenasAntes, moBBox, moBoxTela, moTEstatico, moXfEf } from './motionDesenho'
import type { TocadorFinal } from './tocadorFinal'

export type AlvoGrafico = 'legenda' | 'gancho' | `mo:${string}`
/** vez = sobe quando o tocador troca de cena: a régua de tamanho, que lê dele, sabe que é hora de ler de novo. */
export const useGraficoClipe = create<{ sel: AlvoGrafico | null; vez: number }>(() => ({ sel: null, vez: 0 }))
const outraCena = () => useGraficoClipe.setState((s) => ({ vez: s.vez + 1 }))
export const escolherGrafico = (sel: AlvoGrafico | null) => useGraficoClipe.setState({ sel })
export const idDoMotion = (a: AlvoGrafico) => (a.startsWith('mo:') ? a.slice(3) : null)

/** Quem guarda os lugares. O do motion é o canto dele (px da tela em pé); o da legenda e o da frase, o centro (0 a 1 da tela). */
export interface Graficos {
  mudar: (a: AlvoGrafico, l: Xf) => void
  tirar: (a: AlvoGrafico) => void
  /** Dois cliques nele: escrever. */
  escrever: (a: AlvoGrafico) => void
}

const ARRASTA = 4
/** Perto do meio da tela, ele se prende (px de 1080). */
const IMA = 16
const TAMANHO = { min: 0.4, max: 2.5, legenda: 2 }
const prende = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const nota = (x: number, casas = 3) => Math.round(x * 10 ** casas) / 10 ** casas

interface NaTela {
  a: AlvoGrafico
  b: Caixa
  /** Ele ocupa a tela toda: não há para onde levar. */
  fixo?: boolean
}

/** O da prévia aberta: a régua de tamanho, ao lado, mexe por aqui. */
export const graficosAgora: { g: GraficosNoClipe | null } = { g: null }

export class GraficosNoClipe {
  private box: HTMLElement
  private t: TocadorFinal
  private dono: () => Graficos
  private mold = document.createElement('div')
  private sob = document.createElement('div')
  private guia = document.createElement('i')
  private segura = false
  private engole = false
  private mouse: PointerEvent | null = null
  private tira: () => void

  constructor(box: HTMLElement, t: TocadorFinal, dono: () => Graficos) {
    this.box = box
    this.t = t
    this.dono = dono
    this.mold.className = 'gcmold'
    this.mold.innerHTML = '<span></span><i class="gh nw"></i><i class="gh ne"></i><i class="gh sw"></i><i class="gh se"></i>'
    this.sob.className = 'gcsob'
    this.guia.className = 'gcguia'
    for (const el of [this.mold, this.sob, this.guia]) el.hidden = true
    box.append(this.sob, this.guia, this.mold)
    this.tira = this.eventos()
    t.aoPintar = this.pintar
    t.aoTrocar = outraCena
    graficosAgora.g = this
    outraCena()
  }
  destruir() {
    this.tira()
    this.t.aoPintar = this.t.aoTrocar = null
    for (const el of [this.mold, this.sob, this.guia]) el.remove()
    this.tela()?.removeAttribute('data-mexe')
    if (graficosAgora.g === this) graficosAgora.g = null
  }
  private tela() {
    return this.box.closest<HTMLElement>('.fptela')
  }

  // ---------- o que está na tela ----------
  /** Os gráficos deste instante, o de cima primeiro. */
  private naTela(): NaTela[] {
    const { motions, legenda, gancho, Q } = this.t.cenaAgora
    const { x, q } = this.t
    const out: NaTela[] = []
    if (gancho && x < gancho.ate) out.push({ a: 'gancho', b: this.comVivo('gancho', gancho.caixa) })
    const leg = legenda?.area(q)
    if (leg) out.push({ a: 'legenda', b: this.comVivo('legenda', leg) })
    for (const { id, m, inicio } of cenasAntes(motions, (y) => y.m.tpl).reverse()) {
      if (x < inicio || x >= inicio + m.dur) continue
      const { cena, cheia } = MO_TPL[m.tpl]
      out.push({ a: `mo:${id}`, b: cena ? caixasDaCena(m, Q).textos : moBoxTela(m, Q), fixo: !!cena || (!!cheia && !m.xf) })
    }
    return out
  }
  /** (Com ele na mão, a caixa vai junto.) */
  private comVivo(a: AlvoGrafico, b: Caixa): Caixa {
    const v = this.t.vivo
    if (v?.a !== a) return b
    return { x0: v.x + (b.x0 - v.de.x) * v.s, x1: v.x + (b.x1 - v.de.x) * v.s, y0: v.y + (b.y0 - v.de.y) * v.s, y1: v.y + (b.y1 - v.de.y) * v.s }
  }
  private ponto(e: MouseEvent) {
    const r = this.box.getBoundingClientRect()
    const { Q } = this.t.cenaAgora
    return { x: ((e.clientX - r.left) / r.width) * Q.w, y: ((e.clientY - r.top) / r.height) * Q.h }
  }
  private acerta(e: MouseEvent): NaTela | undefined {
    const p = this.ponto(e)
    return this.naTela().find(({ b }) => p.x >= b.x0 && p.x <= b.x1 && p.y >= b.y0 && p.y <= b.y1)
  }

  // ---------- o lugar e o tamanho ----------
  private motion(a: AlvoGrafico) {
    const id = idDoMotion(a)
    return id == null ? undefined : this.t.cenaAgora.motions.find((y) => y.id === id)
  }
  /** O centro da legenda ou da frase (de = na cena pronta) e o tamanho dela. */
  private solto(a: 'legenda' | 'gancho') {
    const { legenda, gancho } = this.t.cenaAgora
    const v = this.t.vivo
    const s = this.pronto(a)
    if (v?.a === a) return { de: v.de, x: v.x, y: v.y, s: v.s * s }
    const c = a === 'legenda' ? legenda?.centro(this.t.q) : gancho && { x: (gancho.caixa.x0 + gancho.caixa.x1) / 2, y: (gancho.caixa.y0 + gancho.caixa.y1) / 2 }
    return c ? { de: c, ...c, s } : null
  }
  /** O tamanho com que a cena pronta já veio. */
  private pronto(a: 'legenda' | 'gancho') {
    return this.t.cenaAgora.ajustes?.[a]?.s ?? 1
  }
  /** Um instante em que ele aparece inteiro (null = já está à vista, ou não aparece). */
  onde(a: AlvoGrafico): number | null {
    const { legenda, gancho, Q, edDur } = this.t.cenaAgora
    if (this.naTela().some((o) => o.a === a)) return null
    const y = this.motion(a)
    if (y) return Math.max(0, y.inicio) + moTEstatico(y.m, Q)
    if (a === 'gancho') return gancho ? gancho.ate * 0.4 : null
    // (a primeira legenda depois da agulha; sem nenhuma, a primeira do vídeo)
    for (const de of [this.t.x, 0]) for (let x = de; x < edDur; x += 0.2) if (legenda?.area(this.t.quadroEm(x))) return x
    return null
  }
  /** O tamanho dele agora (1 = o de sempre). */
  tamanho(a: AlvoGrafico): number {
    const y = this.motion(a)
    if (y) return moXfEf(y.m, this.t.cenaAgora.Q)?.s ?? 1
    return a === 'legenda' || a === 'gancho' ? (this.solto(a)?.s ?? this.pronto(a)) : 1
  }
  /** O menor e o maior que ele pode ficar: a frase vai até a largura da tela. */
  faixa(a: AlvoGrafico): { min: number; max: number } {
    const { gancho, Q } = this.t.cenaAgora
    const { min, max, legenda } = TAMANHO
    if (a === 'gancho' && gancho) return { min, max: Math.max(min, Math.min(max, (this.pronto(a) * CHEIO * Q.w) / (gancho.caixa.x1 - gancho.caixa.x0))) }
    return { min, max: a === 'legenda' ? legenda : max }
  }
  /** Muda o tamanho sem sair do lugar (o meio dele fica onde está). */
  porTamanho(a: AlvoGrafico, s: number) {
    const y = this.motion(a)
    if (y) {
      const { x0, x1, y0, y1, b } = moBoxTela(y.m, this.t.cenaAgora.Q)
      this.aplicar(a, { x: (x0 + x1 - (b.x0 + b.x1) * s) / 2, y: (y0 + y1 - (b.y0 + b.y1) * s) / 2, s })
    } else if (a === 'legenda' || a === 'gancho') {
      const v = this.solto(a)
      if (!v) return
      this.aplicar(a, { x: v.x, y: v.y, s })
    }
    this.gravar(a)
  }
  /** O motion sai deste vídeo: some já, e a cena é refeita sem ele. */
  tirar(a: AlvoGrafico) {
    const { motions } = this.t.cenaAgora
    const i = motions.findIndex((y) => `mo:${y.id}` === a)
    if (i < 0) return
    motions.splice(i, 1)
    this.t.repintar()
    this.dono().tirar(a)
  }
  /** Já na tela, sem gravar. */
  private aplicar(a: AlvoGrafico, l: Xf) {
    const { Q } = this.t.cenaAgora
    const y = this.motion(a)
    if (y) y.m = { ...y.m, xf: { x: Math.round(l.x), y: Math.round(l.y), s: nota(l.s) } }
    else if (a === 'legenda' || a === 'gancho') {
      const v = this.solto(a)
      if (!v) return
      const { min, max } = this.faixa(a)
      this.t.vivo = { a, de: v.de, x: prende(l.x, Q.w * 0.12, Q.w * 0.88), y: prende(l.y, Q.h * 0.03, Q.h * 0.97), s: prende(l.s, min, max) / this.pronto(a) }
    }
    this.t.repintar()
  }
  private gravar(a: AlvoGrafico) {
    const { Q } = this.t.cenaAgora
    const xf = this.motion(a)?.m.xf
    if (xf) return this.dono().mudar(a, xf)
    const v = this.t.vivo
    if (v?.a === a) this.dono().mudar(a, { x: nota(v.x / Q.w, 4), y: nota(v.y / Q.h, 4), s: nota(v.s * this.pronto(a as 'legenda')) })
  }

  /** Segura o gráfico, ou um canto dele. */
  private pegar(e: PointerEvent, { a, b }: NaTela, canto: HTMLElement | null) {
    const { Q } = this.t.cenaAgora
    const p0 = this.ponto(e)
    const y = this.motion(a)
    const xf = y ? (moXfEf(y.m, Q) ?? { x: 0, y: 0, s: 1 }) : null
    // (num motion feito do zero, o desenho pode não começar no canto dele)
    const o = y ? moBBox(y.m, Q) : { x0: 0, y0: 0 }
    const v = a === 'legenda' || a === 'gancho' ? this.solto(a) : null
    const de = xf ?? v
    if (!de) return
    const [w, h] = [b.x1 - b.x0, b.y1 - b.y0]
    // (o motion cresce a partir do canto de lá; a legenda e a frase, a partir do meio)
    const c = canto?.classList
    const [esq, alto] = [!!c && (c.contains('nw') || c.contains('sw')), !!c && (c.contains('nw') || c.contains('ne'))]
    const { min, max } = this.faixa(a)
    const anc = xf ? { x: esq ? b.x1 : b.x0, y: alto ? b.y1 : b.y0 } : { x: de.x, y: de.y }
    let mexeu = false
    this.segura = true
    const mover = (ev: PointerEvent) => {
      if (!mexeu && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < ARRASTA) return
      mexeu = true
      const p = this.ponto(ev)
      if (canto) {
        const s = prende((de.s * Math.hypot(p.x - anc.x, p.y - anc.y)) / (Math.hypot(p0.x - anc.x, p0.y - anc.y) || 1), Math.min(min, de.s), Math.max(max, de.s))
        const k = s / de.s
        return this.aplicar(a, xf ? { x: (esq ? anc.x - w * k : anc.x) - o.x0 * s, y: (alto ? anc.y - h * k : anc.y) - o.y0 * s, s } : { x: de.x, y: de.y, s })
      }
      // perto do meio da tela, ele se alinha
      const meio = (b.x0 + b.x1) / 2 + p.x - p0.x - Q.w / 2
      const preso = Math.abs(meio) < IMA
      this.guia.hidden = !preso
      this.aplicar(a, { x: de.x + p.x - p0.x - (preso ? meio : 0), y: de.y + p.y - p0.y, s: de.s })
    }
    const fim = () => {
      removeEventListener('pointermove', mover)
      removeEventListener('pointerup', fim)
      removeEventListener('pointercancel', fim)
      this.segura = false
      this.guia.hidden = true
      if (mexeu) this.gravar(a)
    }
    addEventListener('pointermove', mover)
    addEventListener('pointerup', fim)
    addEventListener('pointercancel', fim)
  }

  // ---------- a moldura ----------
  private porCaixa(el: HTMLElement, b: Caixa | null) {
    el.hidden = !b
    if (!b) return
    const { Q } = this.t.cenaAgora
    const s = el.style
    const pct = (v: number, t: number) => ((v / t) * 100).toFixed(2) + '%'
    const [l, t, w, h] = [pct(b.x0, Q.w), pct(b.y0, Q.h), pct(b.x1 - b.x0, Q.w), pct(b.y1 - b.y0, Q.h)]
    if (s.left !== l) s.left = l
    if (s.top !== t) s.top = t
    if (s.width !== w) s.width = w
    if (s.height !== h) s.height = h
  }
  private pintar = () => {
    const { sel } = useGraficoClipe.getState()
    // (tocando, a moldura sai da frente)
    const lista = !this.t.toca && (sel || this.mouse) ? this.naTela() : []
    const y = sel ? lista.find((o) => o.a === sel) : undefined
    this.porCaixa(this.mold, y?.b ?? null)
    this.tela()?.toggleAttribute('data-mexe', !!y)
    if (y) {
      this.mold.classList.toggle('fixo', !!y.fixo)
      // (no alto da tela, a etiqueta vai para baixo dele)
      this.mold.classList.toggle('baixo', y.b.y0 < this.t.cenaAgora.Q.h * 0.05)
      const id = idDoMotion(y.a)
      const m = id && this.motion(y.a)?.m
      const nome = (y.a === 'legenda' ? 'Legenda' : y.a === 'gancho' ? 'Frase de impacto' : m ? MO_TPL[m.tpl].n : '') + (y.fixo ? '' : ' · ' + Math.round(this.tamanho(y.a) * 100) + '%')
      const sp = this.mold.firstElementChild!
      if (sp.textContent !== nome) sp.textContent = nome
    }
    const o = this.mouse && !this.segura && !this.t.toca ? this.acerta(this.mouse) : undefined
    this.porCaixa(this.sob, o && o.a !== sel ? o.b : null)
  }

  // ---------- o mouse e o teclado ----------
  private eventos() {
    const { box } = this
    const down = (e: PointerEvent) => {
      this.engole = false
      if (e.button !== 0) return
      const { sel } = useGraficoClipe.getState()
      const canto = (e.target as HTMLElement).closest<HTMLElement>('.gcmold>.gh')
      const y = canto ? this.naTela().find((o) => o.a === sel) : this.acerta(e)
      if (!y) {
        // (com um escolhido, o primeiro clique fora só o solta)
        if (!this.mold.hidden) {
          this.engole = true
          e.stopPropagation()
        }
        return escolherGrafico(null)
      }
      this.engole = true
      e.stopPropagation()
      e.preventDefault()
      ;(document.activeElement as HTMLElement | null)?.blur?.()
      this.t.pausar()
      escolherGrafico(y.a)
      if (!y.fixo) this.pegar(e, y, canto)
    }
    const engolir = (e: Event) => {
      if (!this.engole) return
      e.stopPropagation()
      e.preventDefault()
      const { sel } = useGraficoClipe.getState()
      if (e.type === 'dblclick' && sel) this.dono().escrever(sel)
    }
    const mexe = (e: PointerEvent) => {
      this.mouse = e
      box.classList.toggle('gcsobre', !!this.acerta(e))
    }
    const saiu = () => {
      this.mouse = null
      box.classList.remove('gcsobre')
    }
    const tecla = (e: KeyboardEvent) => {
      const { sel } = useGraficoClipe.getState()
      const t = e.target as HTMLElement
      if (!sel || t.isContentEditable || /^(TEXTAREA|SELECT|INPUT)$/.test(t.tagName)) return
      if (e.key === 'Escape') escolherGrafico(null)
      else if ((e.key === 'Delete' || e.key === 'Backspace') && this.motion(sel)) this.tirar(sel)
      else return
      // (com um gráfico escolhido, o Esc é dele, e não da janela)
      e.preventDefault()
      e.stopPropagation()
    }
    box.addEventListener('pointerdown', down, true)
    for (const n of ['click', 'dblclick']) box.addEventListener(n, engolir, true)
    box.addEventListener('pointermove', mexe)
    box.addEventListener('pointerleave', saiu)
    addEventListener('keydown', tecla, true)
    return () => {
      box.removeEventListener('pointerdown', down, true)
      for (const n of ['click', 'dblclick']) box.removeEventListener(n, engolir, true)
      box.removeEventListener('pointermove', mexe)
      box.removeEventListener('pointerleave', saiu)
      box.classList.remove('gcsobre')
      removeEventListener('keydown', tecla, true)
    }
  }
}
