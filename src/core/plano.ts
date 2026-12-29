// Plano da exportação: o que vai para o gerador do XML (src/xml/gerarXml.ts). Porta da parte "plano" de exportar()
// (index.html) e de motionsParaPlano() (motion.js) do protótipo, no modo SOMENTE_VIDEO (o vídeo decupado em V1 + A1/A2,
// os inserts na V2, os motions na V3 e os efeitos sonoros deles). Sem DOM: o caminho de cada arquivo e os vídeos do banco
// já baixados chegam como funções.
import type { Camera, Corte, Insert, Motion as MotionXml, PlanoXml, Som } from '../xml/gerarXml'
import { CAMADAS_MAX, insDe, insRange, quadrosEmS, type Transicao } from './inserts'
import { MO_FPS, MO_H, MO_TPL, MO_W, type Motion } from './motion'
import { fonteDe } from './partes'
import { calcRanges, keptGroups, src2ed } from './trechos'
import type { Fala, Fonte, ItemRoteiro } from './tipos'
import { divisas, meiaCor, poses, sobrepoe, trechoVinheta, type Trechos, type Vinheta } from './vinheta'

const r3 = (x: number) => Math.round(x * 1000) / 1000

/**
 * Mídias coladas com transição (uma termina onde a outra começa): a que sai continua durante a transição, para não
 * aparecer a câmera no meio. A transição é a de entrada da que começa (ou a de saída da que termina).
 * - mesma camada: a que sai ganha "alem" (o MP4 desenha esse tanto a mais por baixo; no XML vira um Cross Dissolve
 *   entre as duas, com a sobra do arquivo da que sai) e a que entra fica "cruzada";
 * - camadas diferentes: a que sai fica mais longa; a de cima faz a transição (a que entra aparece, ou a que sai some).
 * Só vale para as mídias com o campo "transicoes" (as do protótipo ficam como eram).
 */
export function juntarColados(camadas: Insert[][]) {
  const JUNTA = 0.02
  const usados = new Set<Insert>()
  camadas.forEach((lista, cb) =>
    lista.forEach((B) => {
      if (!B.transicoes) return
      // a que termina aqui: primeiro na mesma camada, depois a de cima
      const ordem = [cb, ...camadas.map((_, c) => camadas.length - 1 - c).filter((c) => c !== cb)]
      let ca = -1
      let A: Insert | undefined
      for (const c of ordem) {
        A = camadas[c].find((x) => x !== B && x.transicoes && !usados.has(x) && Math.abs(x.fim - B.inicio) < JUNTA)
        if (A) {
          ca = c
          break
        }
      }
      if (!A) return
      const tr = B.transicoes.entrada ?? A.transicoes!.saida
      if (!tr) return
      let ext = quadrosEmS(tr.quadros)
      if (A.duracao != null) ext = Math.min(ext, A.duracao - (A.desde || 0) - (A.fim - A.inicio))
      // camadas diferentes: a que sai não pode passar por cima da seguinte da camada dela
      if (ca !== cb) {
        const prox = camadas[ca].filter((x) => x !== A && x.inicio >= A!.fim - JUNTA).reduce((m, x) => Math.min(m, x.inicio), Infinity)
        ext = Math.min(ext, prox - A.fim)
      }
      const q = Math.min(tr.quadros, Math.floor((ext * 30000) / 1001 + 1e-6))
      if (q < 1) return
      const trJ: Transicao = { ...tr, quadros: q }
      const dx = r3(quadrosEmS(q))
      usados.add(A)
      A.transicoes = { entrada: A.transicoes!.entrada, saida: null }
      if (ca === cb) {
        A.alem = dx
        B.transicoes = { entrada: trJ, saida: B.transicoes.saida }
        B.cruzada = true
      } else {
        A.fim = r3(A.fim + dx)
        if (cb > ca) B.transicoes = { entrada: trJ, saida: B.transicoes.saida }
        else {
          A.transicoes.saida = trJ
          B.transicoes = { entrada: null, saida: B.transicoes.saida }
        }
      }
    }),
  )
}

/** Um resto de mídia mais curto que isto vira um piscar: sai (s). */
const RESTO = 0.25
/**
 * As mídias sem os pedaços que ficariam embaixo de um momento de impacto (de, até, em s do vídeo): nele quem aparece é a pessoa. O que sobra
 * depois da cena segue de onde a mídia estaria.
 */
