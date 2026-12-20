// Voz tratada de uma parte num WAV (48 kHz, 16 bits), do tamanho do arquivo original: no XML ele entra no lugar do som da
// câmera, com os mesmos cortes. Assim dá para esticar ou encurtar um corte no Premiere sem perder o tratamento.
import { Tratador } from '../core/audio/agenda'
import type { VozExportar } from '../editor/vozEstado'
import { lerArquivo } from './pasta'

const SR = 48000
const BLOCO = 10 * SR

/** Muda quando os ajustes mudam: com os mesmos, o WAV que já está na pasta serve. */
export async function marcaVoz(voz: VozExportar): Promise<string> {
  const ia = voz.ia ? [voz.ia.faixas, voz.ia.pedacos.map((p) => [p.s, p.x.length])] : null
  const txt = JSON.stringify([1, voz.ajustes, voz.agenda.map((g) => [g.s, g.parte, g.pre, g.vol, g.k].map((v) => Math.round(v * 1000))), voz.perfis.map((p) => [p.entradaDb, p.psd[10], p.psd[60]]), voz.extras, ia])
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

export interface PedidoWav {
  pasta: FileSystemDirectoryHandle
  /** Caminho na pasta do projeto (ex.: "audio/x.wav"). */
  rel: string
  arquivo: Blob
  duracao: number
  /** Onde a parte começa no tempo T. */
  off: number
  voz: VozExportar
  prog: (p: number) => void
  parar?: () => boolean
}

export async function gravarVozTratada(o: PedidoWav): Promise<{ tamanho: number; duracao: number }> {
  const total = Math.max(1, Math.round(o.duracao * SR))
  const res = { tamanho: 44 + total * 4, duracao: total / SR }
  if (await lerArquivo(o.pasta, o.rel, res.tamanho)) return res
  const Mb = await import('mediabunny')
  const inp = new Mb.Input({ formats: Mb.ALL_FORMATS, source: new Mb.BlobSource(o.arquivo) })
  const faixa = await inp.getPrimaryAudioTrack()
  if (!faixa || !(await faixa.canDecode())) throw new Error('o navegador não decodifica o áudio do vídeo')
  const sink = new Mb.AudioBufferSink(faixa)
  const tr = new Tratador(SR, o.voz.perfis, o.voz.ajustes, o.voz.agenda, o.voz.extras, o.voz.ia)
  const at = tr.cadeia.atraso
  const partes = o.rel.split('/')
  const nome = partes.pop()!
  let dir = o.pasta
  for (const p of partes) dir = await dir.getDirectoryHandle(p, { create: true })
  const w = await (await dir.getFileHandle(nome, { create: true })).createWritable()
  try {
    await w.write(cabecalho(total))
    // a cadeia atrasa o som: entra o mesmo tanto a mais no fim, e o começo dela é jogado fora
    let lido = 0
    let escrito = 0
    while (escrito < total) {
      if (o.parar?.()) throw new Error('Cancelado.')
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
      const out = new Int16Array(Math.max(0, n - pula) * 2)
      for (let i = pula, k = 0; i < n; i++) {
        out[k++] = Math.round(Math.max(-1, Math.min(1, l[i])) * 32767)
        out[k++] = Math.round(Math.max(-1, Math.min(1, r[i])) * 32767)
      }
      await w.write(out)
      lido += n
      escrito += out.length / 2
      o.prog(escrito / total)
    }
    await w.close()
  } catch (e) {
    await w.abort().catch(() => undefined)
    await dir.removeEntry(nome).catch(() => undefined)
    throw e
  } finally {
    ;(inp as unknown as { dispose?: () => void }).dispose?.()
  }
  return res
}
