// O que muda de uma fala para outra: nivelar o volume entre elas, o volume escolhido em cada uma e os respiros entre as
// palavras (os tempos vêm da transcrição). Vira uma lista de trechos no tempo T, usada igual na prévia e na exportação.
import { fonteDe } from '../partes'
import { noEd } from '../trechos'
import type { Fala, Fonte, Intervalo, ItemRoteiro } from '../tipos'
import type { AjustesAudio, ConsertoAudio, ControleAudio, TrechoAudio } from './ajustes'
import { CadeiaVoz, type AjustesCadeia, type PerfilParte } from './cadeia'
import { aplicarIA, cursorIA, temIA, type Remendo, type VozIA } from './ia'
import { energiaK, lufs, picos, type Analise, type ParteMedir } from './medir'

/** Fala sem som (botão de mudo). */
export const MUDO = -60
/** Volume da fala: até onde o controle vai (dB). */
export const VOL_MAX = 12

export interface TrechoGanho {
  /** Começo (tempo T); vale até o começo do próximo. */
  s: number
  parte: number
  /** Antes do compressor (nivelar as falas), em dB. */
  pre: number
  /** Depois dele (volume da fala e respiros), em dB. */
  vol: number
  /** Trecho com tratamento próprio em que este ponto cai (1, 2...; 0 = nenhum). */
  k: number
}

/** O que um trecho muda na cadeia (o resto vem dos ajustes do vídeo). */
export type AjusteTrecho = Partial<Pick<AjustesCadeia, 'ruido' | 'eco' | 'ronco' | 'sibilo' | 'eq'>>

/** Os ajustes de cada trecho, na ordem de `k` (k = 1 é o primeiro). */
export function ajustesDosTrechos(a: Pick<AjustesAudio, 'trechos' | 'eq'>): AjusteTrecho[] {
  return (a.trechos || []).map((t) => {
    const o: AjusteTrecho = {}
    if (t.ruido != null) o.ruido = t.ruido
    if (t.eco != null) o.eco = t.eco
    if (t.ronco != null) o.ronco = t.ronco
    if (t.sibilo != null) o.sibilo = t.sibilo
    if (t.eq) o.eq = a.eq.map((p, i) => ({ f: p.f, g: t.eq![i] })) as AjustesCadeia['eq']
    return o
  })
}

/** O trecho (1, 2...; 0 = nenhum) que tem o tempo t. Com trechos por cima um do outro, vale o mais novo. */
export function trechoEm(trechos: Pick<TrechoAudio, 't'>[], t: number): number {
  for (let k = trechos.length - 1; k >= 0; k--) if (trechos[k].t.some(([a, b]) => t >= a && t < b)) return k + 1
  return 0
}

/** Espaço entre palavras que conta como respiro (s) e a folga deixada em volta das palavras. */
const RESPIRO_MIN = 0.12
const FOLGA_ANTES = 0.05
const FOLGA_DEPOIS = 0.08

/** Quanto nivelar esta fala (dB). */
export function nivelar(falas: Record<number, number>, voz: number, uid: number | undefined, quanto: number): number {
  const v = uid != null ? falas[uid] : undefined
  if (v == null || !isFinite(v) || !isFinite(voz)) return 0
  return Math.max(-9, Math.min(9, voz - v)) * (quanto / 100)
}

const queda = (respiros: number) => (respiros > 0 ? -(4 + 0.2 * respiros) : 0)

