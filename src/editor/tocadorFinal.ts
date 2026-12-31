// A prévia do vídeo pronto (Finalização), só para assistir. Junta as peças da prévia das etapas: o vídeo decupado com o som (previa.ts), as
// mídias (sobreposicao.ts) e a abertura (vinhetaPrevia.ts); num canvas por cima, os motions, a legenda e o gancho, desenhados como saem na
// exportação (cenaFinal.ts).
import { CAMADAS_MAX } from '../core/inserts'
import { ed2src, src2ed } from '../core/trechos'
import { daVinheta } from '../core/vinheta'
import type { CenaPronta, MidiasNaCena } from './cenaFinal'
import { MO_TPL } from '../core/motion'
import type { AlvoGrafico } from './graficosClipe'
import { cenasAntes, moDesenha, poseCena } from './motionDesenho'
import { useMotion } from './motionEstado'
import { areaPrevia, poseNaCaixa } from './motionPrevia'
import { moSomParar, moSomPreview } from './motionSom'
import { Previa, previaAtual, type Quadro } from './previa'
import { Sobreposicao } from './sobreposicao'
import { tamanhoDe } from './tamanhoCaixa'
import { VinhetaPrevia } from './vinhetaPrevia'

const FPS = 30000 / 1001

/** A legenda ou a frase do alto na mão da pessoa: o desenho pronto, com o ponto `de` levado para (x, y) e s vezes maior (px do vídeo). */
export interface Vivo {
  a: AlvoGrafico
  de: { x: number; y: number }
  x: number
  y: number
  s: number
}

export class TocadorFinal {
  /** Vale até a cena ser refeita com o lugar novo. */
  vivo: Vivo | null = null
  /** Depois de cada quadro. */
  aoPintar: (() => void) | null = null
  /** A cena foi refeita e já está aqui. */
  aoTrocar: (() => void) | null = null
  private p: Previa
  private box: HTMLElement
  private cv = document.createElement('canvas')
  private cena: CenaPronta
  private midias: MidiasNaCena
  private camadas: Sobreposicao[]
  private rabos: Sobreposicao[]
  private vin: VinhetaPrevia | null
  /** A prévia de quem este tomou o lugar. */
  private antes: Previa | null
  /** O que o canvas mostra agora: igual, não desenha de novo. */
  private feito = ''
  private aoAndar: (x: number, tocando: boolean) => void

  constructor(box: HTMLElement, cena: CenaPronta, midias: MidiasNaCena, aoAndar: (x: number, tocando: boolean) => void) {
    this.box = box
    this.cena = cena
    this.midias = midias
    this.aoAndar = aoAndar
    this.antes = previaAtual.p
    this.antes?.pause()
    const janela = cena.enqEm ? { Q: cena.Q, enq: (k: number, T: number) => this.cena.enqEm!(k, src2ed(this.cena.ranges, this.cena.edDur, T)) } : null
    this.p = new Previa(box, cena.fontes, this.quadro, janela)
    this.camadas = Array.from({ length: CAMADAS_MAX }, (_, c) => new Sobreposicao(box, c))
    this.rabos = Array.from({ length: CAMADAS_MAX }, (_, c) => new Sobreposicao(box, c - 0.5, true))
    this.vin = cena.ranges.some(daVinheta) ? new VinhetaPrevia(box) : null
    this.cv.className = 'moov'
    this.cv.setAttribute('aria-hidden', 'true')
    box.append(this.cv)
    this.p.setRanges(cena.ranges, cena.edDur, cena.fontes)
    previaAtual.p = this.p
  }

  destruir() {
    this.p.destruir()
    for (const s of [...this.camadas, ...this.rabos]) s.destruir()
    this.vin?.destruir()
    this.cv.remove()
    moSomParar()
    if (previaAtual.p === this.p) previaAtual.p = this.antes
  }

  /** O vídeo mudou (a legenda, um motion, o rosto que foi achado): segue de onde estava. */
  trocar(cena: CenaPronta, midias: MidiasNaCena) {
    const mudouTempo = cena.ranges !== this.cena.ranges
    const mudouEnq = cena.fontes !== this.cena.fontes
    this.cena = cena
    this.midias = midias
    this.feito = ''
    this.vivo = null
    if (mudouTempo) this.p.setRanges(cena.ranges, cena.edDur, cena.fontes)
    if (mudouEnq) this.p.aplicarEnquadramento(cena.fontes)
    this.aoTrocar?.()
  }

