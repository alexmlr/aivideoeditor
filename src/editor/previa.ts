// Prévia editada (mesma lógica do criarPV/playerStep do protótipo): um <video> por parte, só o da parte atual aparece.
// Lê e escreve o tempo T (linha de tempo virtual de todas as partes), pula os cortes, segue entre as partes e para
// no fim do último trecho. Um 2º <video> "sombra" espera o próximo trecho da mesma parte e começa a tocar, sem som e
// escondido, um pouco antes do corte: na hora da troca ele já está andando, e o salto não congela a imagem nem o som.
// Com o ponteiro sobre uma fala, a sombra já vai para o começo dela: o clique só troca os dois. Roda em requestAnimationFrame E num setInterval de reserva: a aba em segundo plano
// congela o rAF.
// Os <video> ficam empilhados e sempre desenhados (nunca display:none): o da vez fica por cima (classe pv-on) e só
// passa para a frente quando já tem o quadro pronto. Esconder com display:none fazia a tela piscar preto a cada troca,
// porque o vídeo que reaparece leva um ou dois quadros para ser pintado de novo.
// A abertura e o encerramento não existem na gravação: enquanto a agulha está neles, quem anda é um relógio (vaz), os vídeos
// esperam parados, e a tela desenha a vinheta por cima (VinhetaPrevia). O trecho seguinte já parte escondido, como num corte.
import { fonteDe, ordemPartes } from '../core/partes'
import { ed2src, ehVinheta, emRange, gravados, src2ed } from '../core/trechos'
import type { Intervalo } from '../core/tipos'
import { ladoDe, trechoVinheta } from '../core/vinheta'
import { useDublagens } from './dubEstado'
import { enqEstilo, quadroFinal, type EnqMidia } from './enquadramento'
import { procurando, reabrirVideo, VigiaImagem } from './imagemPresa'
import { chaveRemendos } from './remendos'
import { ehVertical, useEditor, type FonteVideo } from './store'
import { calarSons, sonsNoTempo } from './sonsPrevia'
import { porVeloc, useVeloc, velocAgora } from './velocidade'
import { SomDaPrevia, vozNoTempo } from './vozViva'

export interface Quadro {
  /** Tempo T atual. */
  t: number
  tocando: boolean
  /** Tocando um trecho do original (fala cortada inteira): os cortes não são pulados. */
  trecho: boolean
}

/** Um vídeo curto em pé tem o quadro dele, e o enquadramento muda com o tempo: a janela segue o rosto. */
export interface Janela {
  Q: { w: number; h: number }
  /** O enquadramento da parte k no tempo T. */
  enq: (k: number, T: number) => EnqMidia
}

/** O vídeo escondido que já está pronto (ou a caminho) para entrar no tempo `alvo`. */
interface Proximo {
  el: HTMLVideoElement
  /** Parte (índice da fonte) desse vídeo. */
  p: number
  /** Tempo T em que ele entra. */
  alvo: number
  /** Quanto antes do corte ele começa a tocar escondido (0 = espera parado no próprio alvo). */
  pre: number
  rolando: boolean
  /** Último acerto de velocidade (ms). */
  acerto: number
  /** Pedido pelo ponteiro sobre uma fala, e não pela sequência. */
  mira: boolean
}

/** Antecedência com que o próximo trecho começa a tocar escondido: cobre a partida do vídeo. */
const PRE = 0.4
/** Diferença aceita, na troca, entre onde o próximo trecho está e onde ele deveria começar. */
const FOLGA = 0.12
/** Emenda curta demais para valer um salto: menos de 2 quadros. */
const EMENDA = 0.05
/** Com o próximo corte mais perto que isto, a sombra é dele, e não da fala sob o ponteiro. */
const RESERVA = 1.4
/** O volume da sombra andando escondida: ninguém ouve. (Muda de verdade, o Chrome adianta o vídeo 45 ms quando o som volta, e cada
 *  corte comia um pedaço do começo da fala.) */
const QUASE_MUDO = 1e-4
/** Espera depois de uma troca até preparar a seguinte (ms). A busca no 4K segura os quadros da página por um instante:
 *  fica para depois do destaque e da rolagem da fala nova. */
const CALMA = 1100