export function montarAgenda(
  items: ItemRoteiro[],
  fontes: Fonte[],
  analise: Pick<Analise, 'partes' | 'falas'>,
  a: Pick<AjustesAudio, 'respiros' | 'falas'> & { trechos?: TrechoAudio[] },
): TrechoGanho[] {
  const vozes: { s: number; e: number; parte: number; pre: number; vol: number }[] = []
  for (const it of items) {
    if (it.type !== 'row' || it.start == null || it.silencio) continue
    const parte = fontes.length > 1 ? fonteDe(fontes, it.start) : 0
    const pre = nivelar(analise.falas, analise.partes[parte]?.voz ?? NaN, it.uid, a.falas)
    const vol = it.vol || 0
    const ws = it.words?.length ? it.words : [{ s: it.start, e: it.end }]
    for (const w of ws) {
      const u = vozes[vozes.length - 1]
      const s = Math.max(0, w.s - FOLGA_ANTES)
      const e = w.e + FOLGA_DEPOIS
      if (u && u.parte === parte && u.pre === pre && u.vol === vol && s >= u.s && s - u.e < RESPIRO_MIN) u.e = Math.max(u.e, e)
      else vozes.push({ s, e, parte, pre, vol })
    }
  }
  vozes.sort((x, y) => x.s - y.s)
  // `resp`: entre as palavras (o respiro abaixa ali, se pedido)
  type Ponto = Omit<TrechoGanho, 'k'> & { resp: boolean }
  const base: Ponto[] = []
  vozes.forEach((v, i) => {
    base.push({ s: v.s, parte: v.parte, pre: v.pre, vol: v.vol, resp: false })
    const n = vozes[i + 1]
    if (v.vol > MUDO && (!n || n.s - v.e >= RESPIRO_MIN)) base.push({ s: v.e, parte: v.parte, pre: v.pre, vol: v.vol, resp: true })
  })
  // com várias partes, o perfil de ruído troca no começo do arquivo, e não na primeira palavra dele
  if (fontes.length > 1)
    fontes.forEach((f, i) => {
      const n = base.find((x) => x.parte === i)
      if (n && n.s > f.off) base.push({ ...n, s: f.off, resp: n.vol > MUDO })
    })
  base.sort((x, y) => x.s - y.s)
  // os trechos com tratamento próprio: um ponto em cada borda, com o que já valia ali
  const tr = a.trechos || []
  if (tr.length && base.length) {
    const bordas = tr.flatMap((t) => t.t.flat())
    for (const b of bordas) {
      const g = b < base[0].s ? { ...base[0], resp: base[0].vol > MUDO } : base[ganhoEm(base as unknown as TrechoGanho[], b)]
      base.push({ ...g, s: b })
    }
    base.sort((x, y) => x.s - y.s)
  }
  const out: TrechoGanho[] = []
  for (const g of base) {
    const k = tr.length ? trechoEm(tr, g.s) : 0
    const t = k ? tr[k - 1] : null
    let vol = g.vol
    if (g.resp && vol > MUDO) vol += queda(t?.respiros ?? a.respiros)
    if (t && t.vol) vol = t.vol <= MUDO || vol <= MUDO ? MUDO : vol + t.vol
    const o = { s: g.s, parte: g.parte, pre: g.pre, vol, k }
    const u = out[out.length - 1]
    // o mesmo de antes: não precisa de outro ponto
    if (u && u.parte === o.parte && u.pre === o.pre && u.vol === o.vol && u.k === o.k) continue
    out.push(o)
  }
  return out
}

/** Os ganhos no tempo T. `desde` = última posição achada (procurar em ordem fica imediato). */
export function ganhoEm(ag: TrechoGanho[], t: number, desde = 0): number {
  let i = desde < ag.length && ag[desde].s <= t ? desde : 0
  if (ag[i + 1] && ag[i + 1].s <= t) {
    let a = i + 1
    let b = ag.length - 1
    while (a < b) {
      const m = (a + b + 1) >> 1
      if (ag[m].s <= t) a = m
      else b = m - 1
    }
    i = a
  }
  return i
}

const BLOCO = 128

