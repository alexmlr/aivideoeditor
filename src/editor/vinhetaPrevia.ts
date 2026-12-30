// A abertura e o encerramento na prévia: por cima de tudo (mídias, motions e legenda), para a passagem revelar o vídeo pronto.
// Um modelo é desenhado num canvas, a cada quadro; o arquivo da pessoa toca num <video> ou aparece num <img>. O som dela sai pelo
// mesmo caminho da trilha e dos efeitos (sonsPrevia.ts): o <video> daqui é sempre mudo.
import type { Intervalo } from '../core/tipos'
import { COR_PASSA, pinturaEm, ZOOM_IMAGEM, type LadoVinheta, type MidiaVinheta, type Vinheta } from '../core/vinheta'
import { useEditor } from './store'
import { tamanhoDe } from './tamanhoCaixa'
import { porVeloc, velocAgora } from './velocidade'
import { desenharVinheta, fontesDaVinheta, temDesenho, type ImagensModelo } from './vinhetaDesenho'

/** O canvas não passa disto na largura maior: a conta de cada quadro fica leve numa tela grande. */
const MAX_PX = 1600

const imagens = new Map<string, HTMLImageElement>()
/** A imagem de um endereço, já pedida (sem estar pronta, o desenho sai sem ela e se refaz no quadro seguinte). */
export function imagemDe(m?: MidiaVinheta): HTMLImageElement | null {
  if (!m) return null
  let im = imagens.get(m.url)
  if (!im) {
    im = new Image()
    im.src = m.url
    imagens.set(m.url, im)
  }
  return im
}
export const imagensDo = (v: Pick<Vinheta, 'modelo'>): ImagensModelo => ({ logo: imagemDe(v.modelo.logo), foto: imagemDe(v.modelo.foto) })
const chegou = (im: HTMLImageElement | null | undefined) => (im ? (im.complete && im.naturalWidth ? 2 : 1) : 0)

/** Uma vinheta na tela. */
class Tela {
  private ov = document.createElement('div')
  private cv: HTMLCanvasElement | null = null
  /** Onde o quadro é desenhado, fora da página: num canvas que está nela, cada troca de letra refaz os estilos da página inteira. */
  private folha = document.createElement('canvas')
  private midia: HTMLVideoElement | HTMLImageElement | null = null
  private url = ''
  /** O que o canvas mostra agora: igual, não precisa desenhar de novo. */
  private feito: unknown[] = []
  private lado: LadoVinheta
  constructor(box: HTMLElement, lado: LadoVinheta) {
    this.lado = lado
    this.ov.className = 'vinov'
    this.ov.dataset.lado = lado
    this.ov.hidden = true
    box.append(this.ov)
  }
  destruir() {
    this.soltarMidia()
    this.ov.remove()
  }
  private soltarMidia() {
    if (this.midia instanceof HTMLVideoElement) {
      this.midia.pause()
      this.midia.removeAttribute('src')
      this.midia.load()
    }
    this.midia?.remove()
    this.midia = null
    this.url = ''
  }
  esconder() {
    if (!this.ov.hidden) this.ov.hidden = true
    if (this.midia instanceof HTMLVideoElement && !this.midia.paused) this.midia.pause()
  }
  /** x = quanto da vinheta já passou (s). Longe dela (fora da tela), só deixa o primeiro quadro pronto. */
  pintar(v: Vinheta, x: number, p: { op: number; dx: number; z: number } | null, W: number, H: number, tocando: boolean) {
    const s = this.ov.style
    const fora = !p || p.op <= 0
    this.ov.hidden = fora
    if (!fora) {
      s.opacity = String(p.op)
      s.transform = p.dx || p.z !== 1 ? 'translateX(' + (p.dx * 100).toFixed(3) + '%) scale(' + p.z.toFixed(4) + ')' : ''
    }
    // durante a passagem, o clique é de quem está embaixo
    this.ov.classList.toggle('indo', !fora && (p.op < 1 || p.dx !== 0 || p.z !== 1))
    if (v.midia) this.pintarMidia(v, v.midia, x, fora, tocando)
    else this.soltarMidia()
    const desenha = temDesenho(v)
    if (desenha && !fora) this.desenhar(v, x, W, H)
    if (this.cv) this.cv.hidden = !desenha
  }
  /** O modelo inteiro ou, com um arquivo da pessoa, o título por cima dele. */
  private desenhar(v: Vinheta, x: number, W: number, H: number) {
    if (!this.cv) {
      this.cv = document.createElement('canvas')
      this.ov.append(this.cv)
      void fontesDaVinheta(v).then(() => (this.feito = []))
    }
    const k = Math.min(devicePixelRatio || 1, MAX_PX / Math.max(W, H))
    const w = Math.max(2, Math.round(W * k))
    const h = Math.max(2, Math.round(H * k))
    const img = imagensDo(v)
    const agora = [v.modelo, !!v.midia, Math.round(x * 1000), v.dur, w, h, chegou(img.logo), chegou(img.foto)]
    if (agora.every((y, i) => y === this.feito[i])) return
    if (this.feito[0] !== v.modelo || this.feito[1] !== !!v.midia) void fontesDaVinheta(v).then(() => (this.feito = []))
    this.feito = agora
    for (const cv of [this.cv, this.folha])
      if (cv.width !== w || cv.height !== h) {
        cv.width = w
        cv.height = h
      }
    const c = this.folha.getContext('2d')!
    if (v.midia) c.clearRect(0, 0, w, h)
    desenharVinheta(c, w, h, x, v, img)
    const tela = this.cv.getContext('2d')!
    tela.globalCompositeOperation = 'copy'
    tela.drawImage(this.folha, 0, 0)
  }
  private pintarMidia(v: Vinheta, m: MidiaVinheta, x: number, fora: boolean, tocando: boolean) {
    if (this.url !== m.url || !this.midia) {
      this.soltarMidia()
      const el = document.createElement(m.video ? 'video' : 'img')
      if (el instanceof HTMLVideoElement) {
        el.muted = true
        el.playsInline = true
        el.preload = 'auto'
        // (até o primeiro quadro chegar, a miniatura no lugar do preto; no começo, ela seria um quadro de mais para a frente)
        if (m.thumb && x > 0.2) el.poster = m.thumb
      } else el.alt = ''
      el.draggable = false
      el.src = m.url
      this.ov.prepend(el)
      this.midia = el
      this.url = m.url
    }
    const el = this.midia
    if (el instanceof HTMLImageElement) {
      el.style.transform = m.zoom === false ? '' : 'scale(' + (1 + ZOOM_IMAGEM * Math.max(0, Math.min(1, x / v.dur))).toFixed(4) + ')'
      return
    }
    // o vídeo acompanha a agulha; antes de a vinheta chegar, espera parado no primeiro quadro dela
    const ritmo = velocAgora()
    porVeloc(el, ritmo)
    const d = el.duration
    const alvo = Math.max(0, (m.mi ?? 0) + (fora ? (this.lado === 'abre' && x > 0 ? 0 : Math.max(0, Math.min(x, 0))) : x))
    const ate = isFinite(d) && d > 0 ? Math.min(alvo, d - 0.05) : alvo
    const anda = tocando && !fora && alvo < (isFinite(d) && d > 0 ? d - 0.06 : Infinity)
    if (el.readyState >= 1 && !el.seeking && Math.abs(el.currentTime - ate) > (anda ? 0.25 * Math.max(1, ritmo) : 0.03)) el.currentTime = ate
    if (anda) {
      if (el.paused) el.play().catch(() => {})
    } else if (!el.paused) el.pause()
  }
}