export class Previa {
  private els: HTMLVideoElement[] = []
  private a = 0
  private sombra: HTMLVideoElement
  private prox: Proximo | null = null
  /** Acabou de entrar neste trecho, talvez um instante antes do começo dele: não é para saltar de novo. */
  private entrando: number | null = null
  private trocaEm = 0
  private vivo: HTMLElement
  private pulso: Animation
  private ranges: Intervalo[] = []
  private edDur = 0
  private primeira = true
  /** A pessoa mandou tocar e não pausou: se o arquivo parar sozinho, segue para o próximo trecho. */
  tocando = false
  /** Quantas vezes a agulha foi levada a algum ponto (clique, arraste ou teclado). */
  idas = 0
  /** A agulha está numa vinheta: estava em `t` (T) no instante `c` (ms). Sem `anda`, está parada. Ela acaba em `fim`. */
  private vaz: { t: number; c: number; anda: boolean; fim: number } | null = null
  /** Mandada para uma vinheta que os trechos daqui ainda não têm (acabou de entrar no vídeo): vai assim que eles chegarem. */
  private espera: number | null = null
  /** O trecho em que a agulha estava no passo anterior (-1 = acabou de ser levada a outro ponto). */
  private trecho = -1
  /** Ouvindo um trecho do original até `end` (sem pular cortes). */
  private rowMode: { end: number } | null = null
  /** Tocando só uma fala (versão cortada): pausa ao chegar neste tempo. */
  private ate: number | null = null
  private raf = 0
  private iv = 0
  private ultPasso = 0
  private retry = 0
  private vq = new WeakMap<HTMLVideoElement, { q: number; t: number; ts: number }>()
  /** O som passa pelo Tratamento de áudio (só depois que ele é usado; antes, o som sai direto do vídeo). */
  private som: SomDaPrevia | null = null
  private fontes: FonteVideo[]
  private aoQuadro: (q: Quadro) => void
  /** A velocidade em que a prévia toca (1 = 100%). As antecedências abaixo são em segundos de quem assiste: valem vezes ela. */
  private v = velocAgora()
  private semVeloc: () => void
  private janela: Janela | null
  /** O enquadramento que cada vídeo tem agora (só com a janela). */
  private enqDe = new WeakMap<HTMLVideoElement, string>()
  /** Para onde a imagem saiu do lugar (posar). */
  private pose = ''
  /** O navegador parou de entregar a imagem: abre de novo o vídeo da frente e os outros da caixa (escondidos e mídias) que também a esperam. */
  private vigia = new VigiaImagem(() => {
    const toca = this.tocando || !this.el.paused
    for (const v of this.vivo.parentElement?.querySelectorAll('video') ?? []) if (v.src && procurando(v)) reabrirVideo(v, v === this.el ? toca : !v.paused)
  })

  constructor(box: HTMLElement, fontes: FonteVideo[], aoQuadro: (q: Quadro) => void, janela: Janela | null = null) {
    this.fontes = fontes
    this.aoQuadro = aoQuadro
    this.janela = janela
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
    this.sombra = sb
    // Com só o vídeo mudando na tela, o Chrome suspende os quadros da página por 1/4 de segundo de tempos em tempos: o
    // vídeo continua, mas a agulha, o destaque da fala, a rolagem e o salto dos cortes ficavam parados. Um ponto
    // invisível animado enquanto toca mantém a página no ritmo.
    this.vivo = document.createElement('i')
    this.vivo.setAttribute('aria-hidden', 'true')
    this.vivo.style.cssText = 'position:absolute;left:12px;top:12px;width:2px;height:2px;background:#888;opacity:.01;z-index:2;pointer-events:none'
    box.appendChild(this.vivo)
    this.pulso = this.vivo.animate([{ opacity: 0.01 }, { opacity: 0.02 }], { duration: 1000, iterations: Infinity, direction: 'alternate' })
    this.pulso.pause()
    this.a = ordemPartes(fontes)[0] ?? 0
    this.el.classList.add('pv-on')
    this.aplicarEnquadramento(fontes)
    const passo = () => {
      this.passo()
      this.raf = requestAnimationFrame(passo)
    }
    this.raf = requestAnimationFrame(passo)
    // o navegador às vezes retém os quadros por um instante (busca no 4K) ou de vez (aba em segundo plano): o relógio assume
    this.iv = window.setInterval(() => performance.now() - this.ultPasso > 30 && this.passo(), 25)
    this.semVeloc = useVeloc.subscribe(() => {
      if (this.vaz) this.vaz = { ...this.vaz, t: this.currentTime, c: performance.now() }
      this.v = velocAgora()
      for (const v of [...this.els, this.sombra]) porVeloc(v, this.v)
    })
  }

