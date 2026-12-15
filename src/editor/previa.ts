// Prévia editada (mesma lógica do criarPV/playerStep do protótipo): um <video> por parte, só o da parte atual aparece.
// Lê e escreve o tempo T (linha de tempo virtual de todas as partes), pula os cortes, segue entre as partes e para
// no fim do último trecho. Um 2º <video> "sombra" fica parado no começo do próximo trecho da mesma parte, para o salto
// sobre um corte não congelar a imagem. Roda em requestAnimationFrame E em setInterval(100): a aba em segundo plano
// congela o rAF.
// Os <video> ficam empilhados e sempre desenhados (nunca display:none): o da vez fica por cima (classe pv-on) e só
// passa para a frente quando já tem o quadro pronto. Esconder com display:none fazia a tela piscar preto a cada troca,
// porque o vídeo que reaparece leva um ou dois quadros para ser pintado de novo.
import { fonteDe, ordemPartes } from '../core/partes'
import { ed2src, emRange, src2ed } from '../core/trechos'
import type { Intervalo } from '../core/tipos'
import { enqCSS } from './enquadramento'
import type { FonteVideo } from './store'

export interface Quadro {
  /** Tempo T atual. */
  t: number
  tocando: boolean
  /** Tocando um trecho do original (fala cortada inteira): os cortes não são pulados. */
  trecho: boolean
}

interface Sombra {
  el: HTMLVideoElement
  p: number
  alvo: number | null
}

export class Previa {
  private els: HTMLVideoElement[] = []
  private a = 0
  private sombra: Sombra
  private ranges: Intervalo[] = []
  private edDur = 0
  private primeira = true
  /** A pessoa mandou tocar e não pausou: se o arquivo parar sozinho, segue para o próximo trecho. */
  tocando = false
  /** Ouvindo um trecho do original até `end` (sem pular cortes). */
  private rowMode: { end: number } | null = null
  /** Tocando só uma fala (versão cortada): pausa ao chegar neste tempo. */
  private ate: number | null = null
  private raf = 0
  private iv = 0
  private retry = 0
  private vq = new WeakMap<HTMLVideoElement, { q: number; t: number; ts: number }>()
  private fontes: FonteVideo[]
  private aoQuadro: (q: Quadro) => void

  constructor(box: HTMLElement, fontes: FonteVideo[], aoQuadro: (q: Quadro) => void) {
    this.fontes = fontes
    this.aoQuadro = aoQuadro
    this.els = fontes.map((f, i) => {
      const v = this.criarVideo()
      v.src = f.url!
      v.dataset.src = f.url!
      this.ligar(v, i)
      box.appendChild(v)
      return v
    })
    const sb = this.criarVideo()
    sb.dataset.sombra = '1'
    box.appendChild(sb)
    this.sombra = { el: sb, p: -1, alvo: null }
    this.a = ordemPartes(fontes)[0] ?? 0
    this.el.classList.add('pv-on')
    this.aplicarEnquadramento(fontes)
    const passo = () => {
      this.passo()
      this.raf = requestAnimationFrame(passo)
    }
    this.raf = requestAnimationFrame(passo)
    this.iv = window.setInterval(() => this.passo(), 100)
  }

  private criarVideo() {
    const v = document.createElement('video')
    v.className = 'pv'
    v.playsInline = true
    v.preload = 'auto'
    return v
  }

  private ligar(v: HTMLVideoElement, i: number) {
    // clicar na prévia não toca/pausa (o play é pelo botão e pela barra de espaço)
    v.onended = () => this.fimDaParte(i)
  }

  destruir() {
    cancelAnimationFrame(this.raf)
    clearInterval(this.iv)
    for (const v of [...this.els, this.sombra.el]) {
      v.pause()
      v.removeAttribute('src')
      v.load()
      v.remove()
    }
  }

