// A prévia do vídeo pronto (Finalização), só para assistir. Junta as peças da prévia das etapas: o vídeo decupado com o som (previa.ts), as
// mídias (sobreposicao.ts) e a abertura (vinhetaPrevia.ts); num canvas por cima, os motions, a legenda e o gancho, desenhados como saem na
// exportação (cenaFinal.ts).
import { CAMADAS_MAX } from '../core/inserts'
import { ed2src, src2ed } from '../core/trechos'
import { daVinheta } from '../core/vinheta'
import type { CenaPronta, MidiasNaCena } from './cenaFinal'
import { MO_TPL } from '../core/motion'
import { cenasAntes, moDesenha, poseCena } from './motionDesenho'
import { useMotion } from './motionEstado'
import { areaPrevia, poseNaCaixa } from './motionPrevia'
import { moSomParar, moSomPreview } from './motionSom'
import { Previa, previaAtual, type Quadro } from './previa'
import { Sobreposicao } from './sobreposicao'
import { tamanhoDe } from './tamanhoCaixa'
import { VinhetaPrevia } from './vinhetaPrevia'

const FPS = 30000 / 1001

export class TocadorFinal {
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
    if (mudouTempo) this.p.setRanges(cena.ranges, cena.edDur, cena.fontes)
    if (mudouEnq) this.p.aplicarEnquadramento(cena.fontes)
  }

  get dur() {
    return this.cena.edDur
  }
  get x() {
    return src2ed(this.cena.ranges, this.cena.edDur, this.p.currentTime)
  }
  get video() {
    return this.p.el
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
    this.vin?.pintar(ranges, edDur, x, tocando, false, this.cena.vinhetas)
    moSomPreview(tocando, useMotion.getState().somOn, x, motions.map(({ id, m, inicio }) => ({ chave: id, m, s: inicio })), Q)
    this.aoAndar(x, tocando)
  }

  private pintar(x: number) {
    const { edDur, Q, motions, legenda, gancho } = this.cena
    const caixa = tamanhoDe(this.box)
    if (!caixa.w || !caixa.h) return
    const dpr = Math.min(devicePixelRatio || 1, Q.w / caixa.w)
    const [W, H] = [Math.round(caixa.w * dpr), Math.round(caixa.h * dpr)]
    if (this.cv.width !== W || this.cv.height !== H) {
      this.cv.width = W
      this.cv.height = H
      this.feito = ''
    }
    const q = Math.max(0, Math.min(Math.round(edDur * FPS) - 1, Math.round(x * FPS)))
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
    legenda?.pintar(c, q)
    gancho?.pintar(c, x)
  }
}