  /** Passa o som pelo Tratamento de áudio. */
  tratarSom() {
    if (this.som) return
    this.som = new SomDaPrevia()
    for (const v of [...this.els, this.sombra]) this.som.ligar(v)
  }

  private criarVideo() {
    const v = document.createElement('video')
    v.className = 'pv'
    v.playsInline = true
    v.preload = 'auto'
    porVeloc(v, this.v)
    return v
  }

  private ligar(v: HTMLVideoElement, i: number) {
    // clicar na prévia não toca/pausa (o play é pelo botão e pela barra de espaço)
    v.onended = () => this.fimDaParte(i)
  }

  destruir() {
    cancelAnimationFrame(this.raf)
    clearInterval(this.iv)
    this.vigia.soltar()
    this.semVeloc()
    this.prox = null
    this.pulso.cancel()
    this.vivo.remove()
    this.som?.soltar()
    calarSons()
    for (const v of [...this.els, this.sombra]) {
      v.pause()
      v.removeAttribute('src')
      v.load()
      v.remove()
    }
  }

  /** Enquadramento de cada parte (o mesmo cálculo do XML). */
  aplicarEnquadramento(fontes: FonteVideo[]) {
    this.fontes = fontes
    if (this.janela) return this.enquadrar()
    const Q = quadroFinal(ehVertical(fontes))
    this.els.forEach((el, i) => {
      const f = fontes[i]
      if (!f) return
      Object.assign(el.style, enqEstilo(f.enq, f.w, f.h, Q.w, Q.h))
    })
    this.sombra.style.cssText = this.el.style.cssText
  }

  /** A janela em pé no lugar dela agora. */
  private enquadrar() {
    const f = this.fontes[this.a]
    if (!this.janela || !f || this.vaz) return
    const { Q, enq } = this.janela
    const e = enq(this.a, this.currentTime)
    const chave = [this.a, e.z, e.ox, e.oy, e.r ?? 0].join()
    const el = this.el
    if (this.enqDe.get(el) === chave) return
    this.enqDe.set(el, chave)
    Object.assign(el.style, enqEstilo(e, f.w, f.h, Q.w, Q.h))
  }

  /**
   * Num momento de impacto a imagem sai do lugar: encolhe até a moldura da cena ou chega mais perto do rosto. s = o tamanho e x, y = quanto
   * ela anda (px da caixa), em volta do meio dela; null = no lugar. (Os vídeos escondidos vão junto: um corte no meio da cena não aparece.)
   */
  posar(p: { s: number; x: number; y: number } | null) {
    const [scale, translate] = p ? [p.s.toFixed(5), p.x.toFixed(2) + 'px ' + p.y.toFixed(2) + 'px'] : ['', '']
    if (this.pose === scale + translate) return
    this.pose = scale + translate
    for (const v of [...this.els, this.sombra]) Object.assign(v.style, { scale, translate })
  }

  get el() {
    return this.els[this.a]
  }

  get currentTime(): number {
    if (this.vaz) return Math.min(this.vaz.fim, this.vaz.t + (this.vaz.anda ? ((performance.now() - this.vaz.c) / 1000) * this.v : 0))
    const f = this.fontes[this.a]
    return (f ? f.off : 0) + this.el.currentTime
  }

  set currentTime(T: number) {
    this.entrando = null
    this.trecho = -1
    this.espera = null
    this.trocaEm = performance.now()
    const noVazio = this.vaz
    if (ehVinheta(T)) {
      const r = trechoVinheta(this.ranges, ladoDe(T))
      if (!r) {
        this.espera = T
        return
      }
      const fim = r.e - (r.pos ?? 0)
      this.soltarProximo()
      // (depois de uma fala, o começo dela ainda é da gravação: as duas aparecem juntas)
      this.vaz = { t: Math.max(r.s + (r.pre ?? 0), Math.min(fim, T)), c: performance.now(), anda: noVazio ? noVazio.anda : this.tocando || !this.el.paused, fim }
      this.el.pause()
      return
    }
    this.vaz = null
    const x = this.prox
    // a sombra já está (ou já vai) para este tempo: é só trocar
    if (x && !x.pre && x.el.readyState >= 1 && Math.abs(x.alvo - T) < 1e-3) {
      this.entrar(x)
      return
    }
    this.soltarProximo()
    const i = fonteDe(this.fontes, T)
    this.trocar(i)
    const f = this.fontes[i]
    const el = this.el
    const loc = Math.max(0, Math.min(T - f.off, (f.dur || 1e9) - 0.02))
    if (el.readyState >= 1) el.currentTime = loc
    else el.addEventListener('loadedmetadata', () => (el.currentTime = loc), { once: true })
    if (noVazio?.anda) el.play().catch(() => {})
  }