  get dur() {
    return this.cena.edDur
  }
  get x() {
    return src2ed(this.cena.ranges, this.cena.edDur, this.p.currentTime)
  }
  /** O quadro da vez. */
  get q() {
    return this.quadroEm(this.x)
  }
  get video() {
    return this.p.el
  }
  get toca() {
    return !this.p.paused || this.p.tocando
  }
  get cenaAgora() {
    return this.cena
  }
  /** Um gráfico dela mudou de lugar: o próximo quadro já mostra. */
  repintar() {
    this.feito = ''
  }
  quadroEm(x: number) {
    return Math.max(0, Math.min(Math.round(this.cena.edDur * FPS) - 1, Math.round(x * FPS)))
  }
  irPara(x: number) {
    this.p.irPara(ed2src(this.cena.ranges, Math.max(0, Math.min(this.cena.edDur - 0.02, x))))
  }
  alternar() {
    this.p.alternar()
  }
  tocar() {
    this.p.tocar()
  }
  doComeco() {
    this.p.doComeco()
  }
  pausar() {
    this.p.pause()
  }

  private quadro = ({ t, tocando }: Quadro) => {
    const { ranges, edDur, Q, motions } = this.cena
    const x = src2ed(ranges, edDur, t)
    // (num momento de impacto, quem aparece é a pessoa: as mídias saem da frente dela)
    const impacto = motions.some(({ m, inicio }) => MO_TPL[m.tpl].cena && x >= inicio && x < inicio + m.dur)
    this.camadas.forEach((s, k) => {
      const m = !impacto && this.midias.camadas[k]?.find(({ rg: [a, b] }) => x >= a && x < b)
      // (sem dizer de que fala é: aqui nada se arrasta)
      s.pintar(x, tocando, m ? { v: m.v, rg: m.rg } : null)
    })
    this.rabos.forEach((s, k) => {
      const r = (!impacto && this.midias.rabos[k]?.find((y) => x >= y.de && x < y.rg[1])) || null
      s.pintar(x, tocando, r, r && x < r.ate ? 0 : 1)
    })
    this.pintar(x)
    this.aoPintar?.()
    this.vin?.pintar(ranges, edDur, x, tocando, false, this.cena.vinhetas)
    moSomPreview(tocando, useMotion.getState().somOn, x, motions.map(({ id, m, inicio }) => ({ chave: id, m, s: inicio })), Q)
    this.aoAndar(x, tocando)
  }

  private pintar(x: number) {
    const { Q, motions, legenda, gancho } = this.cena
    const caixa = tamanhoDe(this.box)
    if (!caixa.w || !caixa.h) return
    const dpr = Math.min(devicePixelRatio || 1, Q.w / caixa.w)
    const [W, H] = [Math.round(caixa.w * dpr), Math.round(caixa.h * dpr)]
    if (this.cv.width !== W || this.cv.height !== H) {
      this.cv.width = W
      this.cv.height = H
      this.feito = ''
    }
    const q = this.quadroEm(x)
    if (this.feito === String(q)) return
    this.feito = String(q)
    const c = this.cv.getContext('2d')!
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, W, H)
    c.setTransform(W / Q.w, 0, 0, H / Q.h, 0, 0)
    let pose: ReturnType<typeof poseCena> = null
    for (const { m, inicio } of cenasAntes(motions, (y) => y.m.tpl)) {
      if (x < inicio || x >= inicio + m.dur) continue
      pose = poseCena(m, x - inicio, Q) ?? pose
      moDesenha(c, m, x - inicio, Q)
    }
    this.p.posar(poseNaCaixa(pose, areaPrevia(caixa, Q)))
    this.levado(c, 'legenda', () => legenda?.pintar(c, q))
    this.levado(c, 'gancho', () => gancho?.pintar(c, x))
  }
  private levado(c: CanvasRenderingContext2D, a: AlvoGrafico, pinta: () => void) {
    const v = this.vivo
    if (v?.a !== a) return pinta()
    c.save()
    c.translate(v.x, v.y)
    c.scale(v.s, v.s)
    c.translate(-v.de.x, -v.de.y)
    pinta()
    c.restore()
  }
}