/** A cadeia com a agenda: cada amostra recebe os ganhos da fala em que ela está, e os ajustes do trecho em que está. */
export class Tratador {
  readonly cadeia: CadeiaVoz
  private ag: TrechoGanho[]
  private i = 0
  private k = 0
  private comecou = false
  private a: AjustesCadeia
  private extras: AjusteTrecho[]
  private ia: VozIA | null
  private cur = cursorIA()
  /**
   * `extras`: os ajustes de cada trecho (ajustesDosTrechos); `ia`: a voz da IA, na mesma taxa. `ligada` = false: o som sai
   * como foi gravado, só com o que `ia` põe no lugar (as palavras regravadas).
   */
  constructor(sr: number, perfis: PerfilParte[], a: AjustesCadeia, ag: TrechoGanho[], extras: AjusteTrecho[] = [], ia: VozIA | null = null, ligada = true) {
    this.cadeia = new CadeiaVoz(sr)
    this.cadeia.ligada = ligada
    this.cadeia.definirPerfis(perfis)
    this.cadeia.ajustar(a)
    this.a = a
    this.ag = ag
    this.extras = extras
    this.ia = temIA(ia) && ia.sr === sr ? ia : null
  }
  /** `tempo(i)`: tempo T da amostra i deste pedaço (i pode ser negativo: o pedaço anterior). `tempoIA`: o mesmo, para o que a IA põe no lugar do som. */
  processar(l: Float32Array, r: Float32Array, sl: Float32Array, sr: Float32Array, tempo: (i: number) => number, tempoIA = tempo) {
    const { cadeia, ag } = this
    for (let p = 0; p < l.length; p += BLOCO) {
      const f = Math.min(l.length, p + BLOCO)
      if (ag.length) {
        this.i = ganhoEm(ag, tempo(p - cadeia.atrasoGanho), this.i)
        const g = ag[this.i]
        cadeia.alvo(g.parte, g.pre, g.vol)
        const k = g.k && this.extras[g.k - 1] ? g.k : 0
        if (k !== this.k) {
          this.k = k
          cadeia.ajustar(k ? { ...this.a, ...this.extras[k - 1] } : this.a)
        }
      }
      if (this.ia) aplicarIA(this.ia, l, r, p, f, tempoIA, this.cur)
      if (!this.comecou) cadeia.assentar()
      this.comecou = true
      cadeia.processar(l.subarray(p, f), r.subarray(p, f), sl.subarray(p, f), sr.subarray(p, f))
    }
  }
}

// ---------- o vídeo editado inteiro, na cópia de 16 kHz: volume final e desenho da onda ----------

export interface PedidoVolume {
  /** Áudio de cada parte (mono). */
  partes: Float32Array[]
  sr: number
  perfis: PerfilParte[]
  ajustes: Omit<AjustesCadeia, 'saidaDb'>
  agenda: TrechoGanho[]
  /** Ajustes de cada trecho com tratamento próprio. */
  extras?: AjusteTrecho[]
  /** Onde vale a voz da IA (os pedaços dela ficam com quem calcula, na mesma taxa). */
  iaFaixas?: [number, number][]
  iaPedacos?: VozIA['pedacos']
  /** Quanto da voz da IA entra (0 a 1). */
  iaForca?: number
  /** As palavras regravadas (na mesma taxa). */
  iaRemendos?: Remendo[]
  /** Trechos mantidos: tempo T, parte e onde a parte começa em T. */
  trechos: { s: number; e: number; parte: number; off: number }[]
  alvo: number | null
}
export interface ResultadoVolume {
  saidaDb: number
  antesLufs: number
  depoisLufs: number
  /** Desenho da onda: um valor a cada PASSO_ONDA segundos do vídeo editado. */
  antes: Float32Array
  depois: Float32Array
}
export const PASSO_ONDA = 0.01

/** O vídeo editado, antes e depois da cadeia (sem o volume final): o que mais demora. */
export interface VideoTratado {
  sr: number
  x: Float32Array
  z: Float32Array
  antesLufs: number
  /** Volume depois da cadeia, sem o volume final. */
  livre: number
  antes: Float32Array
}

