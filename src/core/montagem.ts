// A montagem: o que a pessoa faz com o vídeo base na linha do tempo, da etapa de Mídias em diante. Cada fala mantida é um bloco, que pode ir
// para outro lugar, tocar mais depressa ou mais devagar e ganhar efeitos; onde sobra um buraco, o vídeo tem um espaço em branco. A
// transcrição não muda: as falas continuam na ordem da gravação, e o que foi feito com cada uma fica nela mesma (ordem, vao, vel e fx).
// Por isso a Decupagem e o Tratamento da Voz não mudam em nada. Sem nada disso, os trechos são exatamente os de calcRanges.
import type { SomExtra } from './audio/sons'
import { CAMADAS_MAX, campoCamada, insDe, insRange, INSERT_MIN } from './inserts'
import type { Motion } from './motion'
import { calcRanges, comecoDoVao, donoDoVao, durEd, ed2src, ed2srcIni, ehVao, FPS_PADRAO, keptGroups, montados, pedacos, semGravacao, src2ed, type Pedaco } from './trechos'
import type { EfeitoFala, Fala, Fonte, InsertFala, Intervalo, ItemRoteiro } from './tipos'
import type { Trechos } from './vinheta'

/** Até onde a velocidade de um bloco vai. */
export const VEL = { min: 0.25, max: 4 }
/** Um espaço menor que este fecha (seria só um piscar preto), e o maior que cabe (s). */
export const VAO_MIN = 0.1
export const VAO_MAX = 600
const RESTO = 0.8

const ehFala = (it: ItemRoteiro): it is Fala => it.type === 'row' && it.start != null
export const velDaFala = (it: Pick<Fala, 'vel'>) => (it.vel && it.vel > 0 ? Math.max(VEL.min, Math.min(VEL.max, it.vel)) : 1)
const mexida = (it: Fala) => it.ordem != null || !!it.vao || velDaFala(it) !== 1 || !!it.fx?.length
/** Alguma fala saiu do lugar, ou ganhou um espaço antes dela, outra velocidade ou um efeito. */
export const temMontagem = (items: ItemRoteiro[]) => items.some((it) => ehFala(it) && mexida(it))
/** Alguma fala saiu do lugar ou tem um espaço em branco antes: o roteiro da montagem não é mais o da gravação. */
export const foraDeOrdem = (items: ItemRoteiro[]) => items.some((it) => ehFala(it) && (it.ordem != null || !!it.vao))

const chave = (it: Fala) => it.ordem ?? it.start!
const porChave = (a: Fala, b: Fala) => chave(a) - chave(b) || a.start! - b.start!
/** As falas na ordem do vídeo, com as cortadas no lugar delas. */
export const naOrdem = (items: ItemRoteiro[]): Fala[] => items.filter(ehFala).sort(porChave)

/** As falas na ordem em que estes trechos tocam: a da montagem ou, sem ela, a da gravação. */
export const falasEmOrdem = (items: ItemRoteiro[], ranges: Intervalo[]): Fala[] => (montados(ranges) ? naOrdem(items) : items.filter(ehFala).sort((a, b) => a.start! - b.start!))

const igualFx = (a?: EfeitoFala[], b?: EfeitoFala[]) => a === b || JSON.stringify(a ?? []) === JSON.stringify(b ?? [])

/** Uma fala mantida, no lugar dela no vídeo (sem contar a abertura e o encerramento). */
export interface Bloco {
  uid: number
  it: Fala
  /** De onde até onde ela vai no vídeo (s). */
  a: number
  b: number
  /** Quanto espaço em branco há entre ela e a de antes (s). */
  vao: number
  /** O começo e o fim na gravação (T). */
  s: number
  e: number
}
export interface Montagem extends Trechos {
  blocos: Bloco[]
}

