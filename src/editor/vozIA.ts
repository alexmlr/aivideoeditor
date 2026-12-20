// "Melhorar com IA" (Tratamento de áudio): a voz separada do resto do som pelo Voice Isolator da ElevenLabs, pela função
// isolar-voz do Supabase. Só vai o áudio dos trechos usados (nunca o vídeo), em pedaços de até 1 minuto; o que volta
// fica guardado aqui, na memória (em 48 kHz para a prévia e a exportação, e em 16 kHz para a conta do volume), e entra
// no lugar do som original onde a IA está ligada (src/core/audio/ia.ts). O que já foi mandado não é mandado de novo.
import { create } from 'zustand'
import { alinhar, faltando, juntar, type PedacoIA } from '../core/audio/ia'
import { SUPABASE_CHAVE_PUBLICA, SUPABASE_URL, supabase } from '../lib/supabase'
import { projetoAtual, somarCustoIA } from './consumo'
import { useEditor } from './store'

const SR = 48000
/** Maior pedaço mandado de uma vez (s) e o quanto dois pedaços vizinhos se cruzam (a emenda fica no meio). */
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
  cancelado = true
  useVozIA.setState((x) => ({ versao: x.versao + 1, fase: '', pct: 0, erro: '' }))
})
import.meta.hot?.dispose(semEd)

export function pedacosIA(sr: 48000 | 16000): PedacoIA[] {
  return sr === SR ? p48 : p16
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

/** O som original de [a, b) do tempo T, mono, 48 kHz. */
async function lerOriginal(a: number, b: number): Promise<Float32Array> {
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
    const n = Math.max(1, Math.round((lb - la) * SR))
    // um canal só: o navegador junta os dois lados
    const ctx = new OfflineAudioContext(1, n, SR)
    for await (const wb of sink.buffers(Math.max(0, la - 0.1), lb)) {
      const v0 = Math.max(wb.timestamp, la)
      const v1 = Math.min(wb.timestamp + wb.duration, lb)
      if (v1 - v0 <= 1e-4) continue
      const src = ctx.createBufferSource()
      src.buffer = wb.buffer
      src.connect(ctx.destination)
      src.start(v0 - la, v0 - wb.timestamp, v1 - v0)
    }
    return (await ctx.startRendering()).getChannelData(0)
  } finally {
    ;(inp as unknown as { dispose?: () => void }).dispose?.()
  }
}

function wav(x: Float32Array): Blob {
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

/** Manda um pedaço e devolve a voz separada, alinhada com o original e do mesmo tamanho. */
async function isolar(orig: Float32Array, parar: () => boolean): Promise<Float32Array> {
  const { data: sessao } = await supabase.auth.getSession()
  const token = sessao.session?.access_token
  if (!token) throw new Error('Entre na sua conta de novo.')
  const fd = new FormData()
  fd.append('audio', wav(orig), 'voz.wav')
  const proj = projetoAtual()
  let r: Response | null = null
  for (let tentativa = 0; tentativa < 3; tentativa++) {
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
    }).catch(() => null)
    // só a falha de rede ou o servidor ocupado tentam de novo (um erro explicado volta direto para a tela)
    if (r && ![429, 504, 546].includes(r.status)) break
    await new Promise((ok) => setTimeout(ok, 1500 * (tentativa + 1)))
  }
  if (!r) throw new Error('Sem conexão com o servidor.')
  if (!r.ok) {
    const corpo: { erro?: string } = await r.json().catch(() => ({}))
    throw new Error(corpo.erro || 'A IA respondeu ' + r.status + '.')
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
  return out
}

/** 48 kHz → 16 kHz (para a conta do volume). */
async function para16(x: Float32Array): Promise<Float32Array> {
  const ctx = new OfflineAudioContext(1, Math.max(1, Math.round((x.length * 16000) / SR)), 16000)
  const b = ctx.createBuffer(1, x.length, SR)
  b.copyToChannel(x as Float32Array<ArrayBuffer>, 0)
  const s = ctx.createBufferSource()
  s.buffer = b
  s.connect(ctx.destination)
  s.start()
  return (await ctx.startRendering()).getChannelData(0)
}