export function tratarVideo(p: PedidoVolume): VideoTratado {
  const { sr } = p
  // o vídeo editado
  const peds = p.trechos.map((t) => {
    const x = p.partes[t.parte]
    const a = Math.max(0, Math.round((t.s - t.off) * sr))
    return { t, a, n: Math.max(0, Math.min(x?.length ?? 0, a + Math.round((t.e - t.s) * sr)) - a) }
  })
  const total = peds.reduce((a, x) => a + x.n, 0)
  const x = new Float32Array(total)
  const ini: { p: number; s: number }[] = []
  let k = 0
  for (const { t, a, n } of peds) {
    ini.push({ p: k, s: t.s })
    if (n) x.set(p.partes[t.parte].subarray(a, a + n), k)
    k += n
  }
  // a cadeia, sem o volume final
  const ia: VozIA = { sr, pedacos: p.iaPedacos ?? [], faixas: p.iaFaixas ?? [], forca: p.iaForca, remendos: p.iaRemendos }
  const tr = new Tratador(sr, p.perfis, { ...p.ajustes, saidaDb: 0 }, p.agenda, p.extras, ia)
  tr.cadeia.semFinal = true
  const at = tr.cadeia.atrasoGanho
  const ent = new Float32Array(total + at)
  ent.set(x)
  // o som sem tratamento é o da gravação com as palavras regravadas
  if (p.iaRemendos?.length) {
    const so: VozIA = { sr, pedacos: [], faixas: [], remendos: p.iaRemendos }
    ini.forEach((g, i) => aplicarIA(so, x, x, g.p, g.p + peds[i].n, (j) => g.s + (j - g.p) / sr, cursorIA()))
  }
  const antesLufs = lufs(energiaK(x, sr))
  const antes = picos(x, sr, PASSO_ONDA)
  if (!total || !isFinite(antesLufs)) return { sr, x, z: x, antesLufs: -70, livre: -Infinity, antes }
  const y = new Float32Array(total + at)
  let seg = 0
  tr.processar(ent, ent, y, new Float32Array(total + at), (i) => {
    if (seg && i < ini[seg].p) seg = 0
    while (seg + 1 < ini.length && i >= ini[seg + 1].p) seg++
    return ini[seg].s + (i - ini[seg].p) / sr
  })
  const z = y.subarray(at)
  return { sr, x, z, antesLufs, livre: lufs(energiaK(z, sr)), antes }
}

/** O volume final e o limitador, em cima do vídeo tratado. `sai` = o som como ele fica no arquivo. */
export function fecharVolume({ sr, z, antesLufs, livre, antes }: VideoTratado, alvoLufs: number | null, teto?: number): ResultadoVolume & { sai: Float32Array } {
  if (antesLufs <= -70) return { saidaDb: 0, antesLufs, depoisLufs: -70, antes, depois: antes, sai: z }
  const alvo = alvoLufs ?? antesLufs
  // o limitador tira um pouco do volume: mede de novo com ele e acerta
  let saidaDb = isFinite(livre) ? Math.max(-40, Math.min(40, alvo - livre)) : 0
  let sai: Float32Array = z
  let depoisLufs = antesLufs
  for (let v = 0; v < 3; v++) {
    sai = limitar(z, sr, saidaDb, teto)
    depoisLufs = lufs(energiaK(sai, sr))
    const falta = alvo - depoisLufs
    if (!isFinite(falta) || Math.abs(falta) < 0.15 || v === 2) break
    saidaDb = Math.max(-40, Math.min(40, saidaDb + falta))
  }
  return { saidaDb, antesLufs, depoisLufs, antes, depois: picos(sai, sr, PASSO_ONDA), sai }
}

export function calcularVolume(p: PedidoVolume): ResultadoVolume {
  const { sai: _, ...r } = fecharVolume(tratarVideo(p), p.alvo, p.ajustes.teto)
  return r
}

/** Só o volume final e o limitador da cadeia. */
function limitar(x: Float32Array, sr: number, g: number, tetoDb?: number): Float32Array {
  const lim = CadeiaVoz.limitador(sr, tetoDb)
  const k = Math.pow(10, g / 20)
  const out = new Float32Array(x.length)
  for (let i = 0; i < x.length + lim.atraso; i++) {
    const v = i < x.length ? x[i] * k : 0
    lim.passar(v, v)
    if (i >= lim.atraso) out[i - lim.atraso] = lim.saiL
  }
  return out
}

// ---------- o automático (1 clique) ----------

const entre = (v: number, a: number, b: number, x: number, y: number) => x + (Math.max(0, Math.min(1, (v - a) / (b - a))) * (y - x))
const red = (v: number) => Math.round(v / 5) * 5

/** Os defeitos que só algumas gravações têm (zumbido da tomada, som estourado, sopro do "P", voz abafada): 0 sem eles. */
export function consertosDaAnalise(a: Analise): Record<ConsertoAudio, number> {
  return {
    zumbido: a.zumbido > -48 ? red(entre(a.zumbido, -48, -26, 50, 100)) : 0,
    estouro: a.estouros > 0.5 ? 100 : 0,
    pop: a.pops >= 1.5 ? red(entre(a.pops, 1.5, 8, 40, 80)) : 0,
    abafa: a.brilho < -23 ? red(entre(a.brilho, -23, -34, 20, 85)) : 0,
  }
}