/** O vídeo montado: os trechos que tocam, na ordem deles, e os blocos. */
export function montagem(items: ItemRoteiro[], fontes: Fonte[], fps: number = FPS_PADRAO): Montagem {
  const ordem = naOrdem(items)
  // a posição de cada uma: vizinhas têm números seguidos, e um espaço em branco pula um
  const pos = new Map<Fala, number>()
  let n = 0
  for (const it of ordem) {
    if (it.vao) n++
    if (keptGroups(it, fontes, fps).length) pos.set(it, ++n)
  }
  const deQuem = new Map<Fala, Pedaco[]>()
  for (const p of pedacos(items, fontes, fps, false, (a, b) => pos.get(b) !== pos.get(a)! + 1)) {
    const l = deQuem.get(p.it)
    if (l) l.push(p)
    else deQuem.set(p.it, [p])
  }
  const lista: { r: Omit<Intervalo, 'acc'>; ult?: number }[] = []
  const blocos: Bloco[] = []
  let acc = 0
  let vao = 0
  for (const it of ordem) {
    if (it.vao && it.uid != null) {
      const s = comecoDoVao(it.uid)
      lista.push({ r: { s, e: s + it.vao, he: false, vazio: 'vao', uid: it.uid } })
      acc += it.vao
      vao += it.vao
    }
    const ps = deQuem.get(it)
    if (!ps) continue
    const vel = velDaFala(it)
    const bloco: Bloco = { uid: it.uid ?? -1, it, a: acc, b: acc, vao, s: ps[0].s, e: ps[ps.length - 1].e }
    vao = 0
    for (const p of ps) {
      const l = lista[lista.length - 1]
      if (l && !l.r.vazio && p.junto && p.s <= l.r.e && (l.r.vel ?? 1) === vel && igualFx(l.r.fx, it.fx)) {
        l.r.e = p.e
        l.r.he = p.he
        l.ult = it.uid
      } else lista.push({ r: { s: p.s, e: p.e, he: p.he, uid: it.uid, ...(vel !== 1 && { vel }), ...(it.fx?.length && { fx: it.fx }) }, ult: it.uid })
      acc += (p.e - p.s) / vel
    }
    bloco.b = acc
    blocos.push(bloco)
  }
  // o vídeo acaba na última fala: um espaço que ficou depois dela (a que vinha a seguir foi cortada) não conta
  while (lista[lista.length - 1]?.r.vazio) lista.pop()
  acc = 0
  const ranges: Intervalo[] = lista.map(({ r }) => {
    const y = { ...r, acc }
    acc += durEd(r)
    return y
  })
  // o efeito corre do começo ao fim da fala, mesmo com um corte no meio dela
  for (let i = 0; i < ranges.length; ) {
    let j = i + 1
    if (ranges[i].fx) while (j < ranges.length && !ranges[j].vazio && ranges[j].uid === lista[j - 1].ult && igualFx(ranges[j].fx, ranges[i].fx)) j++
    if (j > i + 1) {
      const a = ranges[i].acc
      const total = ranges[j - 1].acc + durEd(ranges[j - 1]) - a
      for (let k = i; k < j; k++) ranges[k].fxEm = [(ranges[k].acc - a) / total, (ranges[k].acc + durEd(ranges[k]) - a) / total]
    }
    i = j
  }
  return { ranges, edDur: acc, blocos }
}

/** Os trechos do vídeo com a montagem da pessoa. */
export const montar = (items: ItemRoteiro[], fontes: Fonte[], fps?: number): Trechos => {
  if (!temMontagem(items)) return calcRanges(items, fontes, fps)
  const { ranges, edDur } = montagem(items, fontes, fps)
  return { ranges, edDur }
}

// ---------- mexer nos blocos ----------

const mudar = (items: ItemRoteiro[], uids: Set<number>, fn: (it: Fala) => Fala) => items.map((it) => (ehFala(it) && it.uid != null && uids.has(it.uid) ? fn(it) : it))
function semCampo<K extends 'ordem' | 'vao' | 'vel' | 'fx'>(it: Fala, k: K): Fala {
  if (it[k] === undefined) return it
  const { [k]: _, ...r } = it
  return r as Fala
}
const comOrdem = (it: Fala, ordem: number): Fala => (ordem === it.start ? semCampo(it, 'ordem') : { ...it, ordem })
const comVao = (it: Fala, vao: number): Fala => (vao < VAO_MIN ? semCampo(it, 'vao') : it.vao === vao ? it : { ...it, vao: Math.min(VAO_MAX, vao) })