export class VinhetaPrevia {
  private box: HTMLElement
  private telas = new Map<LadoVinheta, Tela>()
  private capa: HTMLDivElement | null = null
  constructor(box: HTMLElement) {
    this.box = box
  }
  destruir() {
    this.telas.forEach((t) => t.destruir())
    this.telas.clear()
    this.capa?.remove()
    this.capa = null
  }
  /** x = a agulha no vídeo editado (s). `some`: ouvindo uma fala cortada, que não é do vídeo editado. `vinhetas`: no vídeo pronto, as do idioma dele. */
  pintar(ranges: Intervalo[], edDur: number, x: number, tocando: boolean, some = false, vinhetas = useEditor.getState().vinhetas) {
    let cor = ''
    let quanto = 0
    for (const lado of ['abre', 'fecha'] as const) {
      const r = ranges.find((y) => y.vazio === lado)
      const v = r && vinhetas.find((y) => y.lado === lado)
      let t = this.telas.get(lado)
      if (!r || !v) {
        t?.destruir()
        this.telas.delete(lado)
        continue
      }
      if (!t) this.telas.set(lado, (t = new Tela(this.box, lado)))
      const p = some ? null : pinturaEm(r, edDur, v.passa, x)
      const caixa = tamanhoDe(this.box)
      t.pintar(v, Math.min(v.dur, x - r.acc), p, caixa.w || 16, caixa.h || 9, tocando)
      if (p && p.capa > quanto) {
        quanto = p.capa
        cor = COR_PASSA[v.passa.tipo] ?? ''
      }
    }
    if (!quanto && !this.capa) return
    if (!this.capa) {
      this.capa = document.createElement('div')
      this.capa.className = 'vincapa'
    }
    if (!this.capa.isConnected || this.box.lastElementChild !== this.capa) this.box.append(this.capa)
    this.capa.style.background = cor
    this.capa.style.opacity = String(quanto)
    this.capa.hidden = !quanto
  }
}
