// Os WAVs (48 kHz, 16 bits) que o XML usa:
//   a voz tratada de uma parte, do tamanho do arquivo original: entra no lugar do som da câmera, com os mesmos cortes. Assim dá
//   para esticar ou encurtar um corte no Premiere sem perder o tratamento;
//   a voz dos blocos com outra velocidade, um depois do outro, já no passo de cada um e com o mesmo tom: o programa não precisa esticar nada;
//   a trilha (do ponto em que ela entra até o fim), cada efeito sonoro e o som da abertura e do encerramento, já com o volume deles e
//   com a troca de um pelo outro;
//   a voz dublada num idioma, do começo ao fim do vídeo, com cada fala no lugar dela.
import { Tratador } from '../core/audio/agenda'
import { duraNoVideo, misturar, type EfeitoNoVideo, type Mistura } from '../core/audio/sons'
import type { VozExportar } from '../editor/vozEstado'
import type { Corte } from '../xml/gerarXml'
import { lerArquivo } from './pasta'
import { ARQ_LADO } from './vinhetas'
import { VozDosCortes, VozTratada, type SomDaCamera } from './vozCortes'

const SR = 48000
const BLOCO = 10 * SR
const FPS = 30000 / 1001

/** Muda quando os ajustes mudam: com os mesmos, o WAV que já está na pasta serve. */
export async function marcaVoz(voz: VozExportar): Promise<string> {
  const ia = voz.ia ? [voz.ia.faixas, voz.ia.pedacos.map((p) => [p.s, p.x.length]), voz.ia.forca, voz.ia.remendos?.map((m) => [m.id, Math.round(m.s * 1000)])] : null
  const txt = JSON.stringify([2, voz.ligada, voz.ajustes, voz.agenda.map((g) => [g.s, g.parte, g.pre, g.vol, g.k].map((v) => Math.round(v * 1000))), voz.perfis.map((p) => [p.entradaDb, p.psd[10], p.psd[60], p.zumb]), voz.extras, ia])
  return marcaDe(txt)
}
async function marcaDe(...partes: BlobPart[]): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', await new Blob(partes).arrayBuffer()))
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

/** Quanto som a mais fica antes e depois de cada bloco (quadros): dá para puxar um pouco a ponta dele no programa de edição. */
const SOBRA = 15
/**
 * A voz dos cortes com outra velocidade, um depois do outro num arquivo só. `lugar` = onde cada um começa nele (s), num começo de quadro.
 */
export async function gravarVozNaVelocidade(
  d: Omit<Destino, 'rel'>,
  cortes: Corte[],
  partes: { arquivo: Blob; off: number; marca: string }[],
  voz: VozExportar | null,
  apelido: string,
): Promise<{ nome: string; duracao: number; lugar: number[] }> {
  let q = 0
  const lugar: number[] = []
  const lista = cortes.map((c): Corte => {
    const a = q
    q += Math.ceil((c.seqFim - c.seqInicio) * FPS) + 2 * SOBRA
    lugar.push((a + SOBRA) / FPS)
    return { seqInicio: a / FPS, seqFim: q / FPS, origemInicio: c.origemInicio - (SOBRA / FPS) * (c.vel ?? 1), camera: c.camera ?? 0, vel: c.vel }
  })
  const nome = apelido + '_velocidade_' + (await marcaDe(JSON.stringify([lista, partes.map((p) => [p.off, p.marca]), voz && (await marcaVoz(voz))]))) + '.wav'
  const total = Math.round((q / FPS) * SR)
  const Mb = await import('mediabunny')
  const abertos: { dispose?: () => void }[] = []
  const sons = new Map<number, SomDaCamera | null>()
  for (const k of new Set(lista.map((c) => c.camera!))) {
    const inp = new Mb.Input({ formats: Mb.ALL_FORMATS, source: new Mb.BlobSource(partes[k].arquivo) })
    abertos.push(inp as unknown as { dispose?: () => void })
    const faixa = await inp.getPrimaryAudioTrack()
    sons.set(k, faixa && (await faixa.canDecode()) ? new Mb.AudioBufferSink(faixa) : null)
  }
  const crua = new VozDosCortes({ cortes: lista, som: (k) => sons.get(k) ?? null, off: (k) => partes[k].off, ia: voz?.ia, passagens: true })
  const tratada = voz && new VozTratada(crua, voz)
  try {
    const { duracao } = await gravarWav({ ...d, rel: 'audio/' + nome }, total, async (ja) => {
      const n = Math.min(BLOCO, total - ja)
      if (tratada) return tratada.pedaco(ja, ja + n)
      const ctx = new OfflineAudioContext(2, n, SR)
      await crua.ligar(ctx, ja / SR, (ja + n) / SR)
      const b = await ctx.startRendering()
      return [b.getChannelData(0), b.getChannelData(1)]
    })
    return { nome, duracao, lugar }
  } finally {
    abertos.forEach((x) => x.dispose?.())
  }
}

