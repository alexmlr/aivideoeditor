// Motions no preview (moPintaPrev e o gizmo do protótipo): um canvas por cima do vídeo, redesenhado a cada quadro.
// Clicar num motion o escolhe: abre o gizmo (mover e redimensionar pelos 4 cantos) e os controles dele. No motion já
// escolhido, clicar num texto abre o campo para escrever ali mesmo (textoNaTela.ts). O tipo clicado na aba aparece entrando e fica parado: o gizmo dele muda o lugar desse tipo no kit. Os
// rascunhos das falas marcadas aparecem na hora. O quadro dos motions tem o formato do vídeo (deitado ou em pé).
import type { Xf } from '../core/motion'
import { src2ed } from '../core/trechos'
import type { Trechos } from '../core/vinheta'
import { abrirControle } from './abaMeio'
import { trechosAgora } from './agora'
import { caixasDaCena, cenasAntes, moBoxTela, moDesenha, moDesviou, moTEstatico, moXfEf, poseCena, type Desenhavel, type Quadro } from './motionDesenho'
import { acharMotion, entradaDe, mudarMotion, mudarXfTpl, objTemplate, quadroAgora, rascunhos, salvarXfTpl, useMotion } from './motionEstado'
import { MO_TPL } from '../core/motion'
import { situar, type NoTempo } from './motionSituado'
import type { Pose } from './motionCenas'
import { moSomParar, moSomPreview } from './motionSom'
import type { JanelaMotion } from './legendaDesenho'
import type { CaixaPct, MotionPct } from './legendas'
import type { Caixa } from './motionLugar'
import { previaAtual } from './previa'
import { espiarRostos, rostosDe } from './rostos'
import { useEditor } from './store'
import { tamanhoDe } from './tamanhoCaixa'
import { abrirTexto, Contorno, fecharTexto, motionAberto, parado, textosDoMotion, textosParados, textoSob, useTextoNaTela } from './textoNaTela'