/** A fala `uid` entre dois blocos do vídeo (sem um deles: no começo ou no fim). As outras ficam na ordem em que estão. */
function porEntre(items: ItemRoteiro[], uid: number, antes?: Bloco, depois?: Bloco): ItemRoteiro[] {
  const x = items.find((it): it is Fala => ehFala(it) && it.uid === uid)
  if (!x) return items
  // no lugar da gravação ela não precisa de nada
  const solta = semCampo(x, 'ordem')
  if ((!antes || porChave(antes.it, solta) < 0) && (!depois || porChave(solta, depois.it) < 0)) return items.map((it) => (it === x ? solta : it))
  const resto = naOrdem(items).filter((it) => it !== x)
  const k = antes ? resto.findIndex((it) => it.uid === antes.uid) + 1 : depois ? resto.findIndex((it) => it.uid === depois.uid) : 0
  const [p, q] = [resto[k - 1], resto[k]]
  const meio = p && q ? (chave(p) + chave(q)) / 2 : p ? chave(p) + 1 : q ? chave(q) - 1 : x.start!
  if ((!p || meio > chave(p)) && (!q || meio < chave(q))) return items.map((it) => (it === x ? { ...x, ordem: meio } : it))
  // não há mais número entre as duas: a ordem inteira é escrita de novo, com os mesmos começos da gravação
  const todas = [...resto.slice(0, k), x, ...resto.slice(k)]
  const comecos = todas.map((it) => it.start!).sort((a, b) => a - b)
  const deUid = new Map(todas.map((it, n) => [it, comecos[n]]))
  return items.map((it) => (ehFala(it) ? comOrdem(it, deUid.get(it)!) : it))
}

/** Onde um bloco deve começar (s do vídeo) e o espaço que ele deve ter antes. */
interface Lugar {
  a: number
  vao: number
}
/**
 * Cada bloco no lugar dele. Separar dois vizinhos muda um pouco a margem deles: quem tem um espaço antes começa mesmo no lugar pedido, e quem
 * não tem fica colado no de antes, sem abrir um buraco com essa diferença.
 */
function porNosLugares(items: ItemRoteiro[], fontes: Fonte[], fps: number, alvo: Map<number, Lugar>): ItemRoteiro[] {
  const quer = (uid: number | undefined) => alvo.get(uid ?? -1)
  const comVaos = (l: ItemRoteiro[], vaoDe: (uid: number | undefined) => number) => l.map((it) => (ehFala(it) ? comVao(it, vaoDe(it.uid)) : it))
  const l = comVaos(items, (u) => quer(u)?.vao ?? 0)
  const vaos = new Map<number, number>()
  let fim = 0
  for (const b of montagem(l, fontes, fps).blocos) {
    const x = quer(b.uid)
    const vao = x && x.vao >= VAO_MIN ? Math.max(VAO_MIN, x.a - fim) : 0
    vaos.set(b.uid, vao)
    fim += vao + (b.b - b.a)
  }
  return comVaos(l, (u) => vaos.get(u ?? -1) ?? 0)
}

/** Um bloco no lugar em que ele vai ficar. */
export interface Previsto extends Lugar {
  uid: number
  b: number
}
/**
 * Onde cada bloco fica se este for levado para o ponto x do vídeo (s, o começo dele), na ordem nova. Os outros ficam onde estão, e o lugar de
 * onde ele saiu vira um espaço em branco. Se ele cai em cima de outros, os de trás andam só o que falta para ele caber. Quem diz se ele entra
 * antes ou depois de um deles é o `ponto` (onde está o ponteiro): na primeira metade do bloco, antes; na segunda, depois.
 */