  get paused() {
    return this.vaz ? !this.vaz.anda : this.el.paused
  }

  get pronto() {
    return this.el.readyState >= 1
  }

  play(): Promise<void> {
    this.tocando = true
    this.som?.acordar()
    if (!this.vaz) return this.el.play().catch(() => {})
    if (!this.vaz.anda) this.vaz = { ...this.vaz, c: performance.now(), anda: true }
    return Promise.resolve()
  }

  pause() {
    this.tocando = false
    if (this.vaz) this.vaz = { ...this.vaz, t: this.currentTime, anda: false }
    this.el.pause()
    if (this.prox?.rolando) this.soltarProximo()
  }

  /**
   * Põe o vídeo da vez por cima assim que ele tiver um quadro pronto (sem busca em andamento). Enquanto não tiver, o
   * anterior continua na frente, parado no último quadro: nunca aparece o fundo preto. Chamado a cada passo.
   */
  private mostrarAtivo() {
    const el = this.el
    if (el.classList.contains('pv-on')) return
    const todos = [...this.els, this.sombra]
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
    this.el.volume = 1
    porVeloc(this.el, this.v)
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
    this.trecho = -1
    this.soltarProximo()
    this.preposicionarPartes()
    if (this.vaz && !this.primeira) {
      // a vinheta ficou mais curta (a agulha recua com ela) ou saiu do vídeo (a agulha vai para a fala mais perto)
      const t = this.currentTime
      const reais = gravados(ranges)
      if (trechoVinheta(ranges, ladoDe(t))) this.currentTime = t
      else if (reais.length) this.currentTime = ladoDe(t) === 'abre' ? reais[0].s : reais[reais.length - 1].e - 0.05
    }
    if (this.espera != null) this.currentTime = this.espera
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
    const r = this.ranges.find((x) => !x.vazio && fonteDe(this.fontes, x.s) === i)
    if (!r) return
    const loc = Math.max(0, r.s - f.off)
    if (el.readyState >= 1) {
      if (Math.abs(el.currentTime - loc) > 0.05) el.currentTime = loc
    } else el.addEventListener('loadedmetadata', () => this.a !== i && (el.currentTime = loc), { once: true })
  }

  private preposicionarPartes() {
    if (this.fontes.length > 1) this.els.forEach((_, i) => this.preposicionarParte(i))
  }

  /** Desiste do vídeo escondido que estava preparado. */
  private soltarProximo() {
    const x = this.prox
    this.prox = null
    if (x && x.el !== this.el && !x.el.paused) x.el.pause()
  }

  /** Leva um vídeo escondido para `alvo` (ou `pre` segundos antes dele). */
  private apontar(alvo: number, pre: number, mira: boolean) {
    const p = fonteDe(this.fontes, alvo)
    const f = this.fontes[p]
    if (!f || !f.url) return
    // outra parte: o próprio vídeo dela, que está escondido; a mesma parte: a sombra
    const el = p === this.a ? this.sombra : this.els[p]
    // ainda na frente (troca esperando o quadro): reposicioná-lo agora apareceria na tela
    if (!el || el.classList.contains('pv-on')) return
    this.soltarProximo()
    if (el.dataset.src !== f.url) {
      el.src = f.url
      el.dataset.src = f.url
    }
    porVeloc(el, this.v)
    const x: Proximo = { el, p, alvo, pre, rolando: false, acerto: 0, mira }
    this.prox = x
    const loc = Math.max(0, alvo - pre - f.off)
    const ir = () => {
      if (this.prox === x && Math.abs(el.currentTime - loc) > 1e-3) el.currentTime = loc
    }
    if (el.readyState >= 1) ir()
    else el.addEventListener('loadedmetadata', ir, { once: true })
  }

