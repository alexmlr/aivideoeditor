// Motions no preview (moPintaPrev e o gizmo do protótipo): um canvas por cima do vídeo, redesenhado a cada quadro.
// Com o vídeo parado em cima de um motion, clicar nele abre o gizmo (mover e redimensionar pelos 4 cantos) e o editor
// dele. O tipo clicado na aba aparece entrando e fica parado: o gizmo dele muda o lugar desse tipo no kit. Os
// rascunhos das falas marcadas aparecem na hora. O quadro dos motions tem o formato do vídeo (deitado ou em pé).
import type { Motion, Xf } from '../core/motion'
import { src2ed } from '../core/trechos'
import type { Trechos } from '../core/vinheta'
import { trechosAgora } from './agora'
import { moBoxTela, moDesenha, moDesviou, moTEstatico, moXfEf, type Desenhavel, type Quadro } from './motionDesenho'
import { acharMotion, entradaDe, mudarMotion, mudarXfTpl, objTemplate, quadroAgora, rascunhos, salvarXfTpl, useMotion } from './motionEstado'
import { MO_TPL } from '../core/motion'
import { situar, type NoTempo } from './motionSituado'
import { moSomParar, moSomPreview } from './motionSom'
import type { JanelaMotion } from './legendaDesenho'
import type { CaixaPct, MotionPct } from './legendas'
import type { Caixa } from './motionLugar'
import { previaAtual } from './previa'
import { espiarRostos } from './rostos'
import { useEditor } from './store'
import { tamanhoDe } from './tamanhoCaixa'

/** A legenda já está no lugar livre um pouco antes de o motion entrar, e só volta depois que ele sai (s). */
const FOLGA_MO = 0.25
/** O lugar de um motion, em % do quadro. */
function caixaDoMotion(m: Desenhavel, Q: Quadro): MotionPct {
  // (o de tela cheia tem o texto no meio dela)
  if (MO_TPL[m.tpl].cheia) return { x0: 0, x1: 100, y0: 24, y1: 76 }
  const pct = (b: Caixa): CaixaPct => ({ x0: (b.x0 / Q.w) * 100, x1: (b.x1 / Q.w) * 100, y0: (b.y0 / Q.h) * 100, y1: (b.y1 / Q.h) * 100 })
  return { ...pct(moBoxTela(m, Q)), rostos: m.rostos?.map(pct) }
}
/** Quando a legenda desvia de um motion (s do vídeo editado). */
const janela = (m: { srcT: number; dur: number }, { ranges, edDur }: Trechos): [number, number] => {
  const s = src2ed(ranges, edDur, m.srcT)
  return [s - FOLGA_MO, s + m.dur + FOLGA_MO]
}
/** Os motions na tela em `x` (s do vídeo editado), em % do quadro: a legenda não fica em cima deles. */
export function motionsNaTela(x: number): MotionPct[] {
  const tr = trechosAgora()
  const Q = quadroAgora()
  return [...useEditor.getState().motions, ...rascunhos()]
    .filter((m) => {
      const [de, ate] = janela(m, tr)
      return x >= de && x < ate
    })
    .map((m) => caixaDoMotion(situar(m, tr), Q))
}
/** O mesmo para o vídeo todo, na exportação: o lugar e o tempo de cada motion (já situados). */
export const janelasDosMotions = (motions: Motion[], tr: Trechos, Q: Quadro): JanelaMotion[] =>
  motions.map((m) => {
    const [de, ate] = janela(m, tr)
    return { de, ate, caixa: caixaDoMotion(m, Q) }
  })

interface Visivel {
  m: Desenhavel & { id?: string }
  tipo: 'tpl' | 'mo'
}

export class MotionPrevia {
  private box: HTMLElement
  private cv: HTMLCanvasElement
  private raf = 0
  private ult = 0
  private vis: Visivel[] = []
  private giz: HTMLDivElement | null = null
  private arr: { px: number; py: number; x: number; y: number; s: number; anc: { x: number; y: number } | null; canto: { x: number; y: number } | null; p0: { x: number; y: number } } | null = null
  private engole = false
  private tiraEventos: () => void
  private espia: ReturnType<typeof setTimeout>

  constructor(box: HTMLElement) {
    this.box = box
    this.cv = document.createElement('canvas')
    this.cv.className = 'moov'
    this.cv.setAttribute('aria-hidden', 'true')
    box.appendChild(this.cv)
    this.tiraEventos = this.eventos()
    const laco = (now: number) => {
      this.raf = requestAnimationFrame(laco)
      if (now - this.ult < 30) return
      this.ult = now
      try {
        this.pintar(now)
      } catch (e) {
        console.error(e)
      }
    }
    this.raf = requestAnimationFrame(laco)
    // (depois de o vídeo da prévia abrir)
    this.espia = setTimeout(() => espiarRostos(trechosAgora()), 1500)
  }