export function preverMover(blocos: Bloco[], uid: number, x: number, ponto = x): Previsto[] {
  const X = blocos.find((b) => b.uid === uid)
  const outros = blocos.filter((b) => b !== X)
  let k = outros.findIndex((b) => (b.a + b.b) / 2 > ponto)
  if (k < 0) k = outros.length
  let fim = 0
  return [...outros.slice(0, k), ...(X ? [X] : []), ...outros.slice(k)].map((b) => {
    const a = Math.max(fim, b === X ? x : b.a)
    const l = { uid: b.uid, a, b: a + (b.b - b.a), vao: a - fim }
    fim = l.b
    return l
  })
}
/** Leva o bloco para o ponto x do vídeo (a conta é a de preverMover). */
export function moverBloco(items: ItemRoteiro[], fontes: Fonte[], fps: number, uid: number, x: number, ponto = x): ItemRoteiro[] {
  const { blocos } = montagem(items, fontes, fps)
  if (!blocos.some((b) => b.uid === uid)) return items
  const l = preverMover(blocos, uid, x, ponto)
  const k = l.findIndex((b) => b.uid === uid)
  const vizinho = (d: number) => blocos.find((b) => b.uid === l[k + d]?.uid)
  return porNosLugares(porEntre(items, uid, vizinho(-1), vizinho(1)), fontes, fps, new Map(l.map((b) => [b.uid, b])))
}

/** Leva o bloco para a posição j do vídeo (0 = o primeiro). Os outros fecham o lugar de onde ele saiu, e os espaços em branco ficam onde estão. */
export function levarPara(items: ItemRoteiro[], fontes: Fonte[], fps: number, uid: number, j: number): ItemRoteiro[] {
  const { blocos } = montagem(items, fontes, fps)
  const k = blocos.findIndex((b) => b.uid === uid)
  if (k < 0 || j === k || !blocos[j]) return items
  const nova = blocos.toSpliced(k, 1).toSpliced(j, 0, blocos[k])
  const alvo = new Map<number, Lugar>()
  let fim = 0
  nova.forEach((b, n) => {
    const { vao } = blocos[n]
    alvo.set(b.uid, { a: fim + vao, vao })
    fim += vao + (b.b - b.a)
  })
  return porNosLugares(porEntre(items, uid, nova[j - 1], nova[j + 1]), fontes, fps, alvo)
}
/** Troca o bloco de lugar com o vizinho (−1 = o de antes; 1 = o de depois). */
export function trocarLugar(items: ItemRoteiro[], fontes: Fonte[], fps: number, uid: number, dir: -1 | 1): ItemRoteiro[] {
  const k = montagem(items, fontes, fps).blocos.findIndex((b) => b.uid === uid)
  return k < 0 ? items : levarPara(items, fontes, fps, uid, k + dir)
}

/**
 * O bloco volta para depois da fala que vem antes dele na gravação, colado nela. O buraco de onde ele sai fecha, e o espaço em branco que
 * estava no lugar dele é ocupado: depois de levar um bloco e desistir, tudo fica como era.
 */
export function voltarAoLugar(items: ItemRoteiro[], fontes: Fonte[], fps: number, uid: number): ItemRoteiro[] {
  const { blocos } = montagem(items, fontes, fps)
  const n = blocos.findIndex((b) => b.uid === uid)
  if (n < 0) return items
  const X = blocos[n]
  const outros = blocos.filter((b) => b !== X)
  // (o espaço logo antes dele sai junto)
  const vaos = new Map(blocos.map((b) => [b.uid, b.vao]))
  const P = outros.reduce<Bloco | undefined>((m, b) => (b.s < X.s && (!m || b.s > m.s) ? b : m), undefined)
  const k = P ? outros.indexOf(P) + 1 : outros.indexOf(outros.reduce((m, b) => (b.s < m.s ? b : m), outros[0]))
  const N = outros[k]
  vaos.set(uid, 0)
  // (longe da vizinha, a pausa entre as duas vira corte: um resto pequeno de espaço é só essa diferença)
  const sobra = N ? vaos.get(N.uid)! - (X.b - X.a) : 0
  if (N) vaos.set(N.uid, sobra < RESTO ? 0 : sobra)
  const alvo = new Map<number, Lugar>()
  let fim = 0
  for (const b of [...outros.slice(0, k), X, ...outros.slice(k)]) {
    const vao = vaos.get(b.uid)!
    alvo.set(b.uid, { a: fim + vao, vao })
    fim += vao + (b.b - b.a)
  }
  return porNosLugares(porEntre(items, uid, outros[k - 1], N), fontes, fps, alvo)
}