  /** O ponteiro está sobre uma fala que começa em T: deixa o quadro dela pronto para o clique. */
  mirar(T: number) {
    if (ehVinheta(T) || Math.abs(this.currentTime - T) < 1e-3 || (this.prox && !this.prox.pre && Math.abs(this.prox.alvo - T) < 1e-3)) return
    if (!this.paused || this.tocando) {
      const r = emRange(this.ranges, this.currentTime)
      if (!r || r.e - this.currentTime < RESERVA * this.v) return
    }
    this.apontar(T, 0, true)
  }

  /** O trecho que toca depois do ponto T: o seguinte da lista, que pode ser a abertura ou o encerramento. */
  private seguinte(t: number, folga = 0): Intervalo | undefined {
    const R = this.ranges
    if (ehVinheta(t)) return R[R.findIndex((r) => r.vazio === ladoDe(t)) + 1]
    let k = -1
    R.forEach((r, i) => {
      if (!r.vazio && r.s <= t + folga) k = i
    })
    return R[k + 1]
  }

  /** Já passou do ponto `fim`? Com uma vinheta no meio, quem compara é o tempo do vídeo editado. */
  private chegou(t: number, fim: number): boolean {
    if (!ehVinheta(t) && !ehVinheta(fim)) return t >= fim
    return src2ed(this.ranges, this.edDur, t) >= src2ed(this.ranges, this.edDur, fim) - 1e-6
  }

  /** Tocando: deixa o próximo trecho pronto e, perto do corte, o põe para andar escondido. */
  private prepararProximo() {
    const t = this.currentTime
    const i = this.ranges.findIndex((x) => t >= x.s - 0.03 && t < x.e)
    const r = this.ranges[i]
    const n = this.ranges[i + 1]
    // (a vinheta não precisa de preparo: é só desenhar)
    if (!r || !n || n.vazio) return
    const falta = r.e - (r.pos ?? 0) - t
    const salto = n.s - r.e
    if (salto >= 0 && salto < EMENDA) return
    // "tocar só esta fala": para antes do próximo trecho
    if (this.ate != null && this.chegou(r.e - (r.pos ?? 0), this.ate)) return
    const x = this.prox
    const ritmo = this.v
    if (!x || x.alvo !== n.s) {
      if (x?.mira && falta > RESERVA * ritmo) return
      if (falta > RESERVA * ritmo && performance.now() - this.trocaEm < CALMA) return
      const f = this.fontes[fonteDe(this.fontes, n.s)]
      if (!f) return
      const pre = Math.min(PRE * ritmo, n.s - f.off, falta - 0.25 * ritmo)
      this.apontar(n.s, pre < 0.1 * ritmo ? 0 : pre, false)
      return
    }
    if (!x.pre || x.el.readyState < 2 || x.el.seeking) return
    if (!x.rolando) {
      if (falta > x.pre) return
      x.rolando = true
      x.el.volume = QUASE_MUDO
      x.el.play().catch(() => {})
      return
    }
    // a partida atrasa um pouco: acerta a velocidade (escondido) para chegar ao começo do trecho junto com o corte
    const dele = n.s - (this.fontes[x.p].off + x.el.currentTime)
    const certo = falta < 0.06 * ritmo || Math.abs(dele - falta) < 0.015 * ritmo
    const v = certo ? ritmo : ritmo * Math.max(0.5, Math.min(2, Math.round((dele / falta) * 10) / 10))
    const agora = performance.now()
    if (x.el.playbackRate === v || (!certo && agora - x.acerto < 100)) return
    x.acerto = agora
    porVeloc(x.el, v)
  }

  /** Diferença aceita na troca, em tempo do vídeo. */
  private get folga() {
    return FOLGA * Math.max(1, this.v)
  }

  /** O vídeo escondido está no começo do trecho n, com quadro na mão. */
  private prontoPara(n: Intervalo): Proximo | null {
    const x = this.prox
    if (!x || Math.abs(x.alvo - n.s) > 1e-6 || x.el.readyState < 2 || x.el.seeking) return null
    return Math.abs(this.fontes[x.p].off + x.el.currentTime - n.s) <= this.folga ? x : null
  }

  /** Salta para o trecho n: pela sombra já andando ou, se ela não deu tempo, com uma busca. */
  private saltar(n: Intervalo) {
    const x = this.prontoPara(n)
    if (x) this.entrar(x)
    else this.currentTime = n.s + (n.pre ?? 0)
  }

