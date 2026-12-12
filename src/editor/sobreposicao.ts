// Inserts na prévia (pintaInsert e ytPintaInsert do protótipo): enquanto a agulha está no trecho de um insert, ele
// aparece por cima do apresentador, sincronizado com a prévia. Vídeo do banco ou enviado (mudo) num <video>; imagem
// num <img>; YouTube no player oficial (IFrame API, youtube-nocookie), mudo e sem controles.
import type { HitPixabay, HitYoutube } from '../core/inserts'
import { hitAtual, ytInicio, type Insert } from './buscaInserts'
import { enqEstilo } from './enquadramento'
import { alfaTransicao } from './Transicoes'

interface YTPlayer {
  mute(): void
  playVideo(): void
  pauseVideo(): void
  seekTo(s: number, permitir: boolean): void
  cueVideoById(o: { videoId: string; startSeconds: number }): void
  getCurrentTime(): number
  getPlayerState(): number
  destroy(): void
}
declare global {
  interface Window {
    YT?: { Player: new (el: HTMLElement, o: unknown) => YTPlayer }
    onYouTubeIframeAPIReady?: () => void
  }
}

let ytApi: Promise<void> | null = null
function carregarApiYoutube(): Promise<void> {
  if (ytApi) return ytApi
  ytApi = new Promise((ok) => {
    if (window.YT && window.YT.Player) return ok()
    const ant = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      try {
        ant?.()
      } catch {
        /* nada */
      }
      ok()
    }
    const s = document.createElement('script')
    s.src = 'https://www.youtube.com/iframe_api'
    document.head.appendChild(s)
  })
  return ytApi
}

export class Sobreposicao {
  private box: HTMLElement
  private alternar: () => void
  private ov: HTMLDivElement | null = null
  private yo: HTMLDivElement | null = null
  private yp: YTPlayer | null = null
  private ypId: string | null = null
  private ypPronto = false
  private ultSeek = 0
  private vivo = true

  /** Camada dos inserts que esta sobreposição mostra (0 embaixo; as de cima ficam na frente). */
  private camada: number

  constructor(box: HTMLElement, alternar: () => void, camada = 0) {
    this.box = box
    this.alternar = alternar
    this.camada = camada
  }

  /** Põe a sobreposição na caixa da prévia na ordem das camadas (a de cima depois, na frente). */
  private por(el: HTMLElement) {
    el.dataset.camada = String(this.camada)
    if (this.camada > 0) el.classList.add('sup')
    const depois = [...this.box.querySelectorAll<HTMLElement>(':scope > .insov, :scope > .ytov')].find((x) => Number(x.dataset.camada || 0) > this.camada)
    this.box.insertBefore(el, depois || null)
  }

  destruir() {
    this.vivo = false
    try {
      this.yp?.destroy()
    } catch {
      /* nada */
    }
    this.ov?.remove()
    this.yo?.remove()
  }

  /** Ponto do vídeo do YouTube que está na tela agora (para o "usar ponto do preview"). */
  ytAgora(): number | null {
    if (!this.yp || !this.ypPronto || this.yo?.hidden) return null
    try {
      return this.yp.getCurrentTime()
    } catch {
      return null
    }
  }

  private esconderYt() {
    const o = this.yo
    if (!o || o.hidden) return
    o.hidden = true
    if (this.yp && this.ypPronto)
      try {
        this.yp.pauseVideo()
      } catch {
        /* nada */
      }
  }