/** Quanto espaço em branco há antes do bloco (0 = fecha). O que vem depois anda junto. */
export function mudarVao(items: ItemRoteiro[], uid: number, s: number): ItemRoteiro[] {
  // (o espaço de uma fala cortada que ficou entre ele e o bloco de antes é o mesmo espaço)
  const ordem = naOrdem(items)
  const k = ordem.findIndex((it) => it.uid === uid)
  if (k < 0) return items
  const juntas = new Set<Fala>()
  for (let j = k - 1; j >= 0 && ordem[j].cut; j--) if (ordem[j].vao) juntas.add(ordem[j])
  return items.map((it) => (it === ordem[k] ? comVao(ordem[k], s) : ehFala(it) && juntas.has(it) ? semCampo(it, 'vao') : it))
}

/** A velocidade dos blocos (1 = a da gravação). */
export const mudarVel = (items: ItemRoteiro[], uids: number[], vel: number): ItemRoteiro[] => {
  const v = Math.round(Math.max(VEL.min, Math.min(VEL.max, vel)) * 100) / 100
  return mudar(items, new Set(uids), (it) => (v === 1 ? semCampo(it, 'vel') : { ...it, vel: v }))
}
/** Os efeitos da imagem dos blocos (lista vazia = nenhum). */
export const mudarFx = (items: ItemRoteiro[], uids: number[], muda: (fx: EfeitoFala[]) => EfeitoFala[]): ItemRoteiro[] =>
  mudar(items, new Set(uids), (it) => {
    const fx = muda(it.fx ?? [])
    return igualFx(fx, it.fx) ? it : fx.length ? { ...it, fx } : semCampo(it, 'fx')
  })

/** Tudo de volta: a ordem da gravação, sem espaços (e, com `tudo`, sem velocidade nem efeitos). */
export const semMontagem = (items: ItemRoteiro[], tudo = true): ItemRoteiro[] =>
  items.map((it) => {
    if (!ehFala(it) || !mexida(it)) return it
    const l = semCampo(semCampo(it, 'ordem'), 'vao')
    return tudo ? semCampo(semCampo(l, 'vel'), 'fx') : l
  })

// ---------- o que está preso ao vídeo base ----------

/** O que anda com o vídeo base: as mídias (nas falas), os motions e os efeitos sonoros. */
export interface Presos {
  items: ItemRoteiro[]
  motions: Motion[]
  sons: SomExtra[]
}
/** O menor motion que ainda dá para ler (s). */
const MOTION_MIN = 1

/**
 * Depois de mexer nos blocos (`depois` = o roteiro novo), acerta o que está preso ao vídeo base. Uma mídia, um motion e um som acompanham a
 * fala em que começam e continuam com a mesma duração. O que estava num espaço em branco fica onde estava, ou anda com o bloco de antes dele.
 * No fim, nada passa por cima do seguinte na mesma camada. `movido` = o bloco que a pessoa levou.
 */