/** Escolhe os controles pelo que a gravação tem. O timbre fica quase igual: só clareza leve. */
export function ajustesDaAnalise(a: Analise): Pick<AjustesAudio, ControleAudio | 'eq' | 'alvo'> {
  return {
    ...consertosDaAnalise(a),
    ruido: red(entre(a.limpeza, 55, 20, 15, 80)),
    eco: red(entre(a.eco, 0.3, 0.8, 0, 60)),
    ronco: red(entre(a.ronco, -35, -8, 25, 85)),
    respiros: red(entre(a.limpeza, 50, 25, 25, 45)),
    sibilo: red(entre(a.sibilo, -14, -2, 10, 60)),
    falas: red(entre(a.variacao, 0.8, 3.5, 40, 90)),
    nivel: red(entre(a.variacao, 0.8, 3.5, 35, 55)),
    eq: [{ f: 120, g: 0 }, { f: 350, g: -1.5 }, { f: 3200, g: 1.5 }, { f: 9000, g: 1 }],
    alvo: -14,
  }
}

export interface Diagnostico {
  /** O controle que resolve ('volume' = o volume final). */
  k: 'volume' | Exclude<ControleAudio, 'respiros' | 'nivel'>
  n: string
  /** 0 = bom, 1 = dá para melhorar, 2 = atrapalha. */
  grau: 0 | 1 | 2
  txt: string
}

/** As medidas que viram diagnóstico e nota (de uma gravação inteira ou do vídeo editado, antes e depois do tratamento). */
export type Medidas = Pick<Analise, 'limpeza' | 'variacao' | 'ronco' | 'sibilo' | 'eco' | 'estouros' | 'zumbido' | 'brilho' | 'pops'>

export const soMedidas = ({ limpeza, variacao, ronco, sibilo, eco, estouros, zumbido, brilho, pops }: Analise): Medidas => ({ limpeza, variacao, ronco, sibilo, eco, estouros, zumbido, brilho, pops })

/** As falas e as palavras que ficam no vídeo, no tempo do vídeo editado (para medir o som já com os cortes). */
export function falasNoEditado(items: ItemRoteiro[], ranges: Intervalo[]): Pick<ParteMedir, 'falas' | 'palavras'> {
  const falas: ParteMedir['falas'] = []
  const palavras: ParteMedir['palavras'] = []
  let k = 0
  const em = (t: number) => {
    // (as falas e os trechos estão em ordem: quase sempre é o mesmo trecho de antes)
    if (!ranges[k] || t < ranges[k].s || t > ranges[k].e) k = ranges.findIndex((r) => t >= r.s && t <= r.e)
    const r = ranges[k]
    return r ? noEd(r, t) : null
  }
  for (const it of items) {
    if (it.type !== 'row' || it.start == null || it.silencio || it.cut) continue
    const ws = it.words?.length ? it.words.filter((w) => !w.cut) : [{ s: it.start, e: it.end }]
    const ed = ws.flatMap((w) => {
      const s = em(w.s)
      const e = em(w.e)
      return s != null && e != null && e > s ? [{ s, e }] : []
    })
    if (!ed.length) continue
    palavras.push(...ed)
    falas.push({ uid: it.uid ?? -1, s: ed[0].s, e: ed[ed.length - 1].e })
  }
  palavras.sort((a, b) => a.s - b.s)
  return { falas, palavras }
}

/**
 * As medidas do vídeo tratado, sem o que a conta não vê: a cadeia não cria zumbido nem sopro do "P" (com o ruído quase
 * zerado, o que sobra pode parecer um), e o som estourado some da onda depois do volume final sem ter sido consertado.
 */
export function medidasTratadas(antes: Medidas, depois: Medidas, estouro: number): Medidas {
  return {
    ...depois,
    zumbido: Math.min(antes.zumbido, depois.zumbido),
    pops: Math.min(antes.pops, depois.pops),
    estouros: antes.estouros * (1 - estouro / 100),
  }
}