  /** Enquadramento de cada parte (o mesmo cálculo do XML). */
  aplicarEnquadramento(fontes: FonteVideo[]) {
    this.fontes = fontes
    this.els.forEach((el, i) => {
      const f = fontes[i]
      if (!f) return
      el.style.objectFit = 'cover'
      el.style.transform = enqCSS(f.enq)
    })
    this.sombra.el.style.cssText = this.el.style.cssText
  }

  get el() {
    return this.els[this.a]
  }

  get currentTime(): number {
    const f = this.fontes[this.a]
    return (f ? f.off : 0) + this.el.currentTime
  }

  set currentTime(T: number) {
    const i = fonteDe(this.fontes, T)
    this.trocar(i)
    const f = this.fontes[i]
    const el = this.el
    const loc = Math.max(0, Math.min(T - f.off, (f.dur || 1e9) - 0.02))
    if (el.readyState >= 1) el.currentTime = loc
    else el.addEventListener('loadedmetadata', () => (el.currentTime = loc), { once: true })
  }

  get paused() {
    return this.el.paused
  }

  get pronto() {
    return this.el.readyState >= 1
  }

  play() {
    this.tocando = true
    return this.el.play().catch(() => {})
  }

  pause() {
    this.tocando = false
    this.el.pause()
  }

  /**
   * Põe o vídeo da vez por cima assim que ele tiver um quadro pronto (sem busca em andamento). Enquanto não tiver, o
   * anterior continua na frente, parado no último quadro: nunca aparece o fundo preto. Chamado a cada passo.
   */
  private mostrarAtivo() {
    const el = this.el
    if (el.classList.contains('pv-on')) return
    const todos = [...this.els, this.sombra.el]
    const algum = todos.some((v) => v.classList.contains('pv-on'))
    if (algum && (el.readyState < 2 || el.seeking)) return
    for (const v of todos) v.classList.toggle('pv-on', v === el)
  }

  private trocar(i: number) {
    if (i === this.a || !this.els[i]) return
    const tocando = this.tocando || !this.el.paused
    const velho = this.a
    this.el.pause()
    this.a = i
    if (tocando) this.el.play().catch(() => {})
    this.mostrarAtivo()
    // a parte que saiu só volta ao começo dela depois que a nova já estiver na frente
    const preposicionar = () => {
      if (this.els[velho]?.classList.contains('pv-on')) setTimeout(preposicionar, 50)
      else this.preposicionarParte(velho)
    }
    setTimeout(preposicionar, 0)
  }

  /** Trechos mantidos mudaram (corte, respiro, ordem das partes). */
  setRanges(ranges: Intervalo[], edDur: number, fontes: FonteVideo[]) {
    this.ranges = ranges
    this.edDur = edDur
    this.fontes = fontes
    this.sombra.p = -1
    this.sombra.alvo = null
    this.preposicionarPartes()
    if (this.primeira) {
      // a prévia abre parada no começo do 1º trecho mantido
      this.primeira = false
      const f = this.fontes[this.a]
      this.currentTime = ranges.length ? ranges[0].s : f ? f.off : 0
    }
  }

  /** Depois de reordenar as partes: pausa e volta ao começo do 1º trecho quando os trechos novos chegarem. */
  voltarAoInicio() {
    this.pause()
    this.primeira = true
  }

  /** Cada parte escondida fica parada no começo do 1º trecho dela: a troca de parte é imediata. */
  private preposicionarParte(i: number) {
    if (i === this.a) return
    const el = this.els[i]
    const f = this.fontes[i]
    // ainda na frente (a parte nova não tem quadro): mexer nele agora apareceria na tela
    if (!el || !f || !el.paused || el.classList.contains('pv-on')) return
    const r = this.ranges.find((x) => fonteDe(this.fontes, x.s) === i)
    if (!r) return
    const loc = Math.max(0, r.s - f.off)
    if (el.readyState >= 1) {
      if (Math.abs(el.currentTime - loc) > 0.05) el.currentTime = loc
    } else el.addEventListener('loadedmetadata', () => this.a !== i && (el.currentTime = loc), { once: true })
  }

