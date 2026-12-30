// As mídias na prévia (pintaInsert do protótipo): enquanto a agulha está no trecho de uma, ela aparece por cima do apresentador, sincronizada
// com a prévia. Vídeo num <video>; imagem num <img>.
import { poseDosEfeitos, temPintura, type PoseCamera } from '../core/efeitosVideo'
import type { Insert } from './buscaInserts'
import { caixaDaPintura, enqComCamera, INTEIRA, momentoDaMidia } from './efeitosMidia'
import { enqEstilo, geoMidia, girarPonto, quadroFinal, type EnqMidia } from './enquadramento'
const chaveEnq = (e: EnqMidia) => [e.z, e.ox, e.oy, e.c ? e.c.join('/') : '', e.r || 0].join(',')
// barra flutuante embaixo da mídia selecionada (Enquadramento, Duplicar, Remover e o menu ⋯)
const BARRA: [string, string, string][] = [
  ['enq', 'Enquadramento', "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M7 3v14h14M3 7h14v14\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>"],
  ['dup', 'Duplicar', "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"8\" y=\"8\" width=\"12\" height=\"12\" rx=\"2.5\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\"/><path d=\"M16 5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\"/></svg>"],
  ['rem', 'Remover (Delete)', "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M4 6.5h16M9.5 6.5V4.8c0-.7.6-1.3 1.3-1.3h2.4c.7 0 1.3.6 1.3 1.3v1.7M6.2 6.5l.8 12.2c.1 1 .9 1.8 1.9 1.8h6.2c1 0 1.8-.8 1.9-1.8l.8-12.2M10.2 10.5v6M13.8 10.5v6\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>"],
  ['mais', 'Mais opções', "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><circle cx=\"6\" cy=\"12\" r=\"1.9\" fill=\"currentColor\"/><circle cx=\"12\" cy=\"12\" r=\"1.9\" fill=\"currentColor\"/><circle cx=\"18\" cy=\"12\" r=\"1.9\" fill=\"currentColor\"/></svg>"],
]
const ICONE_GIRAR = "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M19 12a7 7 0 0 1-12.2 4.7M5 12a7 7 0 0 1 12.2-4.7\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\"/><path d=\"M17.6 3.6v3.8h-3.8M6.4 20.4v-3.8h3.8\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>"
import { PintorMidia, temAlfa } from './pintorMidia'
import { tamanhoDe } from './tamanhoCaixa'
import { alfaTransicao, deslocTransicao, zoomAgora } from './Transicoes'
import { porVeloc, velocAgora } from './velocidade'

/** A mídia sob a agulha: rg = o trecho dela no vídeo editado; ate = onde ela acaba de verdade (num rabo, rg vai um pouco além). */
type NaAgulha = { v: Insert; rg: [number, number]; uid?: number; ate?: number }

export class Sobreposicao {
  private box: HTMLElement
  private ov: HTMLDivElement | null = null