export function reancorar(antes: Presos, depois: ItemRoteiro[], fontes: (Fonte & { id: number })[], fps: number, movido?: number): Presos {
  const o = montagem(antes.items, fontes, fps)
  const n = montagem(depois, fontes, fps)
  const agora = new Map(n.blocos.map((b) => [b.uid, b]))
  // o que começa numa fala que saiu do vídeo fica com ela
  const sairam = o.blocos.filter((b) => !agora.has(b.uid))
  const saiu = (T: number) => sairam.some((b) => T >= b.s - 0.001 && T <= b.e) && !n.ranges.some((r) => T >= r.s && T <= r.e)
  /** Um ponto de um espaço em branco (s do vídeo de antes) no vídeo de agora. */
  const noVao = (x: number) => {
    const p = o.blocos.findLast((b) => b.uid !== movido && b.b <= x + 0.001 && agora.has(b.uid))
    return Math.max(0, Math.min(n.edDur, x + (p ? agora.get(p.uid)!.b - p.b : 0)))
  }
  /** Onde o que começa em T (que tocava em x) entra agora. */
  const novoComeco = (T: number, x: number): number => (ehVao(T) ? noVao(x) : src2ed(n.ranges, n.edDur, T))
  const T1 = (x: number) => ed2srcIni(n.ranges, x)
  const T2 = (x: number) => ed2src(n.ranges, x)

  // as mídias, camada por camada
  let items = depois
  const trocas = new Map<number, Partial<Record<string, InsertFala>>>()
  for (let c = 0; c < CAMADAS_MAX; c++) {
    const l = depois.flatMap((it, i) => {
      if (!ehFala(it)) return []
      const v = insDe(it, c)
      const rg = v && insRange(it, fontes, fps, c)
      if (!v || !rg || saiu(rg[0]) || (semGravacao(rg[0]) && !ehVao(rg[0]))) return []
      const a0 = src2ed(o.ranges, o.edDur, rg[0])
      const d = src2ed(o.ranges, o.edDur, rg[1]) - a0
      // (já estava escondida: um pedaço cortado)
      if (!(d > 1e-6)) return []
      const a = novoComeco(rg[0], a0)
      return [{ i, v, T: rg, a, b: Math.min(n.edDur, a + d) }]
    })
    l.sort((p, q) => p.a - q.a)
    for (let k = 1; k < l.length; k++) {
      const [p, q] = [l[k - 1], l[k]]
      if (q.a >= p.b - 1e-6) continue
      p.b = Math.max(q.a, Math.min(p.b, p.a + INSERT_MIN))
      q.a = Math.min(Math.max(q.a, p.b), q.b - 0.1)
    }
    for (const { i, v, T, a, b } of l) {
      const ini = Math.abs(src2ed(n.ranges, n.edDur, T[0]) - a) < 1e-6 ? T[0] : T1(a)
      const fim = Math.abs(src2ed(n.ranges, n.edDur, T[1]) - b) < 1e-6 && src2ed(n.ranges, n.edDur, T[1]) > a ? T[1] : T2(b)
      if (ini === T[0] && fim === T[1]) continue
      trocas.set(i, { ...trocas.get(i), [campoCamada(c)]: { ...v, ini, fim } })
    }
  }
  if (trocas.size) items = depois.map((it, i) => (trocas.has(i) ? ({ ...it, ...trocas.get(i) } as Fala) : it))

  // os motions: a duração deles já é a do vídeo
  const ms = antes.motions.map((m) => ({ m, x: saiu(m.srcT) || (semGravacao(m.srcT) && !ehVao(m.srcT)) ? -1 : novoComeco(m.srcT, src2ed(o.ranges, o.edDur, m.srcT)), dur: m.dur }))
  const emOrdem = ms.filter((y) => y.x >= 0).sort((p, q) => p.x - q.x)
  const antesNaOrdem = new Map(ms.filter((y) => y.x >= 0).map((y) => [y.m, src2ed(o.ranges, o.edDur, y.m.srcT)]))
  for (let k = 1; k < emOrdem.length; k++) {
    const [p, q] = [emOrdem[k - 1], emOrdem[k]]
    // (os que já dividiam a tela continuam dividindo)
    const jaJuntos = antesNaOrdem.get(p.m)! + p.m.dur > antesNaOrdem.get(q.m)! + 1e-6 && antesNaOrdem.get(q.m)! + q.m.dur > antesNaOrdem.get(p.m)! + 1e-6
    if (!jaJuntos && p.x + p.dur > q.x + 1e-6) p.dur = Math.max(Math.min(p.dur, MOTION_MIN), q.x - p.x)
  }
  const motions = ms.map(({ m, x, dur }) => {
    const srcT = x >= 0 && ehVao(m.srcT) ? T1(x) : m.srcT
    return srcT === m.srcT && dur === m.dur ? m : { ...m, srcT, dur }
  })

  // os efeitos sonoros que estavam num espaço em branco
  const sons = antes.sons.map((s) => {
    const f = s.tipo === 'efeito' && s.t != null ? fontes.find((x) => x.id === s.fonte) : undefined
    const T = f ? f.off + s.t! : 0
    if (!f || !ehVao(T)) return s
    const novo = T1(noVao(src2ed(o.ranges, o.edDur, T)))
    return novo === T ? s : { ...s, t: novo - f.off }
  })
  return {
    items,
    motions: motions.every((m, k) => m === antes.motions[k]) ? antes.motions : motions,
    sons: sons.every((s, k) => s === antes.sons[k]) ? antes.sons : sons,
  }
}