/** O que a gravação tem, em palavras. */
export function diagnosticar(a: Medidas, lufsVideo: number, alvo: number = -14): Diagnostico[] {
  const grau = (v: number, medio: number, ruim: number): 0 | 1 | 2 => (medio < ruim ? (v >= ruim ? 2 : v >= medio ? 1 : 0) : v <= ruim ? 2 : v <= medio ? 1 : 0)
  const tres = (g: 0 | 1 | 2, x: [string, string, string]) => x[g]
  const r = grau(a.limpeza, 42, 28)
  const v = grau(Math.abs(lufsVideo - alvo), 3, 8)
  const f = grau(a.variacao, 1.6, 3)
  const g = grau(a.ronco, -24, -14)
  const s = grau(a.sibilo, -8, -3)
  const e = grau(a.eco, 0.45, 0.7)
  const z = grau(a.zumbido, -48, -34)
  const c = grau(a.estouros, 0.5, 6)
  const p = grau(a.pops, 1.5, 7)
  const b = grau(a.brilho, -23, -30)
  return [
    { k: 'ruido', n: 'Ruído de fundo', grau: r, txt: tres(r, ['quase nenhum', 'um pouco', 'alto']) },
    { k: 'volume', n: 'Volume', grau: v, txt: v === 0 ? 'no ponto' : (v === 2 ? 'muito ' : '') + (lufsVideo < alvo ? 'baixo' : 'alto') },
    { k: 'falas', n: 'Entre as falas', grau: f, txt: tres(f, ['parelho', 'varia um pouco', 'varia bastante']) },
    { k: 'ronco', n: 'Ronco e graves', grau: g, txt: tres(g, ['limpo', 'um pouco', 'forte']) },
    { k: 'sibilo', n: 'Som do "S"', grau: s, txt: tres(s, ['suave', 'um pouco forte', 'forte']) },
    { k: 'eco', n: 'Eco da sala', grau: e, txt: tres(e, ['quase nenhum', 'um pouco', 'bastante']) },
    { k: 'zumbido', n: 'Zumbido elétrico', grau: z, txt: tres(z, ['nenhum', 'um pouco', 'forte']) },
    { k: 'estouro', n: 'Som estourado', grau: c, txt: tres(c, ['não estourou', 'em alguns pontos', 'em vários pontos']) },
    { k: 'pop', n: 'Sopro do "P"', grau: p, txt: tres(p, ['quase nenhum', 'em alguns pontos', 'em vários pontos']) },
    { k: 'abafa', n: 'Brilho da voz', grau: b, txt: tres(b, ['nítida', 'um pouco abafada', 'abafada']) },
  ]
}

/**
 * Nota da voz, de 0 a 100: começa em 100 e cada defeito tira até o peso dele, na medida em que aparece. `alvo` = o volume
 * final escolhido (LUFS). Vale para o som de antes e o de depois do tratamento, com as mesmas contas.
 */
export function notaDaVoz(a: Medidas, lufsVideo: number, alvo: number = -14): number {
  const tira =
    entre(a.limpeza, 45, 15, 0, 26) +
    entre(a.eco, 0.35, 0.95, 0, 14) +
    entre(a.ronco, -28, -6, 0, 10) +
    entre(a.zumbido, -50, -24, 0, 10) +
    entre(a.estouros, 0.5, 12, 0, 14) +
    entre(a.variacao, 1.2, 4.5, 0, 14) +
    entre(a.sibilo, -8, 0, 0, 8) +
    entre(a.pops, 1, 10, 0, 6) +
    entre(a.brilho, -22, -34, 0, 10) +
    entre(Math.abs(lufsVideo - alvo), 1.5, 14, 0, 18)
  return Math.max(5, Math.round(100 - tira))
}

/** Diferença de volume desta fala para as outras, quando dá para notar (dB; null = parelha). */
export function destoa(analise: Analise, parte: number, it: Pick<Fala, 'uid' | 'start' | 'end'>): number | null {
  const v = it.uid != null ? analise.falas[it.uid] : undefined
  const voz = analise.partes[parte]?.voz
  if (v == null || voz == null || !isFinite(v) || !isFinite(voz) || it.end - (it.start ?? 0) < 0.6) return null
  return Math.abs(v - voz) >= 3 ? v - voz : null
}