  destruir() {
    cancelAnimationFrame(this.raf)
    clearTimeout(this.espia)
    this.tiraEventos()
    moSomParar()
    this.cv.remove()
    this.giz?.remove()
    this.box.classList.remove('mo-hover')
  }

  /** Área do quadro dos motions dentro da caixa do preview (px de tela): escala e deslocamento. */
  private area() {
    const caixa = tamanhoDe(this.box)
    const Q = quadroAgora()
    const w = caixa.w || Q.w / 3
    const h = caixa.h || Q.h / 3
    const k = Math.min(w / Q.w, h / Q.h)
    return { w, h, k, ox: (w - Q.w * k) / 2, oy: (h - Q.h * k) / 2 }
  }

  private pintar(now: number) {
    const a = this.area()
    const dpr = devicePixelRatio || 1
    const W = Math.max(180, Math.round(a.w * dpr))
    const H = Math.max(180, Math.round(a.h * dpr))
    if (this.cv.width !== W || this.cv.height !== H) {
      this.cv.width = W
      this.cv.height = H
    }
    const c = this.cv.getContext('2d')!
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, W, H)
    c.setTransform(a.k * dpr, 0, 0, a.k * dpr, a.ox * dpr, a.oy * dpr)

    const ui = useMotion.getState()
    const { motions } = useEditor.getState()
    const p = previaAtual.p
    const tocando = !!(p && (!p.paused || p.tocando))
    if (tocando && (ui.prevTpl || ui.giz || ui.entra)) useMotion.setState({ prevTpl: null, giz: null, entra: null })
    this.vis = []
    const Q = quadroAgora()

    // o tipo escolhido na aba: anima a entrada e fica parado no preview (dá para clicar e ajustar com o gizmo)
    if (ui.prevTpl && !tocando) {
      const o = objTemplate(ui.prevTpl.tpl)
      const tt = Math.min((now - ui.prevTpl.t0) / 1000, moTEstatico(o, Q))
      moDesenha(c, o, tt, Q)
      this.vis.push({ m: o, tipo: 'tpl' })
      this.pintarGizmo()
      return
    }
    const tr = trechosAgora()
    const { ranges, edDur } = tr
    const ed = (t: number) => src2ed(ranges, edDur, t)
    const rasc = rascunhos().map((r) => situar(r, tr))
    const noVideo = motions.map((m) => situar(m, tr))
    // efeitos sonoros: tocam quando o motion (ou rascunho) entra durante o play
    if (p && edDur)
      moSomPreview(
        tocando,
        ui.somOn,
        ed(p.currentTime),
        noVideo
          .map((m) => ({ m: m as Desenhavel, s: ed(m.srcT), chave: m.id }))
          .concat(rasc.map((r) => ({ m: r, s: ed(r.srcT), chave: 'r:' + r.tpl + ':' + r.srcT }))),
        Q,
      )
    else moSomPreview(false, ui.somOn, 0, [], Q)