/**
 * Os motions depois de mudar a velocidade de um bloco: cada um continua cobrindo o mesmo pedaço da fala, para as palavras dele entrarem
 * enquanto ele está na tela. (As mídias já são presas à fala nas duas pontas.)
 */
export function motionsNaVelocidade(antes: Presos, depois: ItemRoteiro[], fontes: Fonte[], fps: number): Motion[] {
  const o = montagem(antes.items, fontes, fps)
  const n = montagem(depois, fontes, fps)
  const ms = antes.motions.map((m) => {
    if (semGravacao(m.srcT)) return m
    const a = src2ed(o.ranges, o.edDur, m.srcT)
    const fim = Math.min(a + m.dur, o.edDur)
    const dur = src2ed(n.ranges, n.edDur, ed2src(o.ranges, fim)) - src2ed(n.ranges, n.edDur, m.srcT) + (a + m.dur - fim)
    return dur < 0.05 || Math.abs(dur - m.dur) < 1e-4 ? m : { ...m, dur }
  })
  return ms.every((m, k) => m === antes.motions[k]) ? antes.motions : ms
}

/** A fala `uid` deixou de ter um espaço antes dela sem passar por reancorar (duas falas juntas numa só): o que estava nele vai para o ponto T. */
export function esvaziarVao(items: ItemRoteiro[], uid: number, T: number): ItemRoteiro[] {
  return items.map((it) => {
    if (!ehFala(it)) return it
    let novo: Fala | null = null
    for (let c = 0; c < CAMADAS_MAX; c++) {
      const v = insDe(it, c)
      if (!v || v.ini == null || !ehVao(v.ini) || donoDoVao(v.ini) !== uid) continue
      const fim = v.fim as number
      novo = { ...(novo ?? it), [campoCamada(c)]: { ...v, ini: T, fim: ehVao(fim) ? T + (fim - v.ini) : Math.max(fim, T + INSERT_MIN) } } as Fala
    }
    return novo ?? it
  })
}

// ---------- o roteiro da montagem ----------

/** O que aparece no roteiro, na ordem do vídeo: i = o item da lista; vao = o espaço em branco logo antes dele (s). */
export interface LinhaMontada {
  i: number
  vao?: number
}
/** O roteiro na ordem do vídeo. O título de um bloco do roteiro continua antes da primeira fala dele que não saiu do lugar. */
export function ordemDoRoteiro(items: ItemRoteiro[]): LinhaMontada[] {
  const linha = (i: number): LinhaMontada => {
    const it = items[i]
    return it.type === 'row' && it.vao ? { i, vao: it.vao } : { i }
  }
  if (!items.some((it) => ehFala(it) && it.ordem != null)) return items.map((_, i) => linha(i))
  const onde = new Map(items.map((it, i) => [it, i]))
  const antes = new Map<number, number[]>()
  let soltos: number[] = []
  items.forEach((it, i) => {
    if (!ehFala(it)) soltos.push(i)
    else if (it.ordem == null) {
      if (soltos.length) antes.set(i, soltos)
      soltos = []
    }
  })
  const out: LinhaMontada[] = []
  for (const it of naOrdem(items)) {
    const i = onde.get(it)!
    for (const k of antes.get(i) ?? []) out.push(linha(k))
    out.push(linha(i))
  }
  return [...out, ...soltos.map(linha)]
}
