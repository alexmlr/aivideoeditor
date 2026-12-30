// "Melhorar com Zivo IA" (Tratamento da Voz): a voz separada do resto do som pelo Voice Isolator da ElevenLabs, pela função
// isolar-voz do Supabase. Só vai o áudio dos trechos usados (nunca o vídeo), em pedidos de até 1 minuto (os trechos curtos vão
// juntos); o que volta fica guardado aqui, na memória (em 48 kHz para a prévia e a exportação, e em 16 kHz para a conta do
// volume), e entra no lugar do som original onde a IA está ligada (src/core/audio/ia.ts). O que já foi mandado não é mandado de novo.
import { create } from 'zustand'
import { alinhar, emendarVoz, faltando, juntar, menor, mesmaAltura, pedidosVoz, somDoPedido, type PedacoIA, type PedidoVoz } from '../core/audio/ia'
import { SUPABASE_CHAVE_PUBLICA, SUPABASE_URL, supabase } from '../lib/supabase'
import { projetoAtual, somarCustoIA } from './consumo'
import { andamento } from './funcaoIA'
import { semMarcas } from './papel'
import { useEditor } from './store'

const SR = 48000
/** Maior pedido mandado de uma vez (s) e o quanto dois pedaços vizinhos se cruzam, para cada lado (a emenda fica ali). */
const PEDACO = 60
const CRUZA = 0.5
/** Folga em volta de cada trecho usado (s): a IA ouve um pouco antes e depois. */
const FOLGA = 0.25
/** Pedidos ao mesmo tempo. */
const JUNTOS = 3
/** Preço do Voice Isolator (US$ por minuto), o mesmo da função. */
export const USD_MINUTO_IA = 0.12

export interface EstadoIA {
  fase: '' | 'enviando' | 'erro'
  /** 0 a 1. */
  pct: number
  erro: string
  /** Muda a cada pedaço novo (a prévia e a conta do volume acompanham). */
  versao: number
}
export const useVozIA = create<EstadoIA>(() => ({ fase: '', pct: 0, erro: '', versao: 0 }))

let p48: PedacoIA[] = []
let p16: PedacoIA[] = []
const chave = (s = useEditor.getState()) => s.token + '|' + s.fontes.map((f) => f.id + ':' + f.off).join()
let deQuem = chave()
// outro vídeo (ou as partes mudaram): o que estava guardado não vale
const semEd = useEditor.subscribe((s) => {
  const k = chave(s)
  if (k === deQuem) return
  deQuem = k
  if (!p48.length) return
  p48 = []
  p16 = []
  cancelarIA()
  useVozIA.setState((x) => ({ versao: x.versao + 1, fase: '', pct: 0, erro: '' }))
})
import.meta.hot?.dispose(semEd)

export function pedacosIA(sr: 48000 | 16000): PedacoIA[] {
  return sr === SR ? p48 : p16
}
/** De volta de um projeto salvo: os pedaços como eram (só os de 48 kHz; os outros saem deles). */
export async function porPedacosIA(ps: PedacoIA[]) {
  const de = deQuem
  const x16 = await Promise.all(ps.map(async ({ s, x }) => ({ s, x: await para16(x) })))
  if (de !== deQuem) return
  p48 = ps
  p16 = x16
  useVozIA.setState((s) => ({ versao: s.versao + 1 }))
}
/** Onde já há voz da IA (tempo T). */
export function cobertoIA(): [number, number][] {
  return juntar(p48.map((p) => [p.s, p.s + p.x.length / SR]))
}

/** O que ainda precisa ir para a IA para cobrir `quer` (tempo T), já com a folga e dentro de cada parte. */
export function faltaIA(quer: [number, number][]): [number, number][] {
  const { fontes } = useEditor.getState()
  const comFolga = juntar(
    quer.flatMap(([a, b]) =>
      fontes.flatMap((f) => {
        const fim = f.off + (f.dur || 0)
        const x = Math.max(f.off, a - FOLGA)
        const y = Math.min(fim, b + FOLGA)
        return y > x ? [[x, y] as [number, number]] : []
      }),
    ),
    0.3,
  )
  return faltando(comFolga, cobertoIA())
}
export const segundosDe = (fs: [number, number][]) => fs.reduce((a, [x, y]) => a + (y - x), 0)