/** O volume da trilha ao longo do vídeo, para saber se o WAV que já está na pasta serve. */
const curva = (m: Mistura) => Array.from({ length: Math.ceil(m.dur * 20) }, (_, i) => Math.round(m.trilha!.ganho(i / 20) * 1e4))
/** A trilha inteira, de onde ela entra (`inicio`) até onde acaba, repetida se precisar e com o volume já aplicado. */
export async function gravarTrilha(d: Omit<Destino, 'rel'>, mix: Mistura): Promise<{ nome: string; duracao: number; inicio: number }> {
  const { som, desde, ate, zero } = mix.trilha!
  const nome = 'trilha_' + (await marcaDe(JSON.stringify([som, mix.dur, zero, curva(mix)]))) + '.wav'
  const so = { ...mix, efeitos: [] }
  // (parte do começo de um quadro: no programa de edição, ela fica exatamente no lugar)
  const inicio = Math.floor(desde * FPS + 1e-6) / FPS
  const i0 = Math.round(inicio * SR)
  const total = Math.max(1, Math.round(ate * SR) - i0)
  const { duracao } = await gravarWav({ ...d, rel: 'audio/' + nome }, total, async (ja) => {
    const n = Math.min(BLOCO, total - ja)
    const l = new Float32Array(n)
    const r = new Float32Array(n)
    misturar(so, SR, i0 + ja, l, r)
    return [l, r]
  })
  return { nome, duracao, inicio }
}
/** A voz dublada inteira: começa junto com o vídeo, com cada fala na hora dela. */
export async function gravarVozDublada(d: Omit<Destino, 'rel'>, falas: EfeitoNoVideo[], dur: number, apelido: string): Promise<{ nome: string; duracao: number }> {
  // (cem pontos por segundo de cada som bastam para saber se é o mesmo)
  const nome = apelido + '_' + (await marcaDe(JSON.stringify([dur, falas.map((e) => [Math.round(e.t * 1000), e.l.length, e.g.toFixed(4)])]), ...falas.map((e) => e.l.filter((_, i) => i % 480 === 0) as Float32Array<ArrayBuffer>))) + '.wav'
  const total = Math.max(1, Math.round(dur * SR))
  const { duracao } = await gravarWav({ ...d, rel: 'audio/' + nome }, total, async (ja) => {
    const n = Math.min(BLOCO, total - ja)
    const l = new Float32Array(n)
    const r = new Float32Array(n)
    misturar({ dur, trilha: null, efeitos: falas }, SR, ja, l, r)
    return [l, r]
  })
  return { nome, duracao }
}
/** Um efeito sonoro com o volume já aplicado (o mesmo som, no mesmo volume, é um arquivo só). O som de uma vinheta sai com a entrada e
 *  a saída dele já feitas, e quem diz se o arquivo da pasta serve é o próprio som. */
export async function gravarEfeito(d: Omit<Destino, 'rel'>, e: EfeitoNoVideo, apelido: string): Promise<{ nome: string; duracao: number }> {
  if (e.vinheta) {
    const l = new Float32Array(Math.max(1, Math.round(duraNoVideo(e, SR) * SR)))
    const r = new Float32Array(l.length)
    misturar({ dur: 0, trilha: null, efeitos: [e] }, SR, Math.round(e.t * SR), l, r)
    const nome = 'som_' + ARQ_LADO[e.vinheta] + '_' + (await marcaDe(l, r)) + '.wav'
    const { duracao } = await gravarWav({ ...d, rel: 'audio/' + nome }, l.length, async () => [l, r])
    return { nome, duracao }
  }
  const nome = 'efeito_' + apelido + '_' + (await marcaDe(e.som + '|' + e.g.toFixed(4))) + '.wav'
  const { duracao } = await gravarWav({ ...d, rel: 'audio/' + nome }, e.l.length, async () => [e.l.map((v) => v * e.g), e.r.map((v) => v * e.g)])
  return { nome, duracao }
}
