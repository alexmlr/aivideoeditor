// Inserts na prévia (pintaInsert e ytPintaInsert do protótipo): enquanto a agulha está no trecho de um insert, ele
// aparece por cima do apresentador, sincronizado com a prévia. Vídeo do banco ou enviado (mudo) num <video>; imagem
// num <img>; YouTube no player oficial (IFrame API, youtube-nocookie), mudo e sem controles.
import type { HitPixabay, HitYoutube } from '../core/inserts'
import { hitAtual, ytInicio, type Insert } from './buscaInserts'
import { enqEstilo, type EnqMidia } from './enquadramento'

/** O retângulo da mídia na tela sem a parte recortada. */
function semRecorte(r: DOMRect, c?: number[]) {
  if (!c) return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }
  return { left: r.left + r.width * c[0], top: r.top + r.height * c[1], right: r.right - r.width * c[2], bottom: r.bottom - r.height * c[3] }
}
const chaveEnq = (e: EnqMidia) => [e.z, e.ox, e.oy, e.c ? e.c.join('/') : ''].join(',')
import { alfaTransicao, deslocTransicao } from './Transicoes'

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
  private ov: HTMLDivElement | null = null
  private yo: HTMLDivElement | null = null
  private yp: YTPlayer | null = null
  private ypId: string | null = null
  private ypPronto = false
  private ultSeek = 0
  private vivo = true

  /** Camada dos inserts que esta sobreposição mostra (0 embaixo; as de cima ficam na frente). */
  private camada: number
  /** O insert na tela agora (para arrastar a mídia na prévia). */
  private achou: { v: Insert; rg: [number, number]; uid?: number } | null = null
  /** Enquadramento provisório enquanto a mídia é arrastada na prévia (vale no lugar do v.enq). */
  private enqTemp: EnqMidia | null = null
  /** Insert selecionado na prévia (uid): ganha a moldura de seleção enquanto está na tela. */
  private selUid: number | null = null
  private moldura: HTMLDivElement | null = null

  constructor(box: HTMLElement, camada = 0) {
    this.box = box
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
    this.moldura?.remove()
  }

  /** Seleciona (uid) ou tira a seleção (null) da mídia desta camada na prévia. */
  selecionar(uid: number | null) {
    this.selUid = uid
    this.pintarMoldura()
  }

  /** Moldura fina em volta da mídia selecionada (do tamanho dela na tela; não engrossa com o zoom). */
  private pintarMoldura() {
    const a = this.achou
    const ov = this.ov
    const el = ov?.firstElementChild as HTMLElement | null
    const on = this.selUid != null && !!a && a.uid === this.selUid && !!ov && !ov.hidden && !!el
    if (!on) {
      if (this.moldura) this.moldura.hidden = true
      return
    }
    let m = this.moldura
    if (!m || !m.isConnected) {
      m = document.createElement('div')
      m.className = 'selmidia'
      // alças nos cantos: aumentar/diminuir a mídia; nos lados: recortar (só a enviada, que tem enquadramento)
      for (const k of ['nw', 'ne', 'sw', 'se', 'n', 's', 'w', 'e']) {
        const h = document.createElement('i')
        h.className = 'selalca a-' + k + (k.length === 1 ? ' lado' : '')
        h.title = k.length === 1 ? 'Recortar' : 'Tamanho'
        h.dataset.alca = k
        m.appendChild(h)
      }
      this.box.appendChild(m)
      this.moldura = m
    }
    // só a parte da mídia que aparece na prévia (a que passa da borda fica cortada; a moldura acompanha a borda)
    const r = semRecorte(el!.getBoundingClientRect(), (this.enqTemp || a!.v.enq)?.c)
    const b = this.box.getBoundingClientRect()
    const x0 = Math.max(r.left, b.left)
    const y0 = Math.max(r.top, b.top)
    const x1 = Math.min(r.right, b.right)
    const y1 = Math.min(r.bottom, b.bottom)
    m.hidden = x1 - x0 < 2 || y1 - y0 < 2
    m.classList.toggle('redim', a!.v.kind === 'up')
    // lado encostado na borda da prévia: a alça entra um pouco para não ser cortada
    m.classList.toggle('bl', x0 - b.left < 6)
    m.classList.toggle('bt', y0 - b.top < 6)
    m.classList.toggle('br', b.right - x1 < 6)
    m.classList.toggle('bb', b.bottom - y1 < 6)
    m.style.left = x0 - b.left + 'px'
    m.style.top = y0 - b.top + 'px'
    m.style.width = x1 - x0 + 'px'
    m.style.height = y1 - y0 + 'px'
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
  pintar(t: number, tocando: boolean, achou: { v: Insert; rg: [number, number]; uid?: number } | null, paraEd?: (x: number) => number) {
    this.achou = achou
    let ov = this.ov
    if (achou && achou.v.kind === 'yt') {
      if (ov) ov.hidden = true
      this.pintarYt(achou.v, t, achou.rg, tocando)
      if (this.yo) this.yo.style.opacity = String(alfaTransicao(achou.v, t, achou.rg, paraEd) * (achou.v.op ?? 1))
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
      // sem mídia na agulha: nenhum vídeo da camada fica tocando (nem com som)
      ov?.querySelectorAll('video').forEach((x) => {
        x.muted = true
        if (!x.paused) x.pause()
      })
      this.pintarMoldura()
      return
    }
    if (!ov) {
      ov = document.createElement('div')
      ov.className = 'insov'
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
      // sem o arrastar nativo do navegador (a imagem fantasma cancelava o arraste da mídia na prévia)
      m.draggable = false
      m.src = src
      // a mídia nova entra por baixo da anterior e só a substitui quando tiver imagem (ver abaixo)
      ov.prepend(m)
    }
    // A mídia da vez é a 1ª. Enquanto ela não tem imagem, a anterior continua na tela; sem anterior, a sobreposição
    // fica escondida e aparece o apresentador. Mostrar antes disso pintava o fundo preto da sobreposição (piscava).
    const atual = ov.firstElementChild as HTMLVideoElement | HTMLImageElement | null
    if (!atual) return
    // (um vídeo que já mostrou imagem continua na tela enquanto busca outro ponto: arrastando a agulha, a mídia de cima
    // não some e deixa aparecer o que está embaixo)
    if (atual instanceof HTMLVideoElement && atual.readyState >= 2 && !atual.seeking) atual.dataset.viu = '1'
    const temImagem =
      atual instanceof HTMLVideoElement ? atual.dataset.viu === '1' || (atual.readyState >= 2 && !atual.seeking) : atual.complete && atual.naturalWidth > 0
    if (temImagem) {
      while (ov.childElementCount > 1) ov.lastElementChild!.remove()
      ov.hidden = false
    } else if (ov.childElementCount < 2) ov.hidden = true
    // transição de entrada/saída: a mídia aparece e some aos poucos por cima do apresentador
    // (a opacidade escolhida multiplica; o clique na prévia olha só a da transição)
    const alfa = achou ? alfaTransicao(achou.v, t, achou.rg, paraEd) : 1
    ov.dataset.alfa = String(alfa)
    ov.style.opacity = String(alfa * (achou?.v.op ?? 1))
    // enquadramento da mídia (zoom e posição no quadro); sem ele, o CSS padrão (preenche o quadro)
    const v = achou?.v
    const enq0 = (v && this.enqTemp) || v?.enq
    // slide para a direita: o centro anda durante a transição
    const dx = v && achou ? deslocTransicao(v, t, achou.rg, paraEd, (this.box.clientWidth || 16) / (this.box.clientHeight || 9)) : 0
    const enq = dx ? { ...(enq0 || { z: 1, ox: 0, oy: 0 }), ox: (enq0?.ox || 0) + dx } : enq0
    const chave = v && enq ? [chaveEnq(enq), v.w, v.h, this.box.clientWidth, this.box.clientHeight].join(',') : ''
    if (atual.dataset.enq !== chave) {
      atual.dataset.enq = chave
      atual.removeAttribute('style')
      if (v && enq) Object.assign(atual.style, enqEstilo(enq, v.w, v.h, this.box.clientWidth || 16, this.box.clientHeight || 9))
    }
    ov.classList.toggle('arrastavel', !!v && v.kind === 'up' && achou?.uid != null)
    this.pintarMoldura()
    const iv = atual instanceof HTMLVideoElement ? atual : null
    // som: só o vídeo da vez, com o áudio ligado e tocando; os outros (a mídia anterior ainda na tela) ficam mudos
    ov.querySelectorAll('video').forEach((x) => {
      if (x !== iv || !achou) x.muted = true
    })
    if (iv && achou) {
      iv.muted = !(achou.v.aud && tocando)
      iv.volume = Math.max(0, Math.min(1, achou.v.vol ?? 1))
      const want = Math.max(0, (achou.v.mi || 0) + t - achou.rg[0])
      const d = iv.duration
      const alvo = isFinite(d) && d > 0 ? Math.min(want, d - 0.05) : want
      if (iv.readyState >= 1 && Math.abs(iv.currentTime - alvo) > (tocando ? 0.3 : 0.04)) iv.currentTime = alvo
      if (!tocando) {
        if (!iv.paused) iv.pause()
      } else if (iv.paused) iv.play().catch(() => {})
    }
  }

  /**
   * A mídia enviada desta camada sob o ponto (x, y) da tela, para arrastá-la na prévia; null se não há mídia ali, se
   * ela está escondida ou se não é uma mídia enviada (só elas têm enquadramento).
   */
  alvoArraste(x: number, y: number, qualquer = false): { uid: number; v: Insert } | null {
    const a = this.achou
    const ov = this.ov
    if (!a || a.uid == null || (qualquer ? a.v.kind === 'ap' : a.v.kind !== 'up') || !ov || ov.hidden || Number(ov.dataset.alfa ?? 1) < 0.05) return null
    const el = ov.firstElementChild as HTMLElement | null
    if (!el) return null
    const r = semRecorte(el.getBoundingClientRect(), (this.enqTemp || a.v.enq)?.c)
    const b = this.box.getBoundingClientRect()
    // só a parte da mídia que está dentro da prévia (e fora do recorte)
    if (x < Math.max(r.left, b.left) || x > Math.min(r.right, b.right) || y < Math.max(r.top, b.top) || y > Math.min(r.bottom, b.bottom)) return null
    return { uid: a.uid, v: a.v }
  }

  /** A mídia selecionada na tela (retângulo real, com o que passa da prévia), para as alças de tamanho. */
  midiaSelecionada(): { uid: number; v: Insert; r: DOMRect } | null {
    const a = this.achou
    const el = this.ov?.firstElementChild as HTMLElement | null
    if (!a || a.uid == null || a.uid !== this.selUid || !el || this.ov!.hidden) return null
    return { uid: a.uid, v: a.v, r: el.getBoundingClientRect() }
  }

  /** Enquadramento provisório durante o arraste (null volta ao do insert); já redesenha a mídia. */
  moverTemp(enq: EnqMidia | null) {
    this.enqTemp = enq
    const v = this.achou?.v
    const el = this.ov?.firstElementChild as HTMLElement | null
    if (!enq || !v || !el) return
    el.dataset.enq = [chaveEnq(enq), v.w, v.h, this.box.clientWidth, this.box.clientHeight].join(',')
    el.removeAttribute('style')
    Object.assign(el.style, enqEstilo(enq, v.w, v.h, this.box.clientWidth || 16, this.box.clientHeight || 9))
    this.pintarMoldura()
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