/** Os pedidos que cobrem o que falta. */
function pedidosDe(falta: [number, number][]) {
  const { fontes } = useEditor.getState()
  const parte = (t: number): [number, number] => {
    const f = fontes.find((x) => t >= x.off - 1e-6 && t < x.off + (x.dur || 0))
    return f ? [f.off, f.off + (f.dur || 0)] : [t, t]
  }
  return pedidosVoz(falta, falta.map(([a]) => parte(a)), PEDACO, CRUZA)
}
/** Quanto áudio é cobrado para mandar o que falta (s): há um mínimo por pedido. */
export const segundosPagos = (falta: [number, number][]) => pedidosDe(falta).reduce((s, p) => s + p.dur, 0)

/** O som original de [a, b) do tempo T, mono, 48 kHz. */
export const lerOriginal = async (a: number, b: number): Promise<Float32Array> => (await lerCanais(a, b, 1)).getChannelData(0)
/** O mesmo, com um canal (os dois lados juntos) ou com dois. */
export async function lerCanais(a: number, b: number, canais: 1 | 2): Promise<AudioBuffer> {
  const { fontes } = useEditor.getState()
  const f = fontes.find((x) => a >= x.off - 1e-6 && a < x.off + (x.dur || 0))
  if (!f) throw new Error('Não achei a parte do vídeo deste trecho.')
  const Mb = await import('mediabunny')
  const inp = new Mb.Input({ formats: Mb.ALL_FORMATS, source: new Mb.BlobSource(f.file) })
  try {
    const faixa = await inp.getPrimaryAudioTrack()
    if (!faixa || !(await faixa.canDecode())) throw new Error('O navegador não decodifica o áudio do vídeo.')
    const sink = new Mb.AudioBufferSink(faixa)
    const la = a - f.off
    const lb = b - f.off
    // o som inteiro num pedaço só, na taxa da gravação (tocar cada pacote do arquivo em separado fica mais lento quanto mais som há)
    let tudo: AudioBuffer | null = null
    for await (const { buffer: p, timestamp } of sink.buffers(Math.max(0, la - 0.1), lb)) {
      tudo ??= new AudioBuffer({ numberOfChannels: p.numberOfChannels, length: Math.ceil((lb - la) * p.sampleRate) + 1, sampleRate: p.sampleRate })
      const o = Math.round(timestamp * tudo.sampleRate) - Math.round(la * tudo.sampleRate)
      const de = Math.max(0, -o)
      const ate = Math.min(p.length, tudo.length - o)
      for (let c = 0; ate > de && c < tudo.numberOfChannels; c++) tudo.copyToChannel(p.getChannelData(Math.min(c, p.numberOfChannels - 1)).subarray(de, ate), c, o + de)
    }
    // o navegador passa para 48 kHz (e, com um canal só, junta os dois lados)
    const ctx = new OfflineAudioContext(canais, Math.max(1, Math.round((lb - la) * SR)), SR)
    if (tudo) {
      const src = ctx.createBufferSource()
      src.buffer = tudo
      src.connect(ctx.destination)
      src.start()
    }
    return await ctx.startRendering()
  } finally {
    ;(inp as unknown as { dispose?: () => void }).dispose?.()
  }
}

/** WAV mono de 16 bits (48 kHz). */
export function wav(x: Float32Array): Blob {
  const dv = new DataView(new ArrayBuffer(44 + x.length * 2))
  const s = (p: number, t: string) => [...t].forEach((c, i) => dv.setUint8(p + i, c.charCodeAt(0)))
  s(0, 'RIFF')
  dv.setUint32(4, 36 + x.length * 2, true)
  s(8, 'WAVEfmt ')
  dv.setUint32(16, 16, true)
  dv.setUint16(20, 1, true)
  dv.setUint16(22, 1, true)
  dv.setUint32(24, SR, true)
  dv.setUint32(28, SR * 2, true)
  dv.setUint16(32, 2, true)
  dv.setUint16(34, 16, true)
  s(36, 'data')
  dv.setUint32(40, x.length * 2, true)
  for (let i = 0; i < x.length; i++) dv.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), true)
  return new Blob([dv.buffer], { type: 'audio/wav' })
}