  /** O vídeo escondido assume: sem busca, sem espera (sem quadro ainda, o anterior fica na frente até ele ter). */
  private entrar(x: Proximo) {
    this.prox = null
    this.vaz = null
    this.trecho = -1
    this.entrando = x.alvo
    this.trocaEm = performance.now()
    if (x.p !== this.a) {
      this.trocar(x.p)
      return
    }
    const velho = this.el
    const novo = x.el
    const tocando = this.tocando || !velho.paused
    novo.volume = 1
    porVeloc(novo, this.v)
    novo.style.cssText = velho.style.cssText
    this.ligar(novo, this.a)
    this.els[this.a] = novo
    this.enqDe.delete(novo)
    this.enquadrar()
    velho.pause()
    velho.onended = null
    this.sombra = velho
    this.vq.delete(novo)
    if (tocando) novo.play().catch(() => {})
    this.mostrarAtivo()
  }

  /** Fim de um arquivo tocando: segue para o próximo trecho mantido (que pode estar em outra parte). */
  private fimDaParte(i: number) {
    if (this.a !== i || this.vaz) return
    if (this.rowMode) {
      this.rowMode = null
      return
    }
    const n = this.seguinte(this.currentTime, 0.05)
    if (n) {
      this.saltar(n)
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
    this.ultPasso = performance.now()
    this.enquadrar()
    this.mostrarAtivo()
    if (previaAtual.p === this) this.vigia.olhar(this.vaz ? null : this.el)
    const { audio, sons, vinhetas } = useEditor.getState()
    if (!this.som && (audio.ligado || sons.length || vinhetas.some((v) => v.som) || useDublagens.getState().ouvir || chaveRemendos())) this.tratarSom()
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
        if (this.ate != null && !ehVinheta(this.ate) && T >= this.ate - 0.05) {
          this.ate = null
          this.tocando = false
          return
        }
        if (!dentro) {
          const n = this.seguinte(T, 0.05)
          if (n) alvo = n.s + (n.pre ?? 0)
        }
        if (alvo != null) {
          this.currentTime = alvo
          this.play()
        } else if (dentro) this.el.play().catch(() => {})
        else this.tocando = false
      }
    }
    if (!this.vaz && this.el.readyState < 1) return
    const t = this.currentTime
    if (this.som) vozNoTempo(t, !this.paused && !this.vaz)
    if (!this.paused && !this.vaz) this.vigiaQuadros(this.el, t)
    else this.vq.delete(this.el)
    if (!this.paused) {
      // a abertura que divide um trecho ao meio: a gravação segue sem corte, e quem percebe a hora dela é a troca de trecho
      const k = R.findIndex((r) => !r.vazio && t >= r.s - 0.03 && t < r.e)
      const noMeio = this.trecho >= 0 && k === this.trecho + 2 && R[k - 1].vazio ? R[k - 1] : null
      if (k >= 0) this.trecho = k
      if (this.ate != null && this.chegou(t, this.ate)) {
        this.ate = null
        this.pause()
      } else if (this.rowMode) {
        if (t >= this.rowMode.end + 0.15) {
          this.el.pause()
          this.tocando = false
          this.rowMode = null
        }
      } else if (noMeio) this.saltar(noMeio)
      else if (R.length && !emRange(R, t)) {
        // no fim do último trecho a prévia para e fica ali (não volta sozinha para o começo)
        const n = this.seguinte(t)
        // quase no começo do trecho (emenda curta, ou acabou de entrar nele um instante antes): só segue tocando
        if (n && !n.vazio && !this.vaz && n.s - t < (this.entrando === n.s ? this.folga + 0.03 : EMENDA)) void 0
        else if (n) this.saltar(n)
        else this.pause()
      }
    }
    const tocando = !this.paused || this.tocando
    if (this.som) sonsNoTempo(this.currentTime, tocando && !this.rowMode)
    if (!this.rowMode && tocando) this.prepararProximo()
    if (tocando !== (this.pulso.playState === 'running')) this.pulso[tocando ? 'play' : 'pause']()
    this.aoQuadro({ t: this.currentTime, tocando, trecho: !!this.rowMode })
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
    this.currentTime = ehVinheta(t) ? t : Math.max(0, t)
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
    this.idas++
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