export function foraDasCenas<I extends Insert>(lista: I[], cenas: [number, number][]): I[] {
  return lista.flatMap((x) => {
    let ps: [number, number][] = [[x.inicio, x.fim]]
    for (const [a, b] of cenas)
      ps = ps.flatMap(([i, f]): [number, number][] => (a >= f || b <= i ? [[i, f]] : ([[i, a], [b, f]] as [number, number][]).filter(([p, q]) => q - p >= RESTO)))
    if (ps.length === 1 && ps[0][0] === x.inicio && ps[0][1] === x.fim) return [x]
    const L = x.fim - x.inicio
    return ps.map(([i, f]) => {
      const [comeca, acaba] = [i === x.inicio, f === x.fim]
      const y: I = { ...x, inicio: r3(i), fim: r3(f) }
      if (x.duracao != null && !comeca) y.desde = r3((x.desde ?? 0) + i - x.inicio)
      if (x.efeito) y.efeitoEm = [(i - x.inicio) / L, (f - x.inicio) / L]
      if (x.transicoes) y.transicoes = { entrada: comeca ? x.transicoes.entrada : null, saida: acaba ? x.transicoes.saida : null }
      if (!comeca) delete y.cruzada
      if (!acaba) delete y.alem
      return y
    })
  })
}
/** Quando cada momento de impacto está na tela: o começo e o fim (s do vídeo). */
export const janelasDasCenas = (ms: { m: Pick<Motion, 'tpl' | 'dur'>; inicio: number }[]): [number, number][] =>
  ms.filter(({ m }) => MO_TPL[m.tpl].cena).map(({ m, inicio }) => [r3(inicio), r3(r3(inicio) + r3(Math.max(1, Math.round(m.dur * MO_FPS)) / MO_FPS))])

/** Parte do vídeo (o que o plano usa de cada arquivo). */
export interface FontePlano extends Fonte {
  name: string
  size?: number
  w?: number
  h?: number
  assin?: string
  enq?: { z: number; ox: number; oy: number; c?: [number, number, number, number]; r?: number }
}

/** Vídeo do banco (Pixabay ou YouTube) já salvo na pasta do projeto. */
export interface ArquivoBanco {
  id: string | number
  nome: string
  tamanho: number
  largura: number
  altura: number
  duracao: number
}

/** Motion já renderizado (.mov) e o som dele (WAV), se houver. */
export interface MotionPronto {
  m: Motion
  arq: { nome: string; tamanho: number; caminho: string }
  som?: (Som & { tamanho?: number }) | null
}

/** Um arquivo da abertura ou do encerramento, já na pasta do projeto. */
export interface ArquivoVinheta {
  nome: string
  tamanho: number
  caminho: string
  largura: number
  altura: number
  /** Vídeo: a duração do arquivo e onde a vinheta começa nele (s). */
  duracao?: number
  desde?: number
  /** Imagem parada: quanto ela cresce do começo ao fim. */
  cresce?: number
}
/** A abertura ou o encerramento e os arquivos dele, o de baixo primeiro (a mídia da pessoa e, por cima, o título). */
export interface VinhetaPronta {
  v: Pick<Vinheta, 'lado' | 'passa'>
  camadas: ArquivoVinheta[]
  /** A imagem da cor que cobre a tela nas passagens preto e clarao. */
  cor?: ArquivoVinheta
}

export interface PendenteBanco {
  termo: unknown
  inicio: number
  fim: number
  pixabay?: { id: number; pagina: unknown; video: unknown } | null
  youtube?: { id: string; link: string; inicioNoVideo: number }
  nota: string
}

export interface CreditoYoutube {
  id: string
  titulo: string
  canal: string
  link: string
  licenca: 'CC BY'
}