  /** Camada dos inserts que esta sobreposição mostra (0 embaixo; as de cima ficam na frente). */
  private camada: number
  /** O insert na tela agora (para arrastar a mídia na prévia). */
  private achou: NaAgulha | null = null
  /** Onde a agulha está (s do vídeo editado). */
  private t = 0
  /** Enquadramento provisório enquanto a mídia é arrastada na prévia (vale no lugar do v.enq). */
  private enqTemp: EnqMidia | null = null
  /** Insert selecionado na prévia (uid): ganha a moldura de seleção enquanto está na tela. */
  private selUid: number | null = null
  private moldura: HTMLDivElement | null = null
  private barra: HTMLDivElement | null = null
  /** O enquadramento com que a mídia está desenhada agora (com o deslize do slide); null = o padrão. */
  private enqPintado: EnqMidia | null = null
  /** Os efeitos que mudam ou cobrem a imagem: a mídia pintada com eles, na frente dela (null = não tem nenhum), e o que já está pintado. */
  private tela: PintorMidia | null = null
  private feito = ''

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
    const depois = [...this.box.querySelectorAll<HTMLElement>(':scope > .insov')].find((x) => Number(x.dataset.camada || 0) > this.camada)
    this.box.insertBefore(el, depois || null)
  }

  destruir() {
    this.ov?.remove()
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

  /** t = a agulha no vídeo editado (s); achou = a mídia sob ela (v e o trecho dela, também no vídeo editado) ou null. */
  pintar(t: number, tocando: boolean, achou: NaAgulha | null, mult = 1) {
    this.achou = achou
    this.t = t
    let ov = this.ov
    const src = achou?.v.url || achou?.v.thumb || null
    const img = !!achou && (!achou.v.isVideo || !achou.v.url)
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
    // (a pintura dos efeitos fica depois delas)
    const outras = [...ov.children].filter((x) => x !== atual && x !== this.tela?.cv)
    if (temImagem) {
      for (const x of outras) x.remove()
      ov.hidden = false
    } else if (!outras.length) ov.hidden = true
    // transição de entrada/saída: a mídia aparece e some aos poucos por cima do apresentador
    // (a opacidade escolhida multiplica; o clique na prévia olha só a da transição)
    const alfa = achou ? alfaTransicao(achou.v, t, achou.rg) : 1
    ov.dataset.alfa = String(alfa)
    ov.style.opacity = String(alfa * (achou?.v.op ?? 1) * mult)
    this.situar(temImagem)
    ov.classList.toggle('arrastavel', achou?.v.kind === 'up' && achou.uid != null)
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
   * Põe a mídia no lugar dela agora: o enquadramento (sem ele, o CSS padrão, que preenche o quadro), o slide da transição e os efeitos. Os da câmera a
   * movem; os outros são pintados numa tela na frente dela, que anda no lugar dela.
   */
  private situar(temImagem: boolean) {
    const a = this.achou
    const ov = this.ov
    const el = ov?.firstElementChild as HTMLVideoElement | HTMLImageElement | null
    if (!a || !ov || !el) return
    const { v, rg } = a
    const caixa = tamanhoDe(this.box)
    const [W, H] = [caixa.w || 16, caixa.h || 9]
    const enq0 = this.enqTemp || v.enq
    const m = momentoDaMidia(v.fx, this.t - rg[0], (a.ate ?? rg[1]) - rg[0])
    // (enquanto a pessoa arrasta a mídia, a câmera e o zoom lento esperam)
    const pose = m && !this.enqTemp ? poseDosEfeitos(m.fx, m.t, m.dur) : null
    const zf = this.enqTemp ? 1 : zoomAgora(v, this.t, rg)
    const px = Math.min(devicePixelRatio || 1, quadroFinal(H > W).w / W)
    const alfa = !!m && temPintura(m.fx) && el instanceof HTMLImageElement && this.transparente(el)
    const cx = m && temPintura(m.fx) ? caixaDaPintura(enq0 ?? INTEIRA, v.w, v.h, W, H, { k: px, alfa }) : null
    // slide para a direita: o centro anda durante a transição (com efeitos pintados, o que desliza é a pintura)
    const dx = deslocTransicao(cx ? { ...v, enq: cx.enq, w: cx.W, h: cx.H } : v, this.t, rg, W / H)
    const andando = (e: EnqMidia | undefined, w: number | undefined, h: number | undefined, p: PoseCamera | null) => {
      if (!dx && zf === 1 && !p) return e
      const n = enqComCamera(e ?? INTEIRA, w, h, W, H, p)
      return { ...n, ox: n.ox + dx, z: n.z * zf }
    }
    const enq = andando(enq0, v.w, v.h, cx?.cheia ? null : pose)
    this.enqPintado = enq || null
    if (!cx) {
      this.vestir(el, enq, v.w, v.h, W, H)
      if (temImagem) this.semTela()
      return
    }
    // (a mídia nova ainda não tem imagem: a pintura da anterior continua na tela)
    if (!temImagem) return
    const video = el instanceof HTMLVideoElement ? el : null
    const tela = (this.tela ??= new PintorMidia())
    // parada, só pinta de novo se algo mudou; andando, no máximo uma vez por quadro do vídeo
    const chave = [ov.dataset.src, Math.round(m!.x * 30), video?.seeking, video?.getVideoPlaybackQuality?.().totalVideoFrames, alfa, !pose, JSON.stringify([m!.fx, cx])].join()
    if (this.feito !== chave && !(video && video.readyState < 2)) {
      this.feito = chave
      tela.pintar({ ...cx, cheia: cx.cheia && !!pose }, m!, (g, x, y, w, h) => g.drawImage(el, x, y, w, h), alfa)
    }
    if (!this.feito) return this.vestir(el, enq, v.w, v.h, W, H)
    this.vestir(tela.cv, andando(cx.enq, cx.W, cx.H, cx.cheia ? null : pose), cx.W, cx.H, W, H)
    if (tela.cv.parentElement !== ov) ov.append(tela.cv)
    if (el.dataset.enq !== 'pintada') {
      el.dataset.enq = 'pintada'
      el.removeAttribute('style')
      el.style.opacity = '0'
    }
  }

  private vestir(el: HTMLElement, enq: EnqMidia | undefined, w: number | undefined, h: number | undefined, W: number, H: number) {
    const chave = enq ? [chaveEnq(enq), w, h, W, H].join(',') : ''
    if (el.dataset.enq === chave) return
    el.dataset.enq = chave
    el.removeAttribute('style')
    if (enq) Object.assign(el.style, enqEstilo(enq, w, h, W, H))
  }

  private semTela() {
    this.tela?.cv.remove()
    this.tela = null
    this.feito = ''
  }

  /** A imagem tem partes transparentes (olha uma vez cada uma). */
  private transparente(el: HTMLImageElement): boolean {
    if (!el.naturalWidth) return false
    el.dataset.alfa ??= temAlfa(el) ? '1' : ''
    return !!el.dataset.alfa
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
    if (!enq || !this.achou || !this.ov?.firstElementChild) return
    this.situar(true)
    this.pintarMoldura()
  }
}