  private preposicionarPartes() {
    if (this.fontes.length > 1) this.els.forEach((_, i) => this.preposicionarParte(i))
  }

  private sombraPreparar() {
    const S = this.sombra
    if (!this.ranges.length) return
    const a = this.a
    const f = this.fontes[a]
    if (!f || !f.url) return
    const r = emRange(this.ranges, this.currentTime)
    if (!r) return
    const n = this.ranges[this.ranges.indexOf(r) + 1]
    // próximo trecho em outra parte (essa já fica pronta) ou emendado
    if (!n || fonteDe(this.fontes, n.s) !== a || n.s - r.e < 0.05) return
    if (S.p === a && S.alvo === n.s) return
    const el = S.el
    // a sombra ainda está na frente (troca esperando o quadro): reposicioná-la agora apareceria na tela
    if (el.classList.contains('pv-on')) return
    if (el.dataset.src !== f.url) {
      el.src = f.url
      el.dataset.src = f.url
    }
    S.p = a
    S.alvo = n.s
    const loc = Math.max(0, n.s - f.off)
    const ir = () => {
      if (S.el === el && S.alvo === n.s) el.currentTime = loc
    }
    if (el.readyState >= 1) ir()
    else el.addEventListener('loadedmetadata', ir, { once: true })
  }

  private sombraPronta(n: Intervalo) {
    const S = this.sombra
    return S.p === this.a && Math.abs((S.alvo == null ? -9 : S.alvo) - n.s) < 1e-6 && S.el.readyState >= 2 && !S.el.seeking
  }

  /** A sombra vira o vídeo da parte e o antigo vira a sombra: sem busca, sem espera. */
  private sombraTrocar() {
    const S = this.sombra
    const a = this.a
    const velho = this.els[a]
    const novo = S.el
    novo.muted = velho.muted
    novo.volume = velho.volume
    novo.playbackRate = velho.playbackRate
    novo.style.cssText = velho.style.cssText
    this.ligar(novo, a)
    this.els[a] = novo
    velho.pause()
    velho.onended = null
    S.el = velho
    S.p = -1
    S.alvo = null
    this.vq.delete(novo)
    if (this.tocando) novo.play().catch(() => {})
    // a sombra já está no quadro certo (sombraPronta): vai para a frente na hora
    this.mostrarAtivo()
  }

  /** Fim de um arquivo tocando: segue para o próximo trecho mantido (que pode estar em outra parte). */
  private fimDaParte(i: number) {
    if (this.a !== i) return
    if (this.rowMode) {
      this.rowMode = null
      return
    }
    const T = this.currentTime
    const n = this.ranges.find((r) => r.s > T + 0.05)
    if (n) {
      this.currentTime = n.s
      this.play()
    }
  }

  /** Prévia congelada (o tempo anda, mas nenhum quadro novo há 1,2 s): reposiciona para o navegador voltar a desenhar. */
  private vigiaQuadros(el: HTMLVideoElement, t: number) {
    if (!el.getVideoPlaybackQuality || document.visibilityState !== 'visible') return
    const q = el.getVideoPlaybackQuality().totalVideoFrames
    const agora = performance.now()
    const s = this.vq.get(el)
    if (!s || q !== s.q || t < s.t - 0.05) {
      this.vq.set(el, { q, t, ts: agora })
      return
    }
    if (agora - s.ts > 1200 && t - s.t > 0.6) {
      this.vq.set(el, { q, t, ts: agora })
      el.currentTime = el.currentTime
    }
  }