  /** t = tempo T da agulha; achou = insert sob a agulha (v e o trecho dele) ou null. */
  pintar(t: number, tocando: boolean, achou: { v: Insert; rg: [number, number] } | null, paraEd?: (x: number) => number) {
    let ov = this.ov
    if (achou && achou.v.kind === 'yt') {
      if (ov) ov.hidden = true
      this.pintarYt(achou.v, t, achou.rg, tocando)
      if (this.yo) this.yo.style.opacity = String(alfaTransicao(achou.v, t, achou.rg, paraEd))
      return
    }
    this.esconderYt()
    let src: string | null = null
    let img = false
    if (achou) {
      const v = achou.v
      if (v.kind === 'stock') {
        const h = hitAtual<HitPixabay>(v)
        if (h) src = h.small || h.tiny || null
      } else if (v.kind === 'up') {
        src = v.url || v.thumb || null
        img = !v.isVideo || !v.url
      }
    }
    if (!src) {
      if (ov) ov.hidden = true
      return
    }
    if (!ov) {
      ov = document.createElement('div')
      ov.className = 'insov'
      ov.onclick = () => this.alternar()
      this.por(ov)
      this.ov = ov
    }
    if (ov.dataset.src !== src) {
      ov.dataset.src = src
      const m = document.createElement(img ? 'img' : 'video')
      if (m instanceof HTMLVideoElement) {
        m.muted = true
        m.playsInline = true
        m.preload = 'auto'
      } else m.alt = ''
      m.src = src
      // a mídia nova entra por baixo da anterior e só a substitui quando tiver imagem (ver abaixo)
      ov.prepend(m)
    }
    // A mídia da vez é a 1ª. Enquanto ela não tem imagem, a anterior continua na tela; sem anterior, a sobreposição
    // fica escondida e aparece o apresentador. Mostrar antes disso pintava o fundo preto da sobreposição (piscava).
    const atual = ov.firstElementChild as HTMLVideoElement | HTMLImageElement | null
    if (!atual) return
    const temImagem =
      atual instanceof HTMLVideoElement ? atual.readyState >= 2 && !atual.seeking : atual.complete && atual.naturalWidth > 0
    if (temImagem) {
      while (ov.childElementCount > 1) ov.lastElementChild!.remove()
      ov.hidden = false
    } else if (ov.childElementCount < 2) ov.hidden = true
    // transição de entrada/saída: a mídia aparece e some aos poucos por cima do apresentador
    ov.style.opacity = achou ? String(alfaTransicao(achou.v, t, achou.rg, paraEd)) : '1'
    // enquadramento da mídia (zoom e posição no quadro); sem ele, o CSS padrão (preenche o quadro)
    const v = achou?.v
    const chave = v && v.enq ? [v.enq.z, v.enq.ox, v.enq.oy, v.w, v.h, this.box.clientWidth, this.box.clientHeight].join(',') : ''
    if (atual.dataset.enq !== chave) {
      atual.dataset.enq = chave
      atual.removeAttribute('style')
      if (v && v.enq) Object.assign(atual.style, enqEstilo(v.enq, v.w, v.h, this.box.clientWidth || 16, this.box.clientHeight || 9))
    }
    const iv = atual instanceof HTMLVideoElement ? atual : null
    if (iv && achou) {
      const want = Math.max(0, t - achou.rg[0])
      const d = iv.duration
      const alvo = isFinite(d) && d > 0 ? Math.min(want, d - 0.05) : want
      if (iv.readyState >= 1 && Math.abs(iv.currentTime - alvo) > (tocando ? 0.3 : 0.04)) iv.currentTime = alvo
      if (!tocando) {
        if (!iv.paused) iv.pause()
      } else if (iv.paused) iv.play().catch(() => {})
    }
  }

  private pintarYt(v: Insert, t: number, rg: [number, number], tocando: boolean) {
    const h = hitAtual<HitYoutube>(v)
    if (!h) {
      this.esconderYt()
      return
    }
    let o = this.yo
    if (!o || !o.isConnected) {
      o = document.createElement('div')
      o.className = 'ytov'
      const caixa = document.createElement('div')
      caixa.className = 'ytbox'
      const clique = document.createElement('div')
      clique.className = 'ytclick'
      clique.onclick = () => this.alternar()
      o.append(caixa, clique)
      this.por(o)
      this.yo = o
      this.yp = null
      this.ypId = null
      this.ypPronto = false
    }
    o.hidden = false
    const alvo = ytInicio(v) + Math.max(0, t - rg[0])
    if (!this.yp) {
      if (this.ypId) return // o player está sendo criado
      this.ypId = h.id
      const caixa = o.querySelector<HTMLElement>('.ytbox')!
      carregarApiYoutube().then(() => {
        if (this.yp || !this.vivo || !caixa.isConnected) return
        this.yp = new window.YT!.Player(caixa, {
          videoId: h.id,
          host: 'https://www.youtube-nocookie.com',
          playerVars: { controls: 0, disablekb: 1, modestbranding: 1, rel: 0, playsinline: 1, mute: 1, start: Math.floor(alvo), origin: location.origin },
          events: {
            onReady: () => {
              this.ypPronto = true
              try {
                this.yp?.mute()
              } catch {
                /* nada */
              }
            },
          },
        })
      })
      return
    }
    if (!this.ypPronto) return
    const p = this.yp
    try {
      if (this.ypId !== h.id) {
        this.ypId = h.id
        p.cueVideoById({ videoId: h.id, startSeconds: alvo })
        this.ultSeek = performance.now()
        return
      }
      const agora = performance.now()
      const cur = p.getCurrentTime()
      const st = p.getPlayerState()
      if (!tocando) {
        if (st === 1) p.pauseVideo()
        if (Math.abs(cur - alvo) > 0.15 && agora - this.ultSeek > 250) {
          p.seekTo(alvo, true)
          this.ultSeek = agora
        }
      } else {
        if (st !== 1 && st !== 3) p.playVideo()
        if (Math.abs(cur - alvo) > 0.6 && agora - this.ultSeek > 600) {
          p.seekTo(alvo, true)
          this.ultSeek = agora
        }
      }
    } catch {
      /* player ainda não respondeu */
    }
  }
}

/** A sobreposição da prévia aberta (o "usar ponto do preview" lê o tempo do player do YouTube). */
export const sobreposicaoAtual: { s: Sobreposicao | null } = { s: null }
