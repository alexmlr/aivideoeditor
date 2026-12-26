// Os WAVs (48 kHz, 16 bits) que o XML usa:
//   a voz tratada de uma parte, do tamanho do arquivo original: entra no lugar do som da câmera, com os mesmos cortes. Assim dá
//   para esticar ou encurtar um corte no Premiere sem perder o tratamento;
//   a trilha (do tamanho do vídeo editado) e cada efeito sonoro, já com o volume deles.
import { Tratador } from '../core/audio/agenda'
import { misturar, type EfeitoNoVideo, type Mistura } from '../core/audio/sons'
import type { VozExportar } from '../editor/vozEstado'
import { lerArquivo } from './pasta'

const SR = 48000
const BLOCO = 10 * SR

/** Muda quando os ajustes mudam: com os mesmos, o WAV que já está na pasta serve. */
export async function marcaVoz(voz: VozExportar): Promise<string> {
  const ia = voz.ia ? [voz.ia.faixas, voz.ia.pedacos.map((p) => [p.s, p.x.length]), voz.ia.forca, voz.ia.remendos?.map((m) => [m.id, Math.round(m.s * 1000)])] : null
  const txt = JSON.stringify([2, voz.ligada, voz.ajustes, voz.agenda.map((g) => [g.s, g.parte, g.pre, g.vol, g.k].map((v) => Math.round(v * 1000))), voz.perfis.map((p) => [p.entradaDb, p.psd[10], p.psd[60], p.zumb]), voz.extras, ia])
  return marcaDe(txt)
}
async function marcaDe(txt: string): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt)))
  return Array.from(h.slice(0, 4)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

function cabecalho(n: number): ArrayBuffer {
  const dv = new DataView(new ArrayBuffer(44))
  const s = (p: number, x: string) => [...x].forEach((c, i) => dv.setUint8(p + i, c.charCodeAt(0)))
  s(0, 'RIFF')
  dv.setUint32(4, 36 + n * 4, true)
  s(8, 'WAVEfmt ')
  dv.setUint32(16, 16, true)
  dv.setUint16(20, 1, true)
  dv.setUint16(22, 2, true)
  dv.setUint32(24, SR, true)
  dv.setUint32(28, SR * 4, true)
  dv.setUint16(32, 4, true)
  dv.setUint16(34, 16, true)
  s(36, 'data')
  dv.setUint32(40, n * 4, true)
  return dv.buffer
}

interface Destino {
  pasta: FileSystemDirectoryHandle
  /** Caminho na pasta do projeto (ex.: "audio/x.wav"). */
  rel: string
  prog?: (p: number) => void
  parar?: () => boolean
}
/** Grava `total` amostras, um pedaço de cada vez (`pedaco` recebe quantas já foram). O que já está na pasta não é refeito. */
async function gravarWav({ pasta, rel, prog, parar }: Destino, total: number, pedaco: (ja: number) => Promise<[Float32Array, Float32Array]>): Promise<{ duracao: number }> {
  const res = { duracao: total / SR }
  if (await lerArquivo(pasta, rel, 44 + total * 4)) return res
  const partes = rel.split('/')
  const nome = partes.pop()!
  let dir = pasta
  for (const p of partes) dir = await dir.getDirectoryHandle(p, { create: true })
  const w = await (await dir.getFileHandle(nome, { create: true })).createWritable()
  try {
    await w.write(cabecalho(total))
    for (let ja = 0; ja < total; ) {
      if (parar?.()) throw new Error('Cancelado.')
      const [l, r] = await pedaco(ja)
      const out = new Int16Array(l.length * 2)
      for (let i = 0; i < l.length; i++) {
        out[i * 2] = Math.round(Math.max(-1, Math.min(1, l[i])) * 32767)
        out[i * 2 + 1] = Math.round(Math.max(-1, Math.min(1, r[i])) * 32767)
      }
      await w.write(out)
      ja += l.length
      prog?.(ja / total)
    }
    await w.close()
  } catch (e) {
    // (o arquivo não fica pela metade)
    await w.abort().catch(() => undefined)
    await dir.removeEntry(nome).catch(() => undefined)
    throw e
  }
  return res
}

export interface PedidoWav extends Destino {
  arquivo: Blob
  duracao: number
  /** Onde a parte começa no tempo T. */
  off: number
  voz: VozExportar
}

export async function gravarVozTratada(o: PedidoWav): Promise<{ duracao: number }> {
  const total = Math.max(1, Math.round(o.duracao * SR))
  const Mb = await import('mediabunny')
  const inp = new Mb.Input({ formats: Mb.ALL_FORMATS, source: new Mb.BlobSource(o.arquivo) })
  const faixa = await inp.getPrimaryAudioTrack()
  if (!faixa || !(await faixa.canDecode())) throw new Error('o navegador não decodifica o áudio do vídeo')
  const sink = new Mb.AudioBufferSink(faixa)
  const tr = new Tratador(SR, o.voz.perfis, o.voz.ajustes, o.voz.agenda, o.voz.extras, o.voz.ia, o.voz.ligada)
  const at = tr.cadeia.atraso
  // a cadeia atrasa o som: entra o mesmo tanto a mais no fim, e o começo dela é jogado fora
  let lido = 0
  try {
    return await gravarWav(o, total, async () => {
      const n = Math.min(BLOCO, total + at - lido)
      const a = lido / SR
      const b = a + n / SR
      const ctx = new OfflineAudioContext(2, n, SR)
      if (a < o.duracao)
        for await (const wb of sink.buffers(Math.max(0, a - 0.1), b)) {
          const v0 = Math.max(wb.timestamp, a)
          const v1 = Math.min(wb.timestamp + wb.duration, b)
          if (v1 - v0 <= 1e-4) continue
          const src = ctx.createBufferSource()
          src.buffer = wb.buffer
          src.connect(ctx.destination)
          src.start(v0 - a, v0 - wb.timestamp, v1 - v0)
        }
      const buf = await ctx.startRendering()
      const l = new Float32Array(n)
      const r = new Float32Array(n)
      const base = lido
      tr.processar(buf.getChannelData(0), buf.getChannelData(1), l, r, (i) => o.off + (base + i) / SR)
      const pula = Math.max(0, at - lido)
      lido += n
      return [l.subarray(pula), r.subarray(pula)]
    })
  } finally {
    ;(inp as unknown as { dispose?: () => void }).dispose?.()
  }
}

/** O volume da trilha ao longo do vídeo, para saber se o WAV que já está na pasta serve. */
const curva = (m: Mistura) => Array.from({ length: Math.ceil(m.dur * 20) }, (_, i) => Math.round(m.trilha!.ganho(i / 20) * 1e4))
/** A trilha inteira, repetida até o fim do vídeo e com o volume já aplicado. */
export async function gravarTrilha(d: Omit<Destino, 'rel'>, mix: Mistura): Promise<{ nome: string; duracao: number }> {
  const nome = 'trilha_' + (await marcaDe(JSON.stringify([mix.trilha!.som, mix.dur, curva(mix)]))) + '.wav'
  const so = { ...mix, efeitos: [] }
  const total = Math.max(1, Math.round(mix.dur * SR))
  const { duracao } = await gravarWav({ ...d, rel: 'audio/' + nome }, total, async (ja) => {
    const n = Math.min(BLOCO, total - ja)
    const l = new Float32Array(n)
    const r = new Float32Array(n)
    misturar(so, SR, ja, l, r)
    return [l, r]
  })
  return { nome, duracao }
}
/** Um efeito sonoro com o volume já aplicado (o mesmo som, no mesmo volume, é um arquivo só). */
export async function gravarEfeito(d: Omit<Destino, 'rel'>, e: EfeitoNoVideo, apelido: string): Promise<{ nome: string; duracao: number }> {
  const nome = 'efeito_' + apelido + '_' + (await marcaDe(e.som + '|' + e.g.toFixed(4))) + '.wav'
  const { duracao } = await gravarWav({ ...d, rel: 'audio/' + nome }, e.l.length, async () => [e.l.map((v) => v * e.g), e.r.map((v) => v * e.g)])
  return { nome, duracao }
}