  private passo() {
    this.mostrarAtivo()
    const R = this.ranges
    if (this.tocando && this.paused && !this.rowMode) {
      // o arquivo parou sem a pessoa pausar (acabou a parte, ou a próxima ainda não começou): segue a sequência
      const now = performance.now()
      if (now - this.retry > 400) {
        this.retry = now
        const T = this.currentTime
        const f = this.fontes[this.a]
        const acabou = this.el.ended || T >= f.off + (f.dur || 0) - 0.05
        const dentro = !acabou && !!emRange(R, T)
        let alvo: number | null = null
        if (this.ate != null && T >= this.ate - 0.05) {
          this.ate = null
          this.tocando = false
          return
        }
        if (!dentro) {
          const n = R.find((r) => r.s > T + 0.05)
          if (n) alvo = n.s
        }
        if (alvo != null) {
          this.currentTime = alvo
          this.el.play().catch(() => {})
        } else if (dentro) this.el.play().catch(() => {})
        else this.tocando = false
      }
    }
    if (this.el.readyState < 1) return
    const t = this.currentTime
    if (!this.paused) this.vigiaQuadros(this.el, t)
    else this.vq.delete(this.el)
    if (!this.paused) {
      if (this.ate != null && t >= this.ate) {
        this.ate = null
        this.pause()
      } else if (this.rowMode) {
        if (t >= this.rowMode.end + 0.15) {
          this.el.pause()
          this.tocando = false
          this.rowMode = null
        }
      } else if (R.length && !emRange(R, t)) {
        // no fim do último trecho a prévia para e fica ali (não volta sozinha para o começo)
        const n = R.find((r) => r.s > t)
        if (n) {
          if (this.sombraPronta(n)) this.sombraTrocar()
          else this.currentTime = n.s
        } else this.pause()
      }
    }
    if (!this.rowMode && (!this.paused || this.tocando)) this.sombraPreparar()
    this.aoQuadro({ t: this.currentTime, tocando: !this.paused || this.tocando, trecho: !!this.rowMode })
  }

  // ---------- comandos da tela ----------

  /** Tocar: se a agulha está fora dos trechos mantidos, vai para o próximo (ou volta ao começo, se está no fim). */
  tocar() {
    this.rowMode = null
    this.ate = null
    if (this.ranges.length && !emRange(this.ranges, this.currentTime)) {
      const x = src2ed(this.ranges, this.edDur, this.currentTime)
      this.currentTime = x >= this.edDur - 0.05 ? this.ranges[0].s : ed2src(this.ranges, x)
    }
    this.play()
  }

  /** Clique no vídeo ou no botão Tocar/Pausar. */
  alternar() {
    if (this.paused && !this.tocando) this.tocar()
    else this.pause()
  }

  doComeco() {
    this.rowMode = null
    this.ate = null
    this.currentTime = this.ranges.length ? this.ranges[0].s : 0
    this.play()
  }

  /** Toca a versão cortada a partir de t e segue tocando normalmente. */
  tocarDe(t: number) {
    this.rowMode = null
    this.ate = null
    this.currentTime = Math.max(0, t)
    this.play()
  }

  /** Toca só a fala: a versão cortada de t até fim (os cortes dentro dela são pulados) e pausa. */
  tocarAte(t: number, fim: number) {
    this.tocarDe(t)
    this.ate = fim
  }

  /** Ouve um trecho do original (fala cortada inteira), sem pular cortes. */
  ouvirTrecho(t: number, end: number) {
    this.rowMode = { end }
    this.ate = null
    this.currentTime = Math.max(0, t - 0.1)
    this.play()
  }

  /** Agulha arrastada ou teclado: vai para o tempo T sem mudar se está tocando. */
  irPara(t: number, pausar = false) {
    this.rowMode = null
    this.ate = null
    if (pausar) this.pause()
    this.currentTime = t
  }
}

/** A prévia da etapa aberta (o roteiro manda tocar a fala). */
export const previaAtual: { p: Previa | null } = { p: null }

/** Todas as partes tocam no navegador (direto ou pela cópia leve). */
export const prontoPrevia = (fontes: FonteVideo[]) => fontes.length > 0 && fontes.every((f) => f.ok && f.url)
