// O som da prévia passando pela cadeia que trata a voz. Os <video> da prévia entram num contexto de áudio só; um nó com
// a cadeia fica no caminho até a caixa de som, e dois medidores mostram o som antes e depois (equalizador e nível).
import { ajustesDosTrechos, ganhoEm } from '../core/audio/agenda'
import { faixasIA } from '../core/audio/ia'
import { useEditor } from './store'
import { agendaAgora, agendarCalculo, ajustesCadeia, prepararVoz, useVoz } from './vozEstado'
import { pedacosIA, useVozIA } from './vozIA'
import type { MsgVoz } from './vozWorklet'
import urlWorklet from './vozWorklet.ts?worker&url'

interface Viva {
  ctx: AudioContext
  /** Onde os vídeos entram. */
  bus: GainNode
  antes: AnalyserNode
  depois: AnalyserNode
  /** O som que sai, separado em esquerdo e direito (o medidor de pico da linha do tempo). */
  canais: [AnalyserNode, AnalyserNode]
  no: AudioWorkletNode | null
}
let viva: Viva | null = null

function criar(): Viva {
  const ctx = new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' })
  const bus = ctx.createGain()
  const medidor = () => {
    const a = ctx.createAnalyser()
    a.fftSize = 2048
    a.smoothingTimeConstant = 0.8
    return a
  }
  const canal = () => {
    const a = ctx.createAnalyser()
    a.fftSize = 1024
    a.smoothingTimeConstant = 0
    return a
  }
  const v: Viva = { ctx, bus, antes: medidor(), depois: medidor(), canais: [canal(), canal()], no: null }
  bus.connect(v.antes)
  const lados = ctx.createChannelSplitter(2)
  v.depois.connect(lados)
  lados.connect(v.canais[0], 0)
  lados.connect(v.canais[1], 1)
  // até a cadeia carregar (e se ela falhar), o som passa direto
  bus.connect(v.depois)
  v.depois.connect(ctx.destination)
  ctx.audioWorklet
    .addModule(urlWorklet)
    .then(() => {
      const no = new AudioWorkletNode(ctx, 'voz', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit' })
      v.no = no
      ultAlvo = ''
      enviarTudo()
      bus.disconnect(v.depois)
      bus.connect(no)
      no.connect(v.depois)
    })
    .catch((e) => console.error('tratamento de áudio', e))
  return v
}

export const vozViva = () => viva
const enviar = (m: MsgVoz) => viva?.no?.port.postMessage(m)
const ouvindo = () => useEditor.getState().audio.ligado && !useVoz.getState().original && !!useVoz.getState().analise
/** Ajustes do vídeo e de cada trecho, e onde vale a voz da IA. */
function ajustesTodos(): MsgVoz {
  const a = useEditor.getState().audio
  return { ajustes: ajustesCadeia(), extras: ajustesDosTrechos(a), iaFaixas: faixasIA(a.ia, a.trechos), ligada: ouvindo() }
}
function enviarTudo() {
  const an = useVoz.getState().analise
  if (an) enviar({ perfis: an.partes.map(({ psd, passo, entradaDb }) => ({ psd, passo, entradaDb })) })
  enviar({ ...ajustesTodos(), iaPedacos: pedacosIA(48000) })
}

const semVoz = useVoz.subscribe((s, a) => {
  if (s.analise !== a.analise) enviarTudo()
  else if (s.volume !== a.volume) enviar({ ajustes: ajustesCadeia() })
  if (s.original !== a.original) enviar({ ligada: ouvindo() })
})
const semEd = useEditor.subscribe((s, a) => {
  if (s.audio !== a.audio) {
    enviar(ajustesTodos())
    // os trechos mudaram a agenda: o ponto de agora vai de novo
    if (s.audio.trechos !== a.audio.trechos) ultAlvo = ''
  }
  // com o tratamento ligado, o volume final acompanha o que muda (ajustes, cortes, volume das falas)
  if (s.audio.ligado && s.pronto && (s.audio !== a.audio || s.items !== a.items)) agendarCalculo()
})
const semIA = useVozIA.subscribe((s, a) => {
  if (s.versao === a.versao) return
  enviar({ iaPedacos: pedacosIA(48000) })
  if (useEditor.getState().audio.ligado) agendarCalculo()
})
import.meta.hot?.dispose(() => {
  semVoz()
  semEd()
  semIA()
  viva?.ctx.close()
  viva = null
})

let ultAlvo = ''
let ultI = 0
/** Última sincronia mandada: o tempo T, o instante do relógio do áudio e se tocava. */
let sinc: { t: number; c: number; tocando: boolean } | null = null
/** Diferença que faz sincronizar de novo (s): um salto de corte, ou o relógio do vídeo e o do áudio se afastando. */
const DESVIO = 0.04
/** A prévia está no tempo T: os ganhos da fala de agora, e a sincronia da voz da IA. */
export function vozNoTempo(t: number, tocando: boolean) {
  if (!viva?.no) return
  const c = viva.ctx.currentTime
  const previsto = sinc ? sinc.t + (sinc.tocando ? c - sinc.c : 0) : NaN
  if (!sinc || sinc.tocando !== tocando || !(Math.abs(previsto - t) < DESVIO)) {
    sinc = { t, c, tocando }
    enviar({ sinc: [t, c], tocando })
  }
  const ag = agendaAgora()
  if (!ag.length) return
  ultI = ganhoEm(ag, t, ultI)
  const g = ag[ultI]
  const k = g.parte + '|' + g.pre + '|' + g.vol + '|' + g.k
  if (k === ultAlvo) return
  ultAlvo = k
  enviar({ alvo: [g.parte, g.pre, g.vol, g.k] })
}

/** Os vídeos de uma prévia ligados à cadeia. Um vídeo ligado aqui só sai por aqui: é para sempre. */
export class SomDaPrevia {
  private nos = new Map<HTMLVideoElement, { src: MediaElementAudioSourceNode; g: GainNode }>()
  constructor() {
    viva ??= criar()
    void prepararVoz().then(() => useEditor.getState().audio.ligado && agendarCalculo())
  }
  ligar(v: HTMLVideoElement) {
    if (this.nos.has(v) || !viva) return
    const src = viva.ctx.createMediaElementSource(v)
    const g = viva.ctx.createGain()
    src.connect(g)
    g.connect(viva.bus)
    this.nos.set(v, { src, g })
  }
  acordar() {
    if (viva?.ctx.state === 'suspended') void viva.ctx.resume()
  }
  soltar() {
    for (const { src, g } of this.nos.values()) {
      src.disconnect()
      g.disconnect()
    }
    this.nos.clear()
  }
}