/** Manda um pedido e devolve a voz separada, alinhada com o original, do mesmo tamanho e na mesma altura. */
async function isolar(orig: Float32Array, parar: () => boolean): Promise<Float32Array> {
  const { data: sessao } = await supabase.auth.getSession()
  const token = sessao.session?.access_token
  if (!token) throw new Error('Entre na sua conta de novo.')
  const fd = new FormData()
  fd.append('audio', wav(orig), 'voz.wav')
  const proj = projetoAtual()
  let r: Response | null = null
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    if (tentativa) await new Promise((ok) => setTimeout(ok, 1500 * tentativa))
    if (parar()) throw new Error('Cancelado.')
    r = await fetch(SUPABASE_URL + '/functions/v1/isolar-voz', {
      method: 'POST',
      headers: {
        authorization: 'Bearer ' + token,
        apikey: SUPABASE_CHAVE_PUBLICA,
        'x-segundos': String(orig.length / SR),
        'x-projeto': encodeURIComponent(proj.projeto),
        'x-projeto-nome': encodeURIComponent(proj.projeto_nome),
      },
      body: fd,
      signal: corta?.signal,
    }).catch(() => null)
    // só a falha de rede ou o servidor ocupado tentam de novo (um erro explicado volta direto para a tela)
    if (r && ![429, 504, 546].includes(r.status)) break
  }
  if (parar()) throw new Error('Cancelado.')
  if (!r) throw new Error('Sem conexão com o servidor.')
  if (!r.ok) {
    const corpo: { erro?: string } = await r.json().catch(() => ({}))
    throw new Error(semMarcas(corpo.erro || 'A Zivo IA respondeu ' + r.status + '.'))
  }
  somarCustoIA(Number(r.headers.get('x-custo')))
  const buf = await new OfflineAudioContext(1, 1, SR).decodeAudioData(await r.arrayBuffer())
  let y = buf.getChannelData(0)
  if (buf.numberOfChannels > 1) {
    const r2 = buf.getChannelData(1)
    y = y.map((v, i) => (v + r2[i]) / 2)
  }
  // a resposta pode chegar um pouco deslocada (o formato comprimido acrescenta silêncio no começo)
  const d = alinhar(orig, y, SR)
  const out = new Float32Array(orig.length)
  for (let i = 0; i < out.length; i++) {
    const j = i + d
    if (j >= 0 && j < y.length) out[i] = y[j]
  }
  const g = mesmaAltura(orig, out, SR)
  for (let i = 0; i < out.length; i++) out[i] *= g
  return out
}

/** 48 kHz → 16 kHz (para a conta do volume). */
export async function para16(x: Float32Array): Promise<Float32Array> {
  const ctx = new OfflineAudioContext(1, Math.max(1, Math.round((x.length * 16000) / SR)), 16000)
  const b = ctx.createBuffer(1, x.length, SR)
  b.copyToChannel(x as Float32Array<ArrayBuffer>, 0)
  const s = ctx.createBufferSource()
  s.buffer = b
  s.connect(ctx.destination)
  s.start()
  return (await ctx.startRendering()).getChannelData(0)
}

function guardar(novos: { s: number; x: Float32Array; ref: Float32Array; x16: Float32Array }[]) {
  const por = (a: PedacoIA, b: PedacoIA) => a.s - b.s
  p48 = [...p48, ...novos.map(({ s, x, ref }) => ({ s, x, ref }))].sort(por)
  p16 = [...p16, ...novos.map(({ s, x16 }) => ({ s, x: x16 }))].sort(por)
}