export interface EntradaPlano {
  items: ItemRoteiro[]
  fontes: FontePlano[]
  fps?: number
  /** Caminho do arquivo no disco (o vídeo, os enviados e os do banco), pelo nome. */
  caminhoDe: (nome: string) => string
  /** Vídeo do banco já baixado desta fala (null = ainda não). */
  arquivoBanco: (it: Fala) => ArquivoBanco | null
  /** Vídeo do Pixabay escolhido na fala (stockHit). */
  stockHit: (it: Fala) => { id: number; pageURL?: unknown; video?: unknown } | null
  /** Vídeo do YouTube escolhido na fala (ytHit) e onde o trecho começa nele. */
  ytHit: (it: Fala) => { id: string; titulo: string; canal: string } | null
  ytInicio: (it: Fala) => number
  motions?: MotionPronto[]
  /** Efeitos sonoros ligados (botão "Sons" do Motion). */
  somOn?: boolean
  /** Quadro da sequência (1080×1920 no vídeo vertical). Sem ele: 1920×1080, como no protótipo. */
  quadro?: { w: number; h: number }
  /** Os trechos do vídeo com a abertura e o encerramento no lugar deles. Sem o campo: só a gravação. */
  trechos?: Trechos
  vinhetas?: VinhetaPronta[]
  /** As legendas animadas: um .mov com alfa do tamanho do vídeo todo (quadros = quantos ele tem). */
  legenda?: { nome: string; tamanho: number; caminho: string; quadros: number } | null
}

export interface ResultadoPlano {
  plano: PlanoXml & { camera: Camera }
  pendentes: PendenteBanco[]
  creditosYoutube: CreditoYoutube[]
  /** Falas mantidas (0 = nada para exportar). */
  nFalas: number
}

/** Nome do XML e da sequência: o nome do arquivo original sem extensão; com várias partes, "videoexported". */
export function nomeExportacao(fontes: { name: string }[]): string {
  return (fontes.length > 1 ? 'videoexported' : fontes.length ? fontes[0].name : 'video').replace(/\.[^.]+$/, '')
}

