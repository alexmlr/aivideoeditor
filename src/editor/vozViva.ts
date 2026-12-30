// O som da prévia passando pela cadeia que trata a voz. Os <video> da prévia entram num contexto de áudio só; um nó com
// a cadeia fica no caminho até a caixa de som, e dois medidores mostram o som antes e depois (equalizador e nível). Depois dela
// entram a trilha e os efeitos (sonsPrevia.ts), e um limitador segura a soma.
import { ajustesDosTrechos, ganhoEm } from '../core/audio/agenda'
import { faixasIA } from '../core/audio/ia'
import { chaveRemendos, remendosDe } from './remendos'
import { useEditor } from './store'
import { velocAgora } from './velocidade'
import { agendaAgora, agendarCalculo, ajustesCadeia, forcaIA, prepararVoz, useVoz } from './vozEstado'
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
  /** O volume da voz gravada: some quando toca a dublada. */
  voz: GainNode
  calada: boolean
  /** Onde a trilha e os efeitos se juntam à voz, e o limitador da soma (recebe o limite de pico). */
  saida: GainNode
  mesa: AudioWorkletNode | null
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
  const v: Viva = { ctx, bus, antes: medidor(), depois: medidor(), canais: [canal(), canal()], no: null, voz: ctx.createGain(), calada: false, saida: ctx.createGain(), mesa: null }
  bus.connect(v.antes)
  const lados = ctx.createChannelSplitter(2)
  lados.connect(v.canais[0], 0)
  lados.connect(v.canais[1], 1)
  v.depois.connect(v.voz)
  v.voz.connect(v.saida)
  // até a cadeia carregar (e se ela falhar), o som passa direto
  bus.connect(v.depois)
  v.saida.connect(lados)
  v.saida.connect(ctx.destination)
  ctx.audioWorklet
    .addModule(urlWorklet)
    .then(() => {
      const estereo: AudioWorkletNodeOptions = { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit' }
      const no = new AudioWorkletNode(ctx, 'voz', estereo)
      v.no = no
      ultAlvo = ''
      enviarTudo()
      bus.disconnect(v.depois)
      bus.connect(no)
      no.connect(v.depois)
      const mesa = (v.mesa = new AudioWorkletNode(ctx, 'mesa', estereo))
      v.saida.disconnect()
      v.saida.connect(mesa)
      mesa.connect(lados)
      mesa.connect(ctx.destination)
    })
    .catch((e) => console.error('tratamento da voz', e))
  return v
}

export const vozViva = () => viva
/** A voz gravada sai (a dublada toca no lugar dela) ou volta. */
export function calarVoz(on: boolean) {
  if (!viva || viva.calada === on) return
  viva.calada = on
  viva.voz.gain.setTargetAtTime(on ? 0 : 1, viva.ctx.currentTime, 0.02)
}
const enviar = (m: MsgVoz) => viva?.no?.port.postMessage(m)
const ouvindo = () => useEditor.getState().audio.ligado && !useVoz.getState().original && !!useVoz.getState().analise
/** Ajustes do vídeo e de cada trecho, e onde e quanto vale a voz da IA. */
function ajustesTodos(): MsgVoz {
  const a = useEditor.getState().audio
  return { ajustes: ajustesCadeia(), extras: ajustesDosTrechos(a), iaFaixas: faixasIA(a.ia, a.trechos), iaForca: forcaIA(a), ligada: ouvindo() }
}
function enviarTudo() {
  const an = useVoz.getState().analise
  if (an) enviar({ perfis: an.partes.map(({ psd, passo, entradaDb, zumb }) => ({ psd, passo, entradaDb, zumb })) })
  enviar({ ...ajustesTodos(), iaPedacos: pedacosIA(48000) })
  enviarRemendos(true)
}
/** As palavras regravadas que já estão com quem toca o som. */
let remendosLa = ''
function enviarRemendos(sempre = false) {
  const k = chaveRemendos()
  if (!viva?.no || (k === remendosLa && !sempre)) return
  remendosLa = k
  enviar({ iaRemendos: remendosDe(useEditor.getState(), 48000) })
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
  if (s.items !== a.items || s.fontes !== a.fontes) enviarRemendos()
  // com o tratamento ligado, o volume final acompanha o que muda (ajustes, cortes, volume das falas); o da trilha segue o da voz
  if ((s.audio.ligado || s.sons.length || s.vinhetas.length) && s.pronto && (s.audio !== a.audio || s.items !== a.items)) agendarCalculo()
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
/** Última sincronia mandada: o tempo T, o instante do relógio do áudio, se tocava e em que velocidade. */
let sinc: { t: number; c: number; tocando: boolean; v: number } | null = null
/** Diferença que faz sincronizar de novo (s): um salto de corte, ou o relógio do vídeo e o do áudio se afastando. */
const DESVIO = 0.04
/** A prévia está no tempo T, andando na velocidade v: os ganhos da fala de agora, e a sincronia da voz da IA. */
export function vozNoTempo(t: number, tocando: boolean, v = velocAgora()) {
  if (!viva?.no) return
  const c = viva.ctx.currentTime
  const previsto = sinc ? sinc.t + (sinc.tocando ? (c - sinc.c) * v : 0) : NaN
  if (!sinc || sinc.tocando !== tocando || sinc.v !== v || !(Math.abs(previsto - t) < DESVIO * Math.max(1, v))) {
    sinc = { t, c, tocando, v }
    enviar({ sinc: [t, c], tocando, veloc: v })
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