let rodando: Promise<boolean> | null = null
let cancelado = false
let corta: AbortController | null = null
export function cancelarIA() {
  cancelado = true
  corta?.abort()
}

/**
 * Manda para a IA o que falta de `quer` (tempo T). Cada intervalo vira um pedaço guardado só quando inteiro.
 * Devolve true quando tudo voltou (false: a pessoa cancelou). Com erro, nada mais é mandado, e o que voltou fica guardado.
 */
export function melhorarComIA(quer: [number, number][]): Promise<boolean> {
  if (rodando) return rodando
  const falta = faltaIA(quer)
  if (!falta.length) return Promise.resolve(true)
  cancelado = false
  corta = new AbortController()
  const tk = useEditor.getState().token
  const parar = () => cancelado || tk !== useEditor.getState().token
  const pedidos = pedidosDe(falta)
  const total = pedidos.reduce((s, p) => s + p.dur, 0)
  // a ElevenLabs não diz o andamento: cada pedido anda pelo tempo esperado
  const pcts = pedidos.map(() => 0)
  const anda = (i: number, p: number) => {
    pcts[i] = p
    useVozIA.setState({ pct: Math.min(0.99, pedidos.reduce((s, x, k) => s + x.dur * pcts[k], 0) / total) })
  }
  useVozIA.setState({ fase: 'enviando', pct: 0, erro: '' })
  rodando = (async () => {
    try {
      // os pedaços de cada intervalo (como voltaram e como foram gravados), e quantos ainda faltam
      const volta = falta.map((): PedacoIA[] => [])
      const gravado = falta.map((): PedacoIA[] => [])
      const faltam = falta.map((_, iv) => pedidos.reduce((n, p) => n + p.partes.filter((q) => q.iv === iv).length, 0))
      const pedir = async (p: PedidoVoz, sons: Float32Array[]) => {
        for (const q of p.partes) {
          sons.push(await lerOriginal(q.a, q.b))
          if (parar()) throw new Error('Cancelado.')
        }
        return isolar(somDoPedido(p, sons, SR), parar)
      }
      const mandar = async (i: number) => {
        const p = pedidos[i]
        const sons: Float32Array[] = []
        // (o tempo de ler o som da gravação e o da resposta crescem com a duração)
        const y = await pedir(p, sons).finally(andamento(2.5 + p.dur * 0.15, (x) => anda(i, x)))
        if (parar()) throw new Error('Cancelado.')
        // o intervalo que voltou inteiro é emendado e guardado
        const novos: Parameters<typeof guardar>[0] = []
        for (const [k, q] of p.partes.entries()) {
          const o = Math.round(q.o * SR)
          volta[q.iv].push({ s: q.a, x: y.subarray(o, o + sons[k].length) })
          gravado[q.iv].push({ s: q.a, x: sons[k] })
          if (--faltam[q.iv]) continue
          const x = emendarVoz(falta[q.iv], volta[q.iv], SR)
          const ref = menor(emendarVoz(falta[q.iv], gravado[q.iv], SR))
          novos.push({ s: falta[q.iv][0], x, ref, x16: await para16(x) })
        }
        if (parar()) throw new Error('Cancelado.')
        guardar(novos)
        anda(i, 1)
        if (novos.length) useVozIA.setState((s) => ({ versao: s.versao + 1 }))
      }
      let prox = 0
      let erro: unknown = null
      const trabalhar = async () => {
        while (!erro && prox < pedidos.length)
          await mandar(prox++).catch((e) => {
            erro ??= e
          })
      }
      await Promise.all(Array.from({ length: Math.min(JUNTOS, pedidos.length) }, trabalhar))
      if (erro) throw erro
      useVozIA.setState({ fase: '', pct: 1 })
      return true
    } catch (e) {
      if (parar()) {
        useVozIA.setState({ fase: '', pct: 0, erro: '' })
        return false
      }
      useVozIA.setState({ fase: 'erro', erro: (e as Error).message || String(e) })
      throw e
    } finally {
      rodando = null
    }
  })()
  return rodando
}