export function montarPlano(e: EntradaPlano): ResultadoPlano {
  const { items, fontes, fps } = e
  const OFF = 0
  const nome = nomeExportacao(fontes)
  const rows = items.filter((it): it is Fala => it.type === 'row' && it.start != null)
  const keep = rows.filter((it) => keptGroups(it, fontes, fps).length).sort((a, b) => a.start! - b.start!)
  const { ranges, edDur } = e.trechos ?? calcRanges(items, fontes, fps)
  // cada corte vem de um arquivo (parte): o tempo T da prévia vira o tempo dentro daquele arquivo
  const fs = fontes
  const cortes = ranges
    .filter((r) => !r.vazio)
    .map((r) => {
      const fi = fs.length ? fonteDe(fs, r.s) : 0
      const f = fs[fi]
      const s = Math.max(r.s, f.off)
      const en = Math.min(r.e, f.off + (f.dur || Infinity))
      return { seqInicio: r3(r.acc + (s - r.s)), seqFim: r3(r.acc + (en - r.s)), origemInicio: r3(s - f.off), camera: fi, _oIni: s, _oFim: en }
    })
    .filter((c) => c.seqFim > c.seqInicio)
  const seqDe = (t: number) => {
    for (const c of cortes) if (t >= c._oIni - 0.01 && t <= c._oFim + 0.01) return OFF + c.seqInicio + (t - c._oIni)
    return null
  }
  const seq = new Map<Fala, number | null>()
  for (const it of keep) seq.set(it, seqDe(keptGroups(it, fontes, fps)[0].s))
  const cortesOut: Corte[] = cortes.map((c) => ({ seqInicio: c.seqInicio, seqFim: c.seqFim, origemInicio: c.origemInicio, camera: c.camera }))
  // enquadramento de cada parte → Movimento do Premiere: Escala = zoom × "preencher o quadro" da sequência;
  // Posição: o enquadramento desloca o centro em frações do QUADRO (ox × largura do quadro, em pixels), e o Center do
  // XML é esse deslocamento dividido pelo tamanho ORIGINAL da mídia (Premiere_XML_guia.md). O protótipo gravava ox direto,
  // o que só acerta quando a mídia tem o tamanho do quadro.
  const QW = e.quadro?.w || 1920
  const QH = e.quadro?.h || 1080
  const cameras: Camera[] = fs.map((f) => {
    const cw = f.w || 1920
    const ch = f.h || 1080
    const q = f.enq || { z: 1, ox: 0, oy: 0 }
    const cobre = Math.max(QW / cw, QH / ch)
    return {
      nome: f.name, tamanho: f.size || 0, assinatura: f.assin || '', caminho: e.caminhoDe(f.name), duracao: r3(f.dur || 0), largura: cw, altura: ch,
      escala: r3(q.z * cobre * 100), centroX: Math.round(((q.ox * QW) / cw) * 1e6) / 1e6, centroY: Math.round(((q.oy * QH) / ch) * 1e6) / 1e6,
      ...(q.r ? { rotacao: Math.round(q.r * 100) / 100 } : {}),
    } as Camera
  })
  const broll: (Insert & { tamanho?: number; nota?: string })[] = []
  const pendentes: PendenteBanco[] = []
  const creditosYoutube: CreditoYoutube[] = []
  // camadas de cima (só mídias enviadas): cada uma vira uma faixa de vídeo acima da dos inserts
  const camadas: (Insert & { tamanho?: number; nota?: string })[][] = Array.from({ length: CAMADAS_MAX - 1 }, () => [])
  for (const it of keep) {
    const s0 = seq.get(it)
    if (s0 == null) continue
    for (let c = 1; c < CAMADAS_MAX; c++) {
      const vc = insDe(it, c) as (Record<string, unknown> & { kind: string; tr?: { e?: Transicao; d?: Transicao } }) | undefined
      const ir = vc && vc.kind === 'up' ? insRange(it, fontes, fps, c) : null
      const a = ir ? seqDe(ir[0]) : null
      const b = ir ? seqDe(ir[1]) : null
      if (!vc || a == null || b == null || b <= a) continue
      const nm = String(vc.name)
      const ini = r3(a)
      const ins: Insert & { tamanho?: number; nota?: string } = {
        nome: nm, tamanho: (vc.size as number) || 0, caminho: e.caminhoDe(nm), largura: (vc.w as number) || 1920, altura: (vc.h as number) || 1080,
        inicio: ini, fim: r3(ini + (b - a)), nota: 'Camada ' + (c + 1) + ' · ' + String(it.t || '').slice(0, 70),
      }
      if (vc.enq) ins.enq = vc.enq as Insert['enq']
      if (typeof vc.op === 'number') ins.op = vc.op
      if (vc.ef) ins.efeito = vc.ef as Insert['efeito']
      if (vc.aud && vc.isVideo) {
        ins.audio = true
        if (typeof vc.vol === 'number') ins.volume = vc.vol
      }
      if (vc.isVideo) {
        ins.duracao = r3((vc.dur as number) || b - a)
        ins.fps = 29.97
        const mi = Number(vc.mi) || 0
        if (mi > 0) ins.desde = r3(mi)
        if (ins.duracao - mi < ins.fim - ins.inicio) ins.fim = r3(ins.inicio + Math.max(0, ins.duracao - mi))
      }
      ins.transicoes = { entrada: vc.tr?.e ?? null, saida: vc.tr?.d ?? null }
      camadas[c - 1].push(ins)
    }
    const v = it.v as (Record<string, unknown> & { kind: string; ini?: number | null; q?: unknown }) | undefined
    if (!v) continue
    const n0 = broll.length
    let ini = r3(s0)
    let dur = Math.min(4, Math.max(3, it.end - it.start!))
    // insert vindo de uma seleção de palavras: entra exatamente sobre elas (mesmo trecho da prévia e da linha do tempo)
    const ir = insRange(it, fontes, fps)
    if (ir && v.ini != null) {
      const a = seqDe(ir[0])
      const b = seqDe(ir[1])
      if (a != null && b != null && b > a) {
        ini = r3(a)
        dur = b - a
      }
    }
    const txt = String(it.t || '')
    if (v.kind === 'up') {
      const nm = String(v.name)
      const b: Insert & { tamanho?: number; nota?: string } = {
        nome: nm, tamanho: (v.size as number) || 0, caminho: e.caminhoDe(nm), largura: (v.w as number) || 1920, altura: (v.h as number) || 1080,
        inicio: ini, fim: r3(ini + dur), nota: txt.slice(0, 80),
      }
      if (v.enq) b.enq = v.enq as Insert['enq']
      if (typeof v.op === 'number') b.op = v.op
      if (v.ef) b.efeito = v.ef as Insert['efeito']
      if (v.aud && v.isVideo) {
        b.audio = true
        if (typeof v.vol === 'number') b.volume = v.vol
      }
      if (v.isVideo) {
        b.duracao = r3((v.dur as number) || dur)
        b.fps = 29.97
        const mi = Number(v.mi) || 0
        if (mi > 0) b.desde = r3(mi)
        if (b.duracao - mi < b.fim - b.inicio) b.fim = r3(b.inicio + Math.max(0, b.duracao - mi))
      }
      broll.push(b)
    } else if (v.kind === 'stock' && e.arquivoBanco(it)) {
      // vídeo do banco já baixado para a pasta "inserts" do projeto
      const a = e.arquivoBanco(it)!
      const b = {
        nome: a.nome, tamanho: a.tamanho, caminho: e.caminhoDe(a.nome), largura: a.largura, altura: a.altura, inicio: ini, fim: r3(ini + dur),
        duracao: r3(a.duracao || dur), fps: 29.97, nota: 'Pixabay ' + a.id + ' · ' + txt.slice(0, 70),
      }
      if (b.duracao < b.fim - b.inicio) b.fim = r3(b.inicio + b.duracao)
      broll.push(b)
    } else if (v.kind === 'yt' && e.arquivoBanco(it)) {
      const a = e.arquivoBanco(it)!
      const hy = e.ytHit(it)!
      const b = {
        nome: a.nome, tamanho: a.tamanho, caminho: e.caminhoDe(a.nome), largura: a.largura, altura: a.altura, inicio: ini, fim: r3(ini + dur),
        duracao: r3(a.duracao || dur), fps: 29.97, nota: 'YouTube CC ' + hy.id + ' · ' + hy.canal + ' · ' + txt.slice(0, 60),
      }
      if (b.duracao < b.fim - b.inicio) b.fim = r3(b.inicio + b.duracao)
      broll.push(b)
      creditosYoutube.push({ id: hy.id, titulo: hy.titulo, canal: hy.canal, link: 'https://www.youtube.com/watch?v=' + hy.id, licenca: 'CC BY' })
    } else if (v.kind === 'yt') {
      const hy = e.ytHit(it)
      if (hy) pendentes.push({ termo: v.q, inicio: ini, fim: r3(ini + dur), youtube: { id: hy.id, link: 'https://www.youtube.com/watch?v=' + hy.id, inicioNoVideo: e.ytInicio(it) }, nota: txt.slice(0, 80) })
    } else if (v.kind === 'stock') {
      const hit = e.stockHit(it)
      pendentes.push({ termo: v.q, inicio: ini, fim: r3(ini + dur), pixabay: hit ? { id: hit.id, pagina: hit.pageURL, video: hit.video } : null, nota: txt.slice(0, 80) })
    }
    // transições escolhidas na plataforma (sem nenhuma: corte seco)
    if (broll.length > n0) {
      const tr = v.tr as { e?: Transicao; d?: Transicao } | undefined
      broll[broll.length - 1].transicoes = { entrada: tr?.e ?? null, saida: tr?.d ?? null }
    }
  }
  const cenas = janelasDasCenas((e.motions ?? []).map(({ m }) => ({ m, inicio: OFF + src2ed(ranges, edDur, m.srcT) })))
  if (cenas.length) for (const l of [broll, ...camadas]) l.splice(0, l.length, ...foraDasCenas(l, cenas))
  const plano: ResultadoPlano['plano'] = {
    nome, inicioConteudo: OFF, camera: cameras[0], cameras, cortes: cortesOut, broll, brollDissolveQuadros: 12,
  }
  if (e.quadro) plano.quadro = { w: QW, h: QH }
  // só até a camada mais alta com mídia (sem camadas extras, o plano fica como o do protótipo)
  while (camadas.length && !camadas[camadas.length - 1].length) camadas.pop()
  if (camadas.length) plano.brollCamadas = camadas.map((l) => l.sort((x, y) => x.inicio - y.inicio))
  juntarColados([broll, ...camadas])
  // motions: .mov com alfa na V3, sem dissolve, no formato do vídeo (deitado ou em pé); o som vai numa faixa de áudio própria
  const [mw, mh] = QH > QW ? [MO_H, MO_W] : [MO_W, MO_H]
  plano.motions = (e.motions || [])
    .slice()
    .sort((a, b) => a.m.srcT - b.m.srcT)
    .map(({ m, arq, som }) => {
      const ini = r3(OFF + src2ed(ranges, edDur, m.srcT))
      const fr = Math.max(1, Math.round(m.dur * MO_FPS))
      const du = r3(fr / MO_FPS)
      const o: MotionXml & { tamanho: number; nota: string } = {
        nome: arq.nome, tamanho: arq.tamanho, caminho: arq.caminho, largura: mw, altura: mh, inicio: ini, fim: r3(Math.min(ini + du, OFF + edDur)),
        duracao: du, fps: 29.97,
        nota: MO_TPL[m.tpl].n + ' · ' + Object.entries(m.campos).filter(([k]) => k !== 'pos').map(([, v]) => String(v).replace(/\n/g, ' / ')).join(' — ').slice(0, 90),
      }
      if (som && m.som !== false && e.somOn !== false) o.som = som
      return o
    })
  const vinhetas = faixasDasVinhetas(e.vinhetas ?? [], { ranges, edDur }, QW / QH)
  if (vinhetas.length) plano.vinhetas = vinhetas
  if (e.legenda) {
    const { nome, tamanho, caminho, quadros } = e.legenda
    // (o meio quadro a mais: a conta da duração arredonda para baixo)
    const clipe: Insert & { tamanho: number; nota: string } = { nome, tamanho, caminho, largura: QW, altura: QH, inicio: OFF, fim: r3(OFF + edDur), duracao: ((quadros + 0.5) * 1001) / 30000, fps: 29.97, nota: 'Legendas animadas' }
    plano.legenda = clipe
  }
  return { plano, pendentes, creditosYoutube, nFalas: keep.length }
}

