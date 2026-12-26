// Inserts na prévia (pintaInsert e ytPintaInsert do protótipo): enquanto a agulha está no trecho de um insert, ele
// aparece por cima do apresentador, sincronizado com a prévia. Vídeo do banco ou enviado (mudo) num <video>; imagem
// num <img>; YouTube no player oficial (IFrame API, youtube-nocookie), mudo e sem controles.
import type { HitPixabay, HitYoutube } from '../core/inserts'
import { hitAtual, ytInicio, type Insert } from './buscaInserts'
import { enqEstilo, geoMidia, girarPonto, type EnqMidia } from './enquadramento'
const chaveEnq = (e: EnqMidia) => [e.z, e.ox, e.oy, e.c ? e.c.join('/') : '', e.r || 0].join(',')
// barra flutuante embaixo da mídia selecionada (Enquadramento, Duplicar, Remover e o menu ⋯)
const BARRA: [string, string, string][] = [
  ['enq', 'Enquadramento', "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M7 3v14h14M3 7h14v14\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>"],
  ['dup', 'Duplicar', "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"8\" y=\"8\" width=\"12\" height=\"12\" rx=\"2.5\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\"/><path d=\"M16 5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\"/></svg>"],
  ['rem', 'Remover (Delete)', "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M4 6.5h16M9.5 6.5V4.8c0-.7.6-1.3 1.3-1.3h2.4c.7 0 1.3.6 1.3 1.3v1.7M6.2 6.5l.8 12.2c.1 1 .9 1.8 1.9 1.8h6.2c1 0 1.8-.8 1.9-1.8l.8-12.2M10.2 10.5v6M13.8 10.5v6\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>"],
  ['mais', 'Mais opções', "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><circle cx=\"6\" cy=\"12\" r=\"1.9\" fill=\"currentColor\"/><circle cx=\"12\" cy=\"12\" r=\"1.9\" fill=\"currentColor\"/><circle cx=\"18\" cy=\"12\" r=\"1.9\" fill=\"currentColor\"/></svg>"],
]
const ICONE_GIRAR = "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M19 12a7 7 0 0 1-12.2 4.7M5 12a7 7 0 0 1 12.2-4.7\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\"/><path d=\"M17.6 3.6v3.8h-3.8M6.4 20.4v-3.8h3.8\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>"
import { tamanhoDe } from './tamanhoCaixa'
import { alfaTransicao, deslocTransicao, zoomAgora } from './Transicoes'
import { porVeloc, velocAgora } from './velocidade'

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
  private barra: HTMLDivElement | null = null
  /** O enquadramento com que a mídia está desenhada agora (com o deslize do slide); null = o padrão. */
  private enqPintado: EnqMidia | null = null

  /** Pedaço a mais da mídia que sai numa junção (só desenha; não recebe clique nem seleção). */
  private rabo: boolean

  constructor(box: HTMLElement, camada = 0, rabo = false) {
    this.box = box
    this.camada = camada
    this.rabo = rabo
  }

  /** Põe a sobreposição na caixa da prévia na ordem das camadas (a de cima depois, na frente). */
  private por(el: HTMLElement) {
    el.dataset.camada = String(this.camada)
    if (this.camada > 0) el.classList.add('sup')
    if (this.rabo) el.classList.add('rabo')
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
    this.barra?.remove()
  }

  /** Seleciona (uid) ou tira a seleção (null) da mídia desta camada na prévia. */
  selecionar(uid: number | null) {
    this.selUid = uid
    this.pintarMoldura()
  }

  /** Onde a mídia desta camada está na caixa da prévia (px, sem a rotação; ver geoMidia). */
  private geo() {
    const v = this.achou?.v
    const { w, h } = tamanhoDe(this.box)
    return geoMidia(this.enqTemp || this.enqPintado || { z: 1, ox: 0, oy: 0 }, v?.w, v?.h, w || 16, h || 9)
  }

  /** Moldura fina em volta da mídia selecionada (do tamanho dela na tela; não engrossa com o zoom); gira com ela. */
  private pintarMoldura() {
    const a = this.achou
    const ov = this.ov
    const el = ov?.firstElementChild as HTMLElement | null
    const on = this.selUid != null && !!a && a.uid === this.selUid && !!ov && !ov.hidden && !!el
    if (!on) {
      if (this.moldura) this.moldura.hidden = true
      if (this.barra) this.barra.hidden = true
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
      // alça de girar (com ímã de 45 em 45 graus)
      const gi = document.createElement('i')
      gi.className = 'selgira'
      gi.title = 'Girar'
      gi.dataset.alca = 'gira'
      gi.innerHTML = ICONE_GIRAR
      m.appendChild(gi)
      this.box.appendChild(m)
      this.moldura = m
    }
    const { w: W, h: H } = tamanhoDe(this.box)
    const g = this.geo()
    const up = a!.v.kind === 'up'
    let x0: number, y0: number, x1: number, y1: number
    if (!g.r) {
      // só a parte da mídia que aparece na prévia (a que passa da borda fica cortada; a moldura acompanha a borda)
      x0 = Math.max(g.vis.l, 0)
      y0 = Math.max(g.vis.t, 0)
      x1 = Math.min(g.vis.r, W)
      y1 = Math.min(g.vis.b, H)
      m.style.transform = ''
    } else {
      // girada: a moldura inteira, girando em volta do centro da mídia
      x0 = g.vis.l
      y0 = g.vis.t
      x1 = g.vis.r
      y1 = g.vis.b
      m.style.transformOrigin = g.cx - x0 + 'px ' + (g.cy - y0) + 'px'
      m.style.transform = 'rotate(' + g.r + 'deg)'
    }
    m.hidden = x1 - x0 < 2 || y1 - y0 < 2
    m.classList.toggle('redim', up)
    // lado encostado na borda da prévia: a alça entra um pouco para não ser cortada
    m.classList.toggle('bl', !g.r && x0 < 6)
    m.classList.toggle('bt', !g.r && y0 < 6)
    m.classList.toggle('br', !g.r && W - x1 < 6)
    m.classList.toggle('bb', !g.r && H - y1 < 6)
    // sem espaço do lado direito para a alça de girar: vai para a esquerda; sem nenhum dos dois, fica por dentro
    m.classList.toggle('giraesq', !g.r && W - x1 < 40 && x0 >= 40)
    m.classList.toggle('giradentro', !g.r && W - x1 < 40 && x0 < 40)
    m.style.left = x0 + 'px'
    m.style.top = y0 + 'px'
    m.style.width = x1 - x0 + 'px'
    m.style.height = y1 - y0 + 'px'
    this.pintarBarra(up && !m.hidden, g, x0, y0, x1, y1)
  }

  /** A barra flutuante embaixo da moldura (em cima, sem espaço embaixo), sempre dentro da prévia. */
  private pintarBarra(on: boolean, g: ReturnType<typeof geoMidia>, x0: number, y0: number, x1: number, y1: number) {
    let bar = this.barra
    if (!on) {
      if (bar) bar.hidden = true
      return
    }
    if (!bar || !bar.isConnected) {
      bar = document.createElement('div')
      bar.className = 'selbarra'
      bar.setAttribute('role', 'toolbar')
      bar.setAttribute('aria-label', 'Opções da mídia')
      for (const [acao, rot, ico] of BARRA) {
        const bt = document.createElement('button')
        bt.type = 'button'
        bt.className = 'sbb ' + acao
        bt.dataset.acao = acao
        bt.title = rot
        bt.setAttribute('aria-label', rot)
        bt.innerHTML = ico
        bar.appendChild(bt)
      }
      // os cliques da barra não tocam/pausam nem tiram a seleção; quem trata é o painel da prévia (evento "selacao")
      bar.addEventListener('pointerdown', (e) => e.stopPropagation())
      bar.addEventListener('click', (e) => {
        e.stopPropagation()
        const bt = (e.target as HTMLElement).closest('button[data-acao]') as HTMLButtonElement | null
        if (!bt || this.selUid == null) return
        this.box.dispatchEvent(new CustomEvent('selacao', { detail: { acao: bt.dataset.acao, uid: this.selUid, camada: this.camada, botao: bt } }))
      })
      this.box.appendChild(bar)
      this.barra = bar
    }
    bar.hidden = false
    // a caixa que a moldura ocupa na tela (girada: os 4 cantos)
    const cs = g.r ? [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => girarPonto(x, y, g.cx, g.cy, g.r)) : [[x0, y0], [x1, y1]]
    const ax0 = Math.min(...cs.map((p) => p[0]))
    const ax1 = Math.max(...cs.map((p) => p[0]))
    const ay0 = Math.min(...cs.map((p) => p[1]))
    const ay1 = Math.max(...cs.map((p) => p[1]))
    const W = this.box.clientWidth
    const H = this.box.clientHeight
    const bw = bar.offsetWidth
    const bh = bar.offsetHeight
    let top = ay1 + 14
    if (top + bh > H - 6) top = ay0 - bh - 14
    if (top < 6) top = H - bh - 8
    bar.style.top = top + 'px'
    bar.style.left = Math.max(6, Math.min(W - bw - 6, (ax0 + ax1) / 2 - bw / 2)) + 'px'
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

  /** t = a agulha no vídeo editado (s); achou = a mídia sob ela (v e o trecho dela, também no vídeo editado) ou null. */
  pintar(t: number, tocando: boolean, achou: { v: Insert; rg: [number, number]; uid?: number } | null, mult = 1) {
    this.achou = achou
    let ov = this.ov
    if (achou && achou.v.kind === 'yt') {
      if (ov) ov.hidden = true
      this.pintarYt(achou.v, t, achou.rg, tocando)
      if (this.yo) this.yo.style.opacity = String(alfaTransicao(achou.v, t, achou.rg) * (achou.v.op ?? 1) * mult)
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
    const alfa = achou ? alfaTransicao(achou.v, t, achou.rg) : 1
    ov.dataset.alfa = String(alfa)
    ov.style.opacity = String(alfa * (achou?.v.op ?? 1) * mult)
    // enquadramento da mídia (zoom e posição no quadro); sem ele, o CSS padrão (preenche o quadro)
    const v = achou?.v
    const enq0 = (v && this.enqTemp) || v?.enq
    // slide para a direita: o centro anda durante a transição
    const caixa = tamanhoDe(this.box)
    const dx = v && achou ? deslocTransicao(v, t, achou.rg, (caixa.w || 16) / (caixa.h || 9)) : 0
    // zoom lento (efeito): não enquanto o enquadramento está sendo arrastado
    const zf = v && achou && !this.enqTemp ? zoomAgora(v, t, achou.rg) : 1
    const enq = dx || zf !== 1 ? { ...(enq0 || { z: 1, ox: 0, oy: 0 }), ox: (enq0?.ox || 0) + dx, z: (enq0?.z ?? 1) * zf } : enq0
    this.enqPintado = enq || null
    const chave = v && enq ? [chaveEnq(enq), v.w, v.h, caixa.w, caixa.h].join(',') : ''
    if (atual.dataset.enq !== chave) {
      atual.dataset.enq = chave
      atual.removeAttribute('style')
      if (v && enq) Object.assign(atual.style, enqEstilo(enq, v.w, v.h, caixa.w || 16, caixa.h || 9))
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
      const ritmo = velocAgora()
      porVeloc(iv, ritmo)
      if (iv.readyState >= 1 && Math.abs(iv.currentTime - alvo) > (tocando ? 0.3 * Math.max(1, ritmo) : 0.04)) iv.currentTime = alvo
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
    const b = this.box.getBoundingClientRect()
    // só a parte da mídia que está dentro da prévia (e fora do recorte); girada, o ponto volta para o espaço da mídia
    const px = x - b.left
    const py = y - b.top
    if (px < 0 || py < 0 || px > b.width || py > b.height) return null
    const g = this.geo()
    const [lx, ly] = g.r ? girarPonto(px, py, g.cx, g.cy, -g.r) : [px, py]
    if (lx < g.vis.l || lx > g.vis.r || ly < g.vis.t || ly > g.vis.b) return null
    return { uid: a.uid, v: a.v }
  }

  /** A mídia selecionada na tela (geometria na caixa da prévia, com o que passa dela), para as alças. */
  midiaSelecionada(): { uid: number; v: Insert; g: ReturnType<typeof geoMidia> } | null {
    const a = this.achou
    const el = this.ov?.firstElementChild as HTMLElement | null
    if (!a || a.uid == null || a.uid !== this.selUid || !el || this.ov!.hidden) return null
    return { uid: a.uid, v: a.v, g: this.geo() }
  }

  /** Enquadramento provisório durante o arraste (null volta ao do insert); já redesenha a mídia. */
  moverTemp(enq: EnqMidia | null) {
    this.enqTemp = enq
    const v = this.achou?.v
    const el = this.ov?.firstElementChild as HTMLElement | null
    if (!enq || !v || !el) return
    const { w, h } = tamanhoDe(this.box)
    el.dataset.enq = [chaveEnq(enq), v.w, v.h, w, h].join(',')
    el.removeAttribute('style')
    Object.assign(el.style, enqEstilo(enq, v.w, v.h, w || 16, h || 9))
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