function guardar(s: number, x: Float32Array, x16: Float32Array) {
  const por = (a: PedacoIA, b: PedacoIA) => a.s - b.s
  p48 = [...p48, { s, x }].sort(por)
  p16 = [...p16, { s, x: x16 }].sort(por)
}

let rodando: Promise<void> | null = null
let cancelado = false
export function cancelarIA() {
  cancelado = true
}

/**
 * Manda para a IA o que falta de `quer` (tempo T). Cada intervalo vira um pedaço guardado só quando inteiro.
 * Resolve quando tudo voltou; com erro, o que já voltou fica guardado.
 */
export function melhorarComIA(quer: [number, number][]): Promise<void> {
  if (rodando) return rodando
  const falta = faltaIA(quer)
  if (!falta.length) return Promise.resolve()
  cancelado = false
  const tk = useEditor.getState().token
  const parar = () => cancelado || tk !== useEditor.getState().token
  const total = segundosDe(falta)
  let feito = 0
  useVozIA.setState({ fase: 'enviando', pct: 0, erro: '' })
  rodando = (async () => {
    try {
      // cada intervalo em pedaços de até 1 minuto, que se cruzam um pouco
      const tarefas: { iv: number; a: number; b: number }[] = []
      falta.forEach(([a, b], iv) => {
        const n = Math.max(1, Math.ceil((b - a) / PEDACO))
        const passo = (b - a) / n
        for (let k = 0; k < n; k++) tarefas.push({ iv, a: Math.max(a, a + k * passo - (k ? CRUZA : 0)), b: Math.min(b, a + (k + 1) * passo + (k < n - 1 ? CRUZA : 0)) })
      })
      const res = new Map<number, Float32Array>()
      let prox = 0
      const trabalhar = async () => {
        while (prox < tarefas.length) {
          const i = prox++
          const t = tarefas[i]
          const orig = await lerOriginal(t.a, t.b)
          if (parar()) throw new Error('Cancelado.')
          res.set(i, await isolar(orig, parar))
          feito += t.b - t.a
          useVozIA.setState({ pct: Math.min(0.99, feito / (total + CRUZA * (tarefas.length - falta.length) * 2)) })
          // o intervalo inteiro voltou: emenda os pedaços e guarda
          const dele = tarefas.map((x, k) => ({ ...x, k })).filter((x) => x.iv === t.iv)
          if (dele.every((x) => res.has(x.k))) {
            const [a, b] = falta[t.iv]
            const out = new Float32Array(Math.round((b - a) * SR))
            dele.forEach((x, j) => {
              const y = res.get(x.k)!
              const o = Math.round((x.a - a) * SR)
              const cruzaIni = j ? Math.round(CRUZA * 2 * SR) : 0
              for (let i = 0; i < y.length && o + i < out.length; i++) {
                // na parte que cruza com o pedaço de antes: passa de um para o outro
                const w = cruzaIni && i < cruzaIni ? i / cruzaIni : 1
                out[o + i] = out[o + i] * (1 - w) + y[i] * w
              }
            })
            if (parar()) throw new Error('Cancelado.')
            guardar(a, out, await para16(out))
            useVozIA.setState((s) => ({ versao: s.versao + 1 }))
          }
        }
      }
      await Promise.all(Array.from({ length: Math.min(JUNTOS, tarefas.length) }, trabalhar))
      useVozIA.setState({ fase: '', pct: 1 })
    } catch (e) {
      const msg = (e as Error).message || String(e)
      useVozIA.setState({ fase: msg === 'Cancelado.' ? '' : 'erro', erro: msg === 'Cancelado.' ? '' : msg })
      if (msg !== 'Cancelado.') throw e
    } finally {
      rodando = null
    }
  })()
  return rodando
}