/** A legenda já está no lugar livre um pouco antes de o motion entrar, e só volta depois que ele sai (s). */
const FOLGA_MO = 0.25
/** O lugar de um motion, em % do quadro. */
export function caixaDoMotion(m: Desenhavel, Q: Quadro): MotionPct {
  const pct = (b: Caixa): CaixaPct => ({ x0: (b.x0 / Q.w) * 100, x1: (b.x1 / Q.w) * 100, y0: (b.y0 / Q.h) * 100, y1: (b.y1 / Q.h) * 100 })
  // (num momento de impacto o rosto muda de lugar: vale onde ele aparece na cena)
  if (MO_TPL[m.tpl].cena) {
    const { textos, rosto } = caixasDaCena(m, Q)
    return { ...pct(textos), rostos: rosto ? [pct(rosto)] : undefined }
  }
  // (o de tela cheia tem o texto no meio dela)
  if (MO_TPL[m.tpl].cheia) return { x0: 0, x1: 100, y0: 24, y1: 76 }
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
export const janelasDosMotions = (motions: NoTempo[], tr: Trechos, Q: Quadro): JanelaMotion[] =>
  motions.map((m) => {
    const [de, ate] = janela(m, tr)
    return { de, ate, caixa: caixaDoMotion(m, Q) }
  })

/** Um momento de impacto está na tela: ele mostra a gravação, e as mídias saem da frente dela. */
export const cenaNaTela = { sim: false }
/** A área do quadro numa caixa da tela: o tamanho dela, a escala e as beiradas (px). */
export interface AreaPrevia {
  w: number
  h: number
  k: number
  ox: number
  oy: number
}
export function areaPrevia(caixa: { w: number; h: number }, Q: Quadro): AreaPrevia {
  const w = caixa.w || Q.w / 3
  const h = caixa.h || Q.h / 3
  const k = Math.min(w / Q.w, h / Q.h)
  return { w, h, k, ox: (w - Q.w * k) / 2, oy: (h - Q.h * k) / 2 }
}
/** A tela onde se desenha (px) e quantos deles há em cada px da caixa: numa prévia pequena, mais que os da tela, para o texto continuar nítido. */
export function telaDoDesenho(a: AreaPrevia, dpr: number) {
  const px = Math.max(dpr, 180 / Math.min(a.w, a.h))
  return { w: Math.round(a.w * px), h: Math.round(a.h * px), px }
}
/** A pose da câmera (px do quadro) nos vídeos da prévia, que crescem em volta do meio da caixa. */
export const poseNaCaixa = (p: Pose | null, a: AreaPrevia): Pose | null =>
  p && { s: p.s, x: (1 - p.s) * a.ox + a.k * p.x + ((p.s - 1) * a.w) / 2, y: (1 - p.s) * a.oy + a.k * p.y + ((p.s - 1) * a.h) / 2 }

interface Visivel {
  m: Desenhavel & { id?: string; uid?: number }
  /** O exemplo de um tipo, um motion do vídeo ou o rascunho de um trecho marcado. */
  tipo: 'tpl' | 'mo' | 'rasc'
  /** O instante dele que está na tela (s). */
  t: number
}
/** Só depois de andar isto (px) o mouse está arrastando: antes, é um clique. */
const ARRASTA = 4

export class MotionPrevia {
  private box: HTMLElement
  private cv: HTMLCanvasElement
  private raf = 0
  private ult = 0
  private vis: Visivel[] = []
  private giz: HTMLDivElement | null = null
  private contorno: Contorno
  /** Com o motion (ou um canto dele) na mão. */
  private segura = false
  private engole = false
  /** Onde a imagem da câmera está neste quadro, e se há um momento de impacto na tela. */
  private pose: Pose | null = null
  private comCena = false
  private tiraEventos: () => void
  private espia: ReturnType<typeof setTimeout>

  constructor(box: HTMLElement) {
    this.box = box
    this.cv = document.createElement('canvas')
    this.cv.className = 'moov'
    this.cv.setAttribute('aria-hidden', 'true')
    box.appendChild(this.cv)
    this.contorno = new Contorno(box)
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
    this.posar(null)
    cenaNaTela.sim = false
    this.cv.remove()
    this.giz?.remove()
    this.contorno.mostrar(null, this.area())
    this.box.classList.remove('mo-hover')
  }

  /** Área do quadro dos motions dentro da caixa do preview (px de tela): escala e deslocamento. */
  private area() {
    return areaPrevia(tamanhoDe(this.box), quadroAgora())
  }

  /** Um motion em t. (Num momento de impacto, a imagem da câmera vai junto.) */
  private desenhar(c: CanvasRenderingContext2D, m: Desenhavel, t: number, Q: Quadro) {
    if (MO_TPL[m.tpl].cena) {
      this.comCena = true
      this.pose = poseCena(m, t, Q)
    }
    moDesenha(c, m, t, Q)
  }

  private pintar(now: number) {
    const a = this.area()
    this.pose = null
    this.comCena = false
    this.quadro(now, a)
    this.posar(poseNaCaixa(this.pose, a))
    cenaNaTela.sim = this.comCena
  }
  /** (Com um player aberto por cima, a prévia da vez é a dele: aqui só se mexe no vídeo desta caixa.) */
  private posar(p: Pose | null) {
    const v = previaAtual.p
    if (v && this.box.contains(v.el)) v.posar(p)
  }

  private quadro(now: number, a: AreaPrevia) {
    const { w: W, h: H, px } = telaDoDesenho(a, devicePixelRatio || 1)
    if (this.cv.width !== W || this.cv.height !== H) {
      this.cv.width = W
      this.cv.height = H
    }
    const c = this.cv.getContext('2d')!
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, W, H)
    c.setTransform(a.k * px, 0, 0, a.k * px, a.ox * px, a.oy * px)

    const ui = useMotion.getState()
    const { motions } = useEditor.getState()
    const p = previaAtual.p
    const tocando = !!(p && (!p.paused || p.tocando))
    if (tocando && (ui.prevTpl || ui.giz || ui.entra)) useMotion.setState({ prevTpl: null, giz: null, entra: null })
    if (tocando && useTextoNaTela.getState().aberto) fecharTexto()
    const escrevendo = motionAberto()
    this.vis = []
    const Q = quadroAgora()

    // o tipo escolhido na aba: anima a entrada e fica parado no preview (dá para clicar e ajustar com o gizmo)
    if (ui.prevTpl && !tocando) {
      const o = objTemplate(ui.prevTpl.tpl)
      // (num momento de impacto, a imagem é a que está parada na tela: a moldura segue o rosto dela)
      if (p && MO_TPL[o.tpl].cena) o.rostos = rostosDe({ campos: o.campos, srcT: p.currentTime, dur: 0.2 }, trechosAgora())
      const tt = Math.min((now - ui.prevTpl.t0) / 1000, moTEstatico(o, Q))
      this.desenhar(c, o, tt, Q)
      this.vis.push({ m: o, tipo: 'tpl', t: tt })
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
      if (f) this.desenhar(c, f, moTEstatico(f, Q), Q)
      else if (sel) {
        const t = moTEstatico(sel, Q)
        this.desenhar(c, sel, t, Q)
        this.vis.push({ m: sel, tipo: 'mo', t })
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
      this.desenhar(c, { ...m, dito: null }, Math.min(t, fim), Q)
      return true
    }
    const sob = new Set<string>()
    for (const m of cenasAntes(noVideo, (m) => m.tpl)) {
      const s = ed(m.srcT)
      if (x >= s && x < s + m.dur) {
        // (com a pessoa escrevendo nele, tudo já está na tela)
        const z = m.id === escrevendo ? parado(m) : m
        const t = z === m ? x - s : moTEstatico(z, Q)
        if (z !== m || !entrou(m.id, m)) this.desenhar(c, z, t, Q)
        this.vis.push({ m: z, tipo: 'mo', t })
        sob.add(m.id)
      }
    }
    for (const r of rasc) {
      const s = ed(r.srcT)
      const entrando = entrou(r.uid, r)
      if (!entrando && !(x >= s && x < s + r.dur)) continue
      if (!entrando) this.desenhar(c, r, x - s, Q)
      this.vis.push({ m: r, tipo: 'rasc', t: x - s })
    }
    // (a agulha saiu de cima dele)
    if (escrevendo && !sob.has(escrevendo)) fecharTexto()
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
      '<button type="button" data-g="texto" title="Escrever direto na prévia (ou clique no texto)">Trocar texto</button>' +
      '<button type="button" data-g="reset" title="Volta à posição e ao tamanho originais">Restaurar</button>' +
      '<button type="button" data-g="x" title="Fechar" aria-label="Fechar">✕</button></div>' +
      '<i class="gh nw"></i><i class="gh ne"></i><i class="gh sw"></i><i class="gh se"></i></div>'
    this.box.appendChild(g)
    const box = g.querySelector<HTMLElement>('.gbox')!
    box.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return
      const alvo = e.target as HTMLElement
      e.stopPropagation()
      e.preventDefault()
      this.engole = true
      // os botões agem no clique (mouse ou teclado)
      if (alvo.closest('button[data-g]')) return
      const canto = alvo.closest<HTMLElement>('.gh')
      this.pegar(e, canto, canto ? undefined : this.textoEm(this.doGizmo(), e)?.id)
    })
    box.addEventListener('click', (e) => {
      const bt = (e.target as HTMLElement).closest<HTMLElement>('button[data-g]')
      if (!bt) return
      e.stopPropagation()
      if (bt.dataset.g === 'x') this.fecharGizmo()
      else if (bt.dataset.g === 'reset') this.aplicarXf(null)
      else this.primeiroTexto()
    })
    this.giz = g
    return g
  }
  /** O motion do gizmo, entre os que estão na tela. */
  private doGizmo(): Visivel | null {
    const g = useMotion.getState().giz
    return g?.tipo === 'mo' ? (this.vis.find((v) => v.m.id === g.id) ?? null) : null
  }
  private primeiroTexto() {
    const v = this.doGizmo()
    if (!v?.m.id) return
    const { campos, lugares } = textosParados(v.m, quadroAgora())
    const c = campos.find((x) => lugares.some((l) => l.id === x.id)) ?? campos[0]
    if (c) abrirTexto({ k: 'motion', id: v.m.id }, c.id)
  }
  /** O texto deste motion que está sob o mouse: só no já escolhido (o primeiro clique escolhe, o seguinte escreve). */
  private textoEm(v: Visivel | null, e: MouseEvent) {
    if (v?.tipo !== 'mo' || useMotion.getState().sel !== v.m.id) return null
    const p = this.ponto(e)
    return textoSob(textosDoMotion(v.m, v.t, quadroAgora()), p.x, p.y)
  }
  /** Segura o motion do gizmo, ou um canto dele: arrastando, ele anda (ou muda de tamanho); solto sem arrastar, abre este texto dele. */
  private pegar(e: PointerEvent, h: HTMLElement | null, texto?: string) {
    const m = this.objGizmo()
    if (!m) return
    const Q = quadroAgora()
    const bx = moBoxTela(m, Q)
    const xf = moXfEf(m, Q) || { x: 0, y: 0, s: 1 }
    const p0 = this.ponto(e)
    let anc: { x: number; y: number } | null = null
    let canto = { x: 0, y: 0 }
    if (h) {
      const c = h.classList
      const dx = c.contains('nw') || c.contains('sw')
      const dy = c.contains('nw') || c.contains('ne')
      anc = { x: dx ? bx.x1 : bx.x0, y: dy ? bx.y1 : bx.y0 }
      canto = { x: dx ? bx.b.x1 : bx.b.x0, y: dy ? bx.b.y1 : bx.b.y0 }
    }
    let mexeu = false
    this.segura = true
    this.contorno.mostrar(null, this.area())
    const mover = (ev: PointerEvent) => {
      if (!mexeu && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < ARRASTA) return
      mexeu = true
      const p = this.ponto(ev)
      if (!anc) return this.aplicarXf({ x: xf.x + p.x - p0.x, y: xf.y + p.y - p0.y, s: xf.s })
      const s = Math.min(3, Math.max(0.25, (xf.s * Math.hypot(p.x - anc.x, p.y - anc.y)) / (Math.hypot(p0.x - anc.x, p0.y - anc.y) || 1)))
      this.aplicarXf({ x: anc.x - canto.x * s, y: anc.y - canto.y * s, s })
    }
    const fim = (ev: PointerEvent) => {
      removeEventListener('pointermove', mover)
      removeEventListener('pointerup', fim)
      removeEventListener('pointercancel', fim)
      this.segura = false
      const g = useMotion.getState().giz
      if (mexeu && g?.tipo === 'tpl') salvarXfTpl()
      else if (!mexeu && texto && ev.type === 'pointerup' && g?.tipo === 'mo') abrirTexto({ k: 'motion', id: g.id }, texto)
    }
    addEventListener('pointermove', mover)
    addEventListener('pointerup', fim)
    addEventListener('pointercancel', fim)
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
    // (escrevendo, a moldura não cobre o texto)
    const m = motionAberto() ? null : this.objGizmo()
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
    tag.querySelector<HTMLElement>('[data-g=texto]')!.hidden = useMotion.getState().giz?.tipo !== 'mo'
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

  /** Clique no preview: em cima de um motion abre o gizmo (e não dá play) e já dá para arrastar; no já escolhido, abre o texto; fora dele, fecha. */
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
        // (tocando, ele sairia da tela com os ajustes abertos)
        const p = previaAtual.p
        if (p && (!p.paused || p.tocando)) p.pause()
        if (v.tipo === 'rasc') {
          useMotion.setState({ giz: null, sel: null, pedFoco: v.m.uid, marcando: null, prevTpl: null })
          return abrirControle()
        }
        const texto = this.textoEm(v, e)?.id
        const { id } = v.m
        // (um momento de impacto ocupa a tela toda: não há o que mover, só o escolhe)
        const cena = MO_TPL[v.m.tpl].cena
        if (cena) useMotion.setState({ giz: null, ...(id && { sel: id }) })
        else if (v.tipo === 'tpl') useMotion.setState({ giz: { tipo: 'tpl', tpl: v.m.tpl } })
        else if (id) useMotion.setState({ giz: { tipo: 'mo', id }, sel: id })
        if (id) abrirControle()
        this.pintarGizmo()
        if (!cena) this.pegar(e, null, texto)
        else if (id && texto) {
          const solta = (ev: PointerEvent) => {
            removeEventListener('pointerup', solta)
            removeEventListener('pointercancel', solta)
            if (ev.type === 'pointerup' && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < ARRASTA * 2) abrirTexto({ k: 'motion', id }, texto)
          }
          addEventListener('pointerup', solta)
          addEventListener('pointercancel', solta)
        }
      } else if (useMotion.getState().giz) {
        // (só com a moldura à vista: o de um motion que já saiu da tela não come o clique em outra coisa)
        if (this.objGizmo()) {
          this.engole = true
          e.stopPropagation()
          e.preventDefault()
        }
        this.fecharGizmo()
      }
    }
    // (vale até o próximo aperto do mouse: os dois cliques seguidos num motion também são dele)
    const engolir = (e: Event) => {
      if (!this.engole || (e.type === 'click' && !(e as MouseEvent).detail)) return
      // dentro do gizmo o clique segue até os botões dele
      if (e.type !== 'dblclick' && (e.target as HTMLElement).closest('.mogiz')) return
      e.stopPropagation()
      e.preventDefault()
    }
    const mexe = (e: PointerEvent) => {
      if (this.segura) return
      const v = this.acerta(e)
      box.classList.toggle('mo-hover', !!v)
      const p = previaAtual.p
      const naMao = v && !(e.target as HTMLElement).closest('.gh,.gtag') && !(p && (!p.paused || p.tocando)) && !useTextoNaTela.getState().aberto
      this.contorno.mostrar(naMao ? this.textoEm(v, e) : null, this.area())
    }
    const saiu = () => this.contorno.mostrar(null, this.area())
    box.addEventListener('pointerdown', down, true)
    for (const t of ['click', 'dblclick', 'mouseup']) box.addEventListener(t, engolir, true)
    box.addEventListener('pointermove', mexe)
    box.addEventListener('pointerleave', saiu)
    return () => {
      box.removeEventListener('pointerdown', down, true)
      for (const t of ['click', 'dblclick', 'mouseup']) box.removeEventListener(t, engolir, true)
      box.removeEventListener('pointermove', mexe)
      box.removeEventListener('pointerleave', saiu)
    }
  }
}