    const sel = acharMotion(ui.sel)
    if (!p || !edDur) {
      const f = rasc.find((r) => r.uid === ui.pedFoco)
      if (f) moDesenha(c, f, moTEstatico(f, Q), Q)
      else if (sel) {
        moDesenha(c, sel, moTEstatico(sel, Q), Q)
        this.vis.push({ m: sel, tipo: 'mo' })
      }
      this.pintarGizmo()
      return
    }
    const x = ed(p.currentTime)
    // o que acabou de ser escolhido (o tipo ou o visual): mostra a entrada, de uma vez, e fica parado onde a agulha já está
    const entrou = (de: number | string, m: NoTempo) => {
      if (tocando || ui.entra?.de !== de) return false
      const t = Math.max(0, (now - ui.entra.t0) / 1000)
      const fim = entradaDe(m)
      if (t >= fim) useMotion.setState({ entra: null })
      moDesenha(c, { ...m, dito: null }, Math.min(t, fim), Q)
      return true
    }
    const sob = new Set<string>()
    for (const m of noVideo) {
      const s = ed(m.srcT)
      if (x >= s && x < s + m.dur) {
        if (!entrou(m.id, m)) moDesenha(c, m, x - s, Q)
        this.vis.push({ m, tipo: 'mo' })
        sob.add(m.id)
      }
    }
    for (const r of rasc) {
      const s = ed(r.srcT)
      if (!entrou(r.uid, r) && x >= s && x < s + r.dur) moDesenha(c, r, x - s, Q)
    }
    this.pintarGizmo()
    // faixa: realça o motion sob a agulha (e o selecionado)
    const ln = this.box.closest('.card')?.querySelector('.molane')
    if (ln)
      ln.querySelectorAll<HTMLElement>('.mo[data-id]').forEach((b) => {
        const id = b.dataset.id!
        b.classList.toggle('on', id === ui.sel || sob.has(id))
      })
  }

  // ---------- gizmo ----------

  private objGizmo(): Desenhavel | null {
    const g = useMotion.getState().giz
    if (!g) return null
    if (g.tipo === 'tpl') {
      const pt = useMotion.getState().prevTpl
      return pt && pt.tpl === g.tpl ? objTemplate(g.tpl) : null
    }
    const m = acharMotion(g.id)
    return m && this.vis.some((v) => v.m.id === m.id) ? situar(m) : null
  }

  private fecharGizmo() {
    useMotion.setState({ giz: null })
    this.arr = null
    this.giz?.remove()
    this.giz = null
  }

  /** Ponto do mouse em px do quadro. */
  private ponto(e: PointerEvent | MouseEvent) {
    const r = this.box.getBoundingClientRect()
    const a = this.area()
    return { x: (e.clientX - r.left - a.ox) / a.k, y: (e.clientY - r.top - a.oy) / a.k }
  }

  private elGizmo() {
    if (this.giz && this.giz.isConnected) return this.giz
    const g = document.createElement('div')
    g.className = 'mogiz'
    g.innerHTML =
      '<div class="gbox" title="Arraste para mover"><div class="gtag"><span></span>' +
      '<button type="button" data-g="reset" title="Volta à posição e ao tamanho originais">Restaurar</button>' +
      '<button type="button" data-g="x" title="Fechar" aria-label="Fechar">✕</button></div>' +
      '<i class="gh nw"></i><i class="gh ne"></i><i class="gh sw"></i><i class="gh se"></i></div>'
    this.box.appendChild(g)
    const box = g.querySelector<HTMLElement>('.gbox')!
    box.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return
      const bt = (e.target as HTMLElement).closest<HTMLElement>('button[data-g]')
      e.stopPropagation()
      e.preventDefault()
      this.engole = true
      // os botões agem no clique (mouse ou teclado)
      if (bt) return
      const m = this.objGizmo()
      if (!m) return
      const Q = quadroAgora()
      const bx = moBoxTela(m, Q)
      const xf = moXfEf(m, Q) || { x: 0, y: 0, s: 1 }
      const h = (e.target as HTMLElement).closest('.gh')
      let anc = null
      let canto = null
      if (h) {
        const c = h.classList
        const dx = c.contains('nw') || c.contains('sw')
        const dy = c.contains('nw') || c.contains('ne')
        anc = { x: dx ? bx.x1 : bx.x0, y: dy ? bx.y1 : bx.y0 }
        canto = { x: dx ? bx.b.x1 : bx.b.x0, y: dy ? bx.b.y1 : bx.b.y0 }
      }
      this.arr = { px: e.clientX, py: e.clientY, x: xf.x || 0, y: xf.y || 0, s: xf.s || 1, anc, canto, p0: this.ponto(e) }
      try {
        box.setPointerCapture(e.pointerId)
      } catch {
        /* sem captura: o arrasto continua enquanto o mouse estiver em cima */
      }
    })
    box.addEventListener('click', (e) => {
      const bt = (e.target as HTMLElement).closest<HTMLElement>('button[data-g]')
      if (!bt) return
      e.stopPropagation()
      if (bt.dataset.g === 'x') this.fecharGizmo()
      else this.aplicarXf(null)
    })
    box.addEventListener('pointermove', (e) => {
      const a = this.arr
      if (!a) return
      const k = 1 / this.area().k
      if (!a.anc || !a.canto) {
        this.aplicarXf({ x: a.x + (e.clientX - a.px) * k, y: a.y + (e.clientY - a.py) * k, s: a.s })
        return
      }
      const p = this.ponto(e)
      const d0 = Math.hypot(a.p0.x - a.anc.x, a.p0.y - a.anc.y) || 1
      const d1 = Math.hypot(p.x - a.anc.x, p.y - a.anc.y)
      const s = Math.min(3, Math.max(0.25, (a.s * d1) / d0))
      this.aplicarXf({ x: a.anc.x - a.canto.x * s, y: a.anc.y - a.canto.y * s, s })
    })
    const fim = () => {
      if (!this.arr) return
      this.arr = null
      const g = useMotion.getState().giz
      if (g && g.tipo === 'tpl') salvarXfTpl()
    }
    box.addEventListener('pointerup', fim)
    box.addEventListener('pointercancel', fim)
    this.giz = g
    return g
  }

  /** Grava a posição/tamanho no dono: o tipo (padrão dos próximos) ou o motion. null = Restaurar (padrão). */
  private aplicarXf(xf: Xf | null) {
    const g = useMotion.getState().giz
    if (!g) return
    const r = xf ? { x: Math.round(xf.x), y: Math.round(xf.y), s: Math.round(xf.s * 1000) / 1000 } : null
    if (g.tipo === 'tpl') {
      mudarXfTpl(g.tpl, r)
      if (!r) salvarXfTpl()
    } else mudarMotion(g.id, { xf: r || undefined })
  }

  private pintarGizmo() {
    if (!useMotion.getState().giz) {
      if (this.giz) {
        this.giz.remove()
        this.giz = null
      }
      return
    }
    const m = this.objGizmo()
    const g = this.elGizmo()
    const box = g.querySelector<HTMLElement>('.gbox')!
    if (!m) {
      box.style.display = 'none'
      return
    }
    box.style.display = ''
    const Q = quadroAgora()
    const b = moBoxTela(m, Q)
    const a = this.area()
    box.style.left = a.ox + b.x0 * a.k + 'px'
    box.style.top = a.oy + b.y0 * a.k + 'px'
    box.style.width = (b.x1 - b.x0) * a.k + 'px'
    box.style.height = (b.y1 - b.y0) * a.k + 'px'
    const tag = box.querySelector<HTMLElement>('.gtag')!
    tag.style.top = b.y0 * a.k < 30 ? 'calc(100% + 6px)' : ''
    // perto da borda direita, a etiqueta se alinha pela direita (não sai do quadro)
    tag.classList.toggle('dir', b.x0 > Q.w * 0.55)
    const ef = moXfEf(m, Q) || { s: 1 }
    const nome = MO_TPL[m.tpl].n + (m.xf ? ' · ajustado' : moDesviou(m, Q) ? ' · longe do rosto' : ' · posição padrão') + ' · ' + Math.round((ef.s || 1) * 100) + '%'
    const sp = tag.querySelector('span')!
    if (sp.textContent !== nome) sp.textContent = nome
  }

  /** O motion visível sob o mouse (o de cima primeiro). */
  private acerta(e: MouseEvent): Visivel | null {
    const p = this.ponto(e)
    const Q = quadroAgora()
    for (let i = this.vis.length - 1; i >= 0; i--) {
      const v = this.vis[i]
      const b = moBoxTela(v.m, Q)
      if (p.x >= b.x0 && p.x <= b.x1 && p.y >= b.y0 && p.y <= b.y1) return v
    }
    return null
  }

  /** Clique no preview: em cima de um motion abre o gizmo (e não dá play); fora dele fecha. */
  private eventos() {
    const box = this.box
    const down = (e: PointerEvent) => {
      this.engole = false
      if (e.button !== 0 || (e.target as HTMLElement).closest('.mogiz .gbox,button,.prevbtns')) return
      const v = this.acerta(e)
      if (v) {
        this.engole = true
        e.stopPropagation()
        e.preventDefault()
        if (v.tipo === 'tpl') useMotion.setState({ giz: { tipo: 'tpl', tpl: v.m.tpl } })
        else if (v.m.id) {
          useMotion.setState({ giz: { tipo: 'mo', id: v.m.id }, sel: v.m.id })
        }
        this.pintarGizmo()
      } else if (useMotion.getState().giz) {
        this.engole = true
        e.stopPropagation()
        e.preventDefault()
        this.fecharGizmo()
      }
    }
    const engolir = (e: Event) => {
      if (!this.engole) return
      // dentro do gizmo o clique segue até os botões dele
      if ((e.target as HTMLElement).closest('.mogiz')) {
        if (e.type !== 'mouseup') this.engole = false
        return
      }
      e.stopPropagation()
      e.preventDefault()
      if (e.type !== 'mouseup') this.engole = false
    }
    const mexe = (e: PointerEvent) => {
      if (this.arr) return
      box.classList.toggle('mo-hover', !!this.acerta(e))
    }
    box.addEventListener('pointerdown', down, true)
    for (const t of ['click', 'dblclick', 'mouseup']) box.addEventListener(t, engolir, true)
    box.addEventListener('pointermove', mexe)
    return () => {
      box.removeEventListener('pointerdown', down, true)
      for (const t of ['click', 'dblclick', 'mouseup']) box.removeEventListener(t, engolir, true)
      box.removeEventListener('pointermove', mexe)
    }
  }
}