/** As faixas da abertura e do encerramento: uma para cada camada deles e, na mais alta, a cor da passagem. `ar` = a proporção do quadro. */
function faixasDasVinhetas(prontas: VinhetaPronta[], { ranges, edDur }: Trechos, ar: number): Insert[][] {
  const n = Math.max(0, ...prontas.map((p) => p.camadas.length))
  const faixas: Insert[][] = Array.from({ length: n + 1 }, () => [])
  const some = (s?: number): Transicao | null => (s ? { tipo: 'dissolve', quadros: Math.round((s * 30000) / 1001) } : null)
  for (const { v, camadas, cor } of prontas) {
    const r = trechoVinheta(ranges, v.lado)
    if (!r) continue
    const { tipo } = v.passa
    const nota = v.lado === 'abre' ? 'Abertura' : 'Encerramento'
    const clipe = ({ nome, tamanho, caminho, largura, altura }: ArquivoVinheta, inicio: number, fim: number) => ({ nome, tamanho, caminho, largura, altura, inicio: r3(inicio), fim: r3(fim), nota })
    camadas.forEach((a, k) => {
      const c: Insert = clipe(a, r.acc, r.acc + (r.e - r.s))
      if (a.duracao) {
        c.duracao = a.duracao
        c.fps = 29.97
        if (a.desde) c.desde = r3(a.desde)
      }
      const some2 = sobrepoe(tipo) && tipo !== 'slide'
      c.transicoes = { entrada: some2 ? some(r.pre) : null, saida: some2 ? some(r.pos) : null }
      const anima = poses(r, tipo, a.cresce)
      if (anima.length) c.anima = anima
      // o que passa das laterais do quadro não pode aparecer quando ela anda para o lado
      const sobra = 1 - ar / (a.largura / a.altura)
      if (tipo === 'slide' && sobra > 1e-3) c.enq = { z: 1, ox: 0, oy: 0, c: [sobra / 2, 0, sobra / 2, 0] }
      faixas[k].push(c)
    })
    const meia = meiaCor(r, v.passa)
    if (cor && meia) {
      const tr = some(meia)
      for (const x of divisas(r, edDur)) faixas[n].push({ ...clipe(cor, x - meia, x + meia), transicoes: { entrada: tr, saida: tr } })
    }
  }
  while (faixas.length && !faixas[faixas.length - 1].length) faixas.pop()
  return faixas.map((l) => l.sort((a, b) => a.inicio - b.inicio))
}
