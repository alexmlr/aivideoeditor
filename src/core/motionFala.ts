// Os motions acompanham a fala: cada palavra, item ou número entra na hora em que a pessoa o diz, e nunca antes. Aqui fica a conta, sem
// desenho: ela casa os textos do motion com as palavras ouvidas e diz, linha por linha, quando cada palavra entra. Onde o texto resume a
// fala com outras palavras, vale a marca que a IA deixou (Motion.diz) ou, sem ela, o que está em volta.
import { numerosBR, separar, semEspaco } from './escritas'
import { MO_DUR_MIN, MO_SAI, MO_TPL, chaveDito, moNorm, palavrasDito, type Campos, type Motion, type TplId } from './motion'
import { APOIO_CENA, CENA_ATE, CENA_LONGA, CENA_MAX, CENA_PARTES, ehCena, type CenaId } from './motionCena'
import { falasEmOrdem } from './montagem'
import { ed2src, src2ed } from './trechos'
import type { Fala, Intervalo, ItemRoteiro } from './tipos'

/** Quando cada palavra de uma linha entra (s depois do começo do motion, no vídeo editado). A chave é a linha (chaveDito). */
export type Dito = Record<string, number[]>
/** O que a conta precisa do vídeo. */
export interface Falado {
  items: ItemRoteiro[]
  ranges: Intervalo[]
  edDur: number
}

// ---------- as palavras e os números ----------

const VALOR: Record<string, number> = {
  zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15,
  dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90, cem: 100, cento: 100,
  duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300, quatrocentos: 400, quatrocentas: 400, quinhentos: 500, quinhentas: 500, seiscentos: 600, seiscentas: 600,
  setecentos: 700, setecentas: 700, oitocentos: 800, oitocentas: 800, novecentos: 900, novecentas: 900,
}
const VEZES: Record<string, number> = { mil: 1e3, k: 1e3, milhao: 1e6, milhoes: 1e6, mi: 1e6, bilhao: 1e9, bilhoes: 1e9, bi: 1e9 }
/** Valem um número sozinhas, sem somar com as vizinhas ("metade" é 50%; "primeiro" é 1º). */
const SOZINHO: Record<string, number> = {
  metade: 50, dobro: 2, triplo: 3, primeiro: 1, primeira: 1, segundo: 2, segunda: 2, terceiro: 3, terceira: 3, quarto: 4, quarta: 4, quinto: 5, quinta: 5, sexto: 6, sexta: 6, setimo: 7, setima: 7,
  oitavo: 8, oitava: 8, nono: 9, nona: 9, decimo: 10, decima: 10,
}
/** Palavras que não dizem de que trecho se trata: contam pouco para achar o lugar. */
const COMUNS = new Set(
  ('o a os as um uma uns umas de do da dos das e ou que em no na nos nas num numa por pelo pela pelos pelas para pra pro com sem se ao aos mas como quando porque nem eu voce voces ele ela eles elas me te lhe seu sua seus suas meu ' +
    'minha meus minhas isso isto esse essa esses essas este esta estes estas aquele aquela aqui ai la ja nao sim muito mais menos tambem so ate entao foi e ser sao esta estao tem ter vai vao ir ha era').split(' '),
)
/** A partir deste peso, a palavra diz de que trecho se trata. */
const FORTE = 0.5
interface Unidade {
  /** A palavra, sem acento nem pontuação. */
  t: string
  /** O valor, se é um número (em algarismos ou por extenso). */
  n: number | null
  /** As palavras que ela junta: "oitenta e cinco por cento" é uma unidade só. */
  de: number
  ate: number
  /** Quanto ela ajuda a achar o lugar na fala. */
  peso: number
}
/** "1.250,50" → 1250.5 */
function algarismos(s: string): number | null {
  const m = s.match(/^[^\d]*(\d[\d.,]*)\s*(\D*)$/)
  if (!m) return null
  const z = m[1].replace(/[.,]+$/, '')
  const v = /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(z) ? parseFloat(z.replace(/\./g, '').replace(',', '.')) : parseFloat(z.replace(',', '.'))
  return Number.isFinite(v) ? v * (VEZES[moNorm(m[2])] ?? 1) : null
}
/** Por extenso, cada palavra só soma no lugar que a anterior deixou vazio: oitenta + cinco; dois não soma com três. */
const cabeEm = (parte: number, v: number) => parte === 0 || (parte >= 100 ? parte % 100 === 0 && v < 100 : parte >= 20 && parte % 10 === 0 && v < 10)
/** O número que começa na palavra i e a última palavra dele. */
function numeroEm(ps: string[], i: number): { v: number; ate: number } | null {
  let j = i
  let v: number
  const a = algarismos(ps[i])
  if (a != null) {
    v = a
    j++
    const x = VEZES[moNorm(ps[j])]
    // ("12 mil", mas não o "mil" de "em 2019 mil pessoas")
    if (x && a < 1000) {
      v *= x
      j++
    }
  } else {
    let total = 0
    let parte: number | null = null
    for (; j < ps.length; j++) {
      const t = moNorm(ps[j])
      const x = VALOR[t]
      if (t === 'e' && parte != null) {
        const y = VALOR[moNorm(ps[j + 1])]
        if (y != null && cabeEm(parte, y)) continue
        break
      }
      if (x != null) {
        if (parte != null && !cabeEm(parte, x)) break
        parte = (parte ?? 0) + x
      } else if (VEZES[t] && t.length > 2 && (parte != null || t === 'mil')) {
        total += (parte ?? 1) * VEZES[t]
        parte = 0
      } else break
      // (a vírgula separa: "dois, três ou quatro")
      if (/[,.;:]$/.test(ps[j])) {
        j++
        break
      }
    }
    if (j === i || parte == null) return null
    v = total + parte
  }
  if (moNorm(ps[j]) === 'por' && moNorm(ps[j + 1]) === 'cento') j += 2
  return { v, ate: j - 1 }
}
function unidades(ps: string[]): Unidade[] {
  const out: Unidade[] = []
  for (let i = 0; i < ps.length; i++) {
    const t = moNorm(ps[i])
    const n = numeroEm(ps, i)
    if (n) {
      out.push({ t, n: n.v, de: i, ate: n.ate, peso: t === 'um' || t === 'uma' ? 0.15 : 1.1 })
      i = n.ate
    } else if (t in SOZINHO) out.push({ t, n: SOZINHO[t], de: i, ate: i, peso: 0.6 })
    else out.push({ t, n: null, de: i, ate: i, peso: !t || t === 'r' ? 0 : COMUNS.has(t) ? 0.15 : 0.6 + Math.min(0.6, Math.max(0, t.length - 3) * 0.1) })
  }
  return out
}
/** De 0 (outra palavra) a 1 (a mesma). A mesma raiz também serve: "postar" e "postando", "posicionar" e "posicionamento". */
function parecidas(a: Unidade, b: Unidade): number {
  if (a.n != null || b.n != null) return a.n === b.n ? 1 : 0
  if (!a.t || !b.t) return 0
  if (a.t === b.t) return 1
  if (a.peso < FORTE || b.peso < FORTE) return 0
  let k = 0
  while (k < a.t.length && a.t[k] === b.t[k]) k++
  const maior = Math.max(a.t.length, b.t.length)
  const raiz = (k >= 4 && maior - k <= 3) || (k >= 6 && k >= maior * 0.6) || (k === 3 && Math.min(a.t.length, b.t.length) === 3 && maior <= 5)
  return raiz ? 0.55 + Math.min(0.25, (k - 3) * 0.05) : 0
}

// ---------- a fala em volta do motion ----------

interface Ouvida extends Unidade {
  /** Quando ela é dita (s depois do começo do motion). */
  a: number
  /** O tempo T dela, no original. */
  T: number
}
/** Antes do motion, até onde vale o que já foi dito (s). */
const ANTES = 9
/** Nas cenas de impacto, que às vezes entram só no fim do que mostram (CENA_MAX), a marca da IA vale de mais longe, para trás e para a frente (s). */
const LONGE_CENA = 60
/** As palavras ditas de `antes` segundos antes do motion até `ate` segundos depois do começo dele. */
function ouvidas({ items, ranges, edDur }: Falado, srcT: number, ate: number, antes = ANTES): Ouvida[] {
  const x0 = src2ed(ranges, edDur, srcT)
  const ps: string[] = []
  const as: number[] = []
  const Ts: number[] = []
  for (const it of falasEmOrdem(items, ranges)) {
    if (it.cut || !it.words || src2ed(ranges, edDur, it.end) - x0 < -antes) continue
    if (src2ed(ranges, edDur, it.start!) - x0 > ate) break
    for (const w of it.words!) {
      const a = src2ed(ranges, edDur, w.s) - x0
      if (w.cut || a < -antes || a > ate) continue
      for (const p of palavrasDito(w.t)) {
        ps.push(p)
        as.push(a)
        Ts.push(w.s)
      }
    }
  }
  return unidades(ps).map((u) => ({ ...u, a: as[u.de], T: Ts[u.de] }))
}

// ---------- casar um texto com a fala ----------

/** Dentro da mesma linha, quantas palavras ditas podem ficar entre duas casadas. */
const LONGE = 11
interface NaLinha {
  u: Unidade
  lin: number
}
/** A melhor sequência de palavras do texto na fala, na ordem dos dois: [posição no texto, posição na fala]. */
function casar(tx: NaLinha[], ou: Ouvida[], de: number, ate: number): [number, number][] {
  const ps: { i: number; j: number; v: number }[] = []
  for (let j = de; j < ate; j++)
    for (let i = 0; i < tx.length; i++) {
      const s = tx[i].u.peso && parecidas(tx[i].u, ou[j])
      if (s > 0) ps.push({ i, j, v: tx[i].u.peso * s })
    }
  const nota: number[] = []
  const vem: number[] = []
  let melhor = -1
  ps.forEach((p, k) => {
    // (entre dois lugares iguais, o primeiro)
    let b = -0.002 * (p.j - de)
    let q = -1
    for (let m = 0; m < k; m++) {
      const o = ps[m]
      if (o.i >= p.i || o.j >= p.j) continue
      const pula = Math.max(0, p.j - o.j - (p.i - o.i))
      const mesma = tx[o.i].lin === tx[p.i].lin
      if (mesma && pula > LONGE) continue
      const x = nota[m] - pula * (mesma ? 0.04 : 0.004)
      if (x > b) {
        b = x
        q = m
      }
    }
    nota[k] = p.v + b
    vem[k] = q
    if (melhor < 0 || nota[k] > nota[melhor] + 1e-9) melhor = k
  })
  const out: [number, number][] = []
  for (let k = melhor; k >= 0; k = vem[k]) out.unshift([ps[k].i, ps[k].j])
  return out
}

// ---------- os textos de cada tipo ----------

/**
 * Os campos de cada tipo, na ordem em que aparecem na tela. "^" = o nome da parte: ele nunca espera mais do que o que vem embaixo dele.
 * "|" = outra parte, que só entra quando ela é dita. Os tipos que não estão aqui entram inteiros: o Lettering é uma palavra só, a
 * contagem é do relógio e um botão não pode aparecer pela metade.
 */
const ORDEM: Partial<Record<TplId, string>> = {
  tt: '^rotulo titulo', cp: '^numero titulo', ma: '^rotulo titulo texto', en: 'titulo subtitulo', hl: 'texto', qt: 'texto nome', tw: 'titulo texto', nc: 'nome cargo', so: 'nome texto', lo: 'titulo texto', ft: 'texto',
  cx: '^titulo texto', co: '^rotulo texto', ci: 'texto', vs: '^rotulo texto | ^rotulo2 texto2', qz: '^rotulo texto', al: '^titulo texto', fo: 'itens texto',
  ls: '^titulo itens', ck: '^titulo itens', et: '^titulo itens', rk: '^titulo itens', lt: '^titulo itens',
  nb: 'numero legenda', pb: 'numero legenda', an: 'numero legenda', gb: '^titulo itens', gl: '^titulo itens', ad: '^rotulo numero | ^rotulo2 texto2', pr: '^rotulo texto numero legenda',
  bu: 'texto', no: '^titulo texto', ch: 'itens', cm: '^nome texto', de: 'texto nome cargo', eq: '^titulo itens',
  xq: '^rotulo titulo texto', xn: 'numero legenda', xz: 'texto', xp: 'texto legenda', xd: '^titulo itens', xi: 'texto nome', xh: 'titulo texto', xk: 'titulo subtitulo', xo: '^rotulo texto | ^rotulo2 texto2',
  xy: '^titulo numero legenda', xc: '^rotulo titulo', xg: 'titulo texto', xl: 'texto', xj: '^rotulo titulo texto', xw: 'titulo texto', xm: 'titulo texto numero', xv: '^rotulo titulo', xr: 'titulo texto',
  lv: 't1 t2 t3 t4 t5 t6 t7 t8',
}
/** Este tipo mostra os textos junto com a fala? */
export const acompanha = (tpl: TplId) => !!ORDEM[tpl]
/** O número que sobe contando, e a barra ou a linha que cresce com ele, começam quando ele é dito e ainda levam um tempo para chegar ao valor. */
const conta = (tpl: TplId, campo: string) =>
  campo === 'itens' ? tpl === 'gb' || tpl === 'gl' || tpl === 'eq' : campo === 'numero' ? tpl !== 'cp' : tpl === 'ad' && campo === 'texto2'
/** Quanto (s). */
const CONTAR = 0.65

interface Linha {
  campo: string
  txt: string
  ps: string[]
  us: Unidade[]
  parte: number
  /** É o nome da parte. */
  nome: boolean
  /** Tem um número que conta. */
  conta: boolean
  /** Quando cada palavra é dita (NaN = não achou). */
  ts: number[]
  /** Onde a IA marcou que ela começa a ser dita. */
  desde?: number
  /** Achou o lugar dela. */
  achou: boolean
  /** Quanto dela tem de ser dito para ser mesmo ela (0 a 1). */
  vale: number
}
/** Num feito do zero há rótulos fixos ("Dica do dia"): uma palavra igual por acaso não os segura até ela ser dita. */
const NO_ZERO = 0.5
function linhasDe(tpl: TplId, campos: Campos): Linha[] {
  const out: Linha[] = []
  let parte = 0
  for (const z of (ORDEM[tpl] ?? '').split(' ')) {
    if (z === '|') {
      parte++
      continue
    }
    const nome = z.startsWith('^')
    const campo = nome ? z.slice(1) : z
    const v = String(campos?.[campo] ?? '')
    for (const txt of campo === 'itens' ? v.split('\n') : [v]) {
      const ps = palavrasDito(txt)
      if (ps.length) out.push({ campo, txt, ps, us: unidades(ps), parte, nome, conta: conta(tpl, campo), ts: ps.map(() => NaN), achou: false, vale: tpl === 'lv' ? NO_ZERO : 0.2 })
    }
  }
  return out
}
const ini = (l: Linha) => l.ts[0]
const fim = (l: Linha) => l.ts[l.ts.length - 1]

/** Escreve na linha a hora de cada palavra casada. Vale se elas dizem mesmo de que trecho se trata. */
function anotar(l: Linha, pares: [Unidade, Ouvida][]) {
  const soma = (us: Unidade[]) => us.reduce((s, u) => s + (u.peso >= FORTE ? u.peso : 0), 0)
  const forca = soma(pares.map(([u]) => u))
  const tudo = soma(l.us)
  // (uma linha só de palavras comuns, "Eu e você", vale quando quase todas casam)
  const vale = tudo ? forca >= 0.4 && forca >= tudo * l.vale : pares.length >= Math.max(1, l.us.filter((u) => u.peso).length * 0.75)
  if (!vale) return
  for (const [u, o] of pares) for (let i = u.de; i <= u.ate; i++) l.ts[i] = o.a
  l.achou = true
}
const acharLinha = (l: Linha, ou: Ouvida[], de: number, ate: number) =>
  anotar(
    l,
    casar(
      l.us.map((u) => ({ u, lin: 0 })),
      ou,
      de,
      ate,
    ).map(([i, j]) => [l.us[i], ou[j]]),
  )

/** Entre uma palavra e outra, quando a fala não diz a hora (s). */
const PASSO = 0.12
/** As palavras que a fala não disse igual entram com as vizinhas. */
function completar(l: Linha) {
  const { ts } = l
  const ix = ts.flatMap((t, i) => (Number.isNaN(t) ? [] : [i]))
  for (let i = 0; i < ix[0]; i++) ts[i] = ts[ix[0]] - Math.min(3, ix[0] - i) * 0.05
  for (let k = 0; k + 1 < ix.length; k++) {
    const [a, b] = [ix[k], ix[k + 1]]
    for (let i = a + 1; i < b; i++) ts[i] = ts[a] + ((ts[b] - ts[a]) * (i - a)) / (b - a)
  }
  const u = ix[ix.length - 1]
  for (let i = u + 1; i < ts.length; i++) ts[i] = ts[u] + (i - u) * PASSO
  for (let i = 1; i < ts.length; i++) ts[i] = Math.max(ts[i], ts[i - 1])
  // uma ou duas palavrinhas, ditas bem antes do resto da linha, esperam por ele: a linha não fica parada no começo
  for (let i = Math.min(2, Math.floor(ts.length / 3)); i > 0; i--) {
    const leve = l.us.filter((x) => x.de < i).reduce((s, x) => s + (x.n == null ? x.peso : 1), 0) < 0.8
    if (leve && ts[i] - ts[i - 1] > 2) for (let k = 0; k < i; k++) ts[k] = ts[i] - (i - k) * 0.05
  }
}
const comecar = (l: Linha, t: number, passo = PASSO) => {
  l.ts = l.ps.map((_, i) => t + i * passo)
}

/**
 * As linhas do motion com a hora em que cada uma é dita, ouvindo até `ate` segundos depois do começo dele (`marcas`: até onde valem as da
 * IA). null = o tipo não acompanha a fala ou nada dele é dito ali.
 */
function medirFala(m: Pick<Motion, 'tpl' | 'campos' | 'srcT' | 'diz'>, f: Falado, ate: number, marcas = ate): Linha[] | null {
  const ls = linhasDe(m.tpl, m.campos)
  if (!ls.length) return null
  const antes = m.diz && ehCena(m.tpl) ? LONGE_CENA : ANTES
  const ou = ouvidas(f, m.srcT, marcas, antes)
  const x0 = src2ed(f.ranges, f.edDur, m.srcT)
  const desde = (a: number) => {
    const j = ou.findIndex((o) => o.a >= a)
    return j < 0 ? ou.length : j
  }
  const dentro = desde(-0.25)
  const fora = marcas > ate ? desde(ate) : ou.length

  // 1) as linhas que a IA marcou: cada uma é procurada da marca dela até a da seguinte
  const marca = ls.map((l) => {
    const T = m.diz?.[chaveDito(l.txt)]
    const a = T == null ? NaN : src2ed(f.ranges, f.edDur, T) - x0
    return a >= -antes && a <= marcas ? a : null
  })
  ls.forEach((l, k) => {
    const a = marca[k]
    if (a == null) return
    const prox = Math.min(...marca.map((x) => (x != null && x > a + 0.05 ? x : Infinity)))
    const de = ou.findIndex((o) => o.a >= a - 0.3)
    const ate = ou.findIndex((o) => o.a >= prox - 0.02)
    if (de >= 0) acharLinha(l, ou, de, ate < 0 ? ou.length : ate)
    if (!l.achou) comecar(l, a, 0.16)
    else {
      // a primeira palavra que é mesmo dita espera a hora dela ("Não é porque elas postam mais": "Postar" só em "postam"); a que não é dita
      // entra na marca, sem esperar por uma igual às outras lá na frente
      const prim = l.us.find((u) => u.peso >= FORTE) ?? l.us[0]
      const dita = !Number.isNaN(l.ts[prim.de])
      completar(l)
      if (!dita && l.ts[0] > a + 1) l.ts[0] = a
    }
    l.achou = true
    l.desde = a
  })

  // 2) as outras: primeiro todas juntas, na ordem em que estão escritas; depois, uma por uma, as que ficaram de fora
  const resto = ls.filter((l) => !l.achou)
  if (resto.length > 1) {
    const tx = resto.flatMap((l, lin) => l.us.map((u) => ({ u, lin })))
    const ps = casar(tx, ou, dentro, fora)
    resto.forEach((l, lin) =>
      anotar(
        l,
        ps.filter(([i]) => tx[i].lin === lin).map(([i, j]) => [tx[i].u, ou[j]]),
      ),
    )
  }
  for (const l of resto) {
    if (!l.achou) acharLinha(l, ou, dentro, fora)
    if (l.achou) {
      completar(l)
      continue
    }
    // já tinha sido dito quando o motion entra
    acharLinha(l, ou, desde(-ANTES), dentro)
    if (l.achou) comecar(l, 0, 0)
  }
  return ls.some((l) => l.achou) ? ls : null
}

/** A hora das linhas que não foram achadas, e a ordem entre elas: o que vem embaixo não entra antes do que vem em cima. */
function encaixar(tpl: TplId, ls: Linha[]) {
  let antes = 0
  for (const p of new Set(ls.map((l) => l.parte))) {
    const daqui = ls.filter((l) => l.parte === p)
    const textos = daqui.filter((l) => !l.nome)
    // o que não foi dito com estas palavras fica entre os vizinhos
    const achados = textos.filter((l) => l.achou)
    const ix = (l: Linha) => textos.indexOf(l)
    const [prim, ult] = [achados[0], achados[achados.length - 1]]
    const passo = achados.length > 1 ? Math.max(0.6, (ini(ult) - ini(prim)) / (ix(ult) - ix(prim))) : 1.6
    textos.forEach((l, k) => {
      if (l.achou) return
      const a = achados.findLast((x) => ix(x) < k)
      const b = achados.find((x) => ix(x) > k)
      if (l.campo !== 'itens') {
        if (b) comecar(l, ini(b), 0)
        else comecar(l, a ? fim(a) + 0.3 : antes)
      } else if (a && b) comecar(l, ini(a) + ((ini(b) - ini(a)) * (k - ix(a))) / (ix(b) - ix(a)))
      // (antes do primeiro que foi achado: cabem no tempo que há até ele)
      else if (b) comecar(l, Math.max(antes, ini(b) - Math.min(passo, (ini(b) - antes) / ix(b)) * (ix(b) - k)))
      else comecar(l, a ? ini(a) + passo * (k - ix(a)) : antes)
    })
    // de cima para baixo (no ranking e no feito do zero, cada um entra quando é dito; e o preço de hoje não espera pelo antigo)
    let t = antes
    if (tpl !== 'rk' && tpl !== 'lv')
      for (const l of textos) {
        if (tpl === 'pr' && l.campo === 'texto') continue
        if (ini(l) < t) l.ts = l.ts.map((x) => Math.max(x, t + Math.min(0.3, x - ini(l))))
        t = ini(l) + 0.05
      }
    // o nome da parte entra com ela, assim que a pessoa começa a falar disso; na primeira, junto com o motion
    const chega = Math.min(...textos.map(ini))
    const abre = Math.min(chega, ...textos.map((l) => Math.max(antes, l.desde ?? Infinity)))
    for (const l of daqui) {
      if (!l.nome) continue
      if (!l.achou) comecar(l, !p ? 0 : Number.isFinite(abre) ? abre : antes, 0)
      else l.ts = l.ts.map((x) => Math.min(x, chega))
    }
    antes = Math.max(antes, ...daqui.map(ini))
  }
}

/** A palavra começa a entrar um tico antes, para já estar na tela quando é ouvida (s). */
const FOLGA = 0.08
/** O que a última palavra ainda fica na tela, antes da saída (s). */
const LER = 0.55
/** Esperando mais do que isto pela primeira palavra, a primeira linha entra junto com o motion: ele nunca fica vazio na tela (s). */
const VAZIO = 0.8

/** Num motion feito do zero, só o que é dito acompanha a fala: o resto entra na hora que a pessoa escolheu no desenho. */
const soDitas = (tpl: TplId, ls: Linha[]) => (tpl === 'lv' ? ls.filter((l) => l.achou) : ls)

/** A hora em que cada palavra do motion entra. null = ele entra de uma vez (a pessoa pediu, o tipo não acompanha ou nada dele é dito ali). */
export function ditoDoMotion(m: Pick<Motion, 'tpl' | 'campos' | 'srcT' | 'dur' | 'diz' | 'naFala'>, f: Falado): Dito | null {
  if (m.naFala === false || !MO_TPL[m.tpl]) return null
  let ls = medirFala(m, f, m.dur)
  if (!ls) return null
  ls = soDitas(m.tpl, ls)
  encaixar(m.tpl, ls)
  const prim = ls.indexOf(ls.reduce((a, b) => (ini(b) < ini(a) ? b : a)))
  if (ini(ls[prim]) > VAZIO) {
    // ela entra junto com o motion, e as de baixo não esperam mais por ela: cada uma volta para a hora em que é dita
    const antes = ls
    ls = soDitas(m.tpl, medirFala(m, f, m.dur)!)
    ls.forEach((l, k) => {
      if (k === prim) comecar(l, 0, 0)
      else if (!l.achou) l.ts = antes[k].ts
      l.achou = true
    })
    encaixar(m.tpl, ls)
  }
  return fechar(ls, m.dur)
}
/** As linhas com a hora de cada palavra, prontas para o desenho. null = nada espera: entra tudo de uma vez. */
function fechar(ls: Linha[], dur: number): Dito | null {
  const teto = Math.max(0, dur - MO_SAI - LER)
  const out: Dito = {}
  let espera = false
  for (const l of ls) {
    const ate = l.conta ? teto - CONTAR : teto
    const ts = l.ts.map((t) => Math.round(Math.max(0, Math.min(ate, t - FOLGA)) * 100) / 100)
    espera ||= ts[ts.length - 1] > 0
    out[chaveDito(l.txt)] ??= ts
    for (const [k, v] of pedacos(l.txt, ts)) out[k] ??= v
  }
  return espera ? out : null
}
/** Alguns tipos escrevem a linha em duas partes ("2019: Primeiro vídeo") ou sem o começo dela ("> Oi"). */
function pedacos(linha: string, ts: number[]): [string, number[]][] {
  const out: [string, number[]][] = []
  const corta = (a: string, b: string) => {
    const [n, k] = [palavrasDito(a).length, palavrasDito(b).length]
    if (n) out.push([chaveDito(a), ts.slice(0, n)])
    if (k) out.push([chaveDito(b), ts.slice(-k)])
  }
  const m = linha.match(/^\s*(.+?)\s*[:=–]\s+(.*)$/) ?? linha.match(/^\s*(\S+)\s+-\s+(.*)$/)
  if (m) corta(m[1], m[2])
  const n = linha.match(/^\s*[<>]\s*(\S.*)$/)
  if (n) out.push([chaveDito(n[1]), ts.slice(-palavrasDito(n[1]).length)])
  // (o valor fica na última palavra: "Loja 32")
  const u = linha.match(/^\s*(.+?)\s+(\S*\d\S*)\s*$/)
  if (!m && u) corta(u[1], u[2])
  return out
}

// ---------- o motion em outro idioma ----------

/** Uma fala dublada no vídeo editado (s): de onde a onde vai a gravada, de onde a onde vai a dublada, e quando cada palavra dela é dita. */
export interface FalaDublada {
  ini: number
  fim: number
  t: number
  ate: number
  ws: { t: string; a: number }[]
}
/** As terminações que o japonês e o chinês grudam na palavra: elas mudam de uma frase para a outra. */
const TERMINA = /(?<=[^\u3040-\u309f])[\u3040-\u309f]+$|(?<=.)[的了吗呢吧着过们地得个]$/u
const LETRAS_CHEIAS = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\u0e00-\u0e7f]/
/** As palavras em qualquer idioma: só o tamanho diz quanto cada uma ajuda a achar o lugar. */
const unidadesEm = (ps: string[], id: string): Unidade[] =>
  ps.map((p, i) => {
    const t = p.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N}%]+/gu, '').replace(TERMINA, '')
    const n = /\d/.test(p) ? algarismos(numerosBR(p, id)) : null
    const q = [...t].length
    return { t, n, de: i, ate: i, peso: n != null ? 1.1 : !q ? 0 : LETRAS_CHEIAS.test(t) ? (q > 1 ? 0.9 : 0.2) : q <= 3 ? 0.15 : 0.6 + Math.min(0.6, (q - 3) * 0.1) }
  })
/**
 * A hora de cada palavra da linha traduzida, a partir das horas da original. O que é igual nas duas (os números, os nomes) entra na hora em que é dito; as
 * outras palavras dividem o tempo que há entre eles, e na dúvida ficam com a hora da seguinte: nunca antes.
 */
function repartir(de: string[], ts: number[], para: string[], id: string): number[] {
  const a = unidadesEm(de, 'pt-BR')
  const b = unidadesEm(para, id)
  const ps: [number, number][] = []
  b.forEach((u, i) => {
    if (u.peso < FORTE) return
    const k = a.findIndex((x, q) => q > (ps[ps.length - 1]?.[1] ?? -1) && parecidas(u, x) === 1)
    if (k >= 0) ps.push([i, k])
  })
  if (!ps.length || ps[0][0] > 0) ps.unshift([0, 0])
  const u = ps[ps.length - 1]
  if (u[0] < para.length - 1) ps.push([para.length - 1, Math.max(u[1], ts.length - 1)])
  return para.map((_, i) => {
    const q = Math.max(1, ps.findIndex((p) => p[0] >= i))
    const [x, y] = [ps[q - 1], ps[q] ?? ps[q - 1]]
    const k = y[0] > x[0] ? x[1] + ((i - x[0]) * (y[1] - x[1])) / (y[0] - x[0]) : x[1]
    return ts[Math.min(ts.length - 1, Math.ceil(k - 1e-6))]
  })
}
/** Quanto a palavra dublada pode estar longe de onde a original foi dita (s). */
const PERTO = 4
/**
 * A hora em que cada palavra do motion traduzido entra. `campos` = os textos no idioma `id`, com as mesmas linhas do original; `dub` = as falas dubladas,
 * quando é a voz desse idioma que se ouve (sem elas, vale a voz gravada).
 */
export function ditoTraduzido(m: Pick<Motion, 'tpl' | 'campos' | 'srcT' | 'dur' | 'diz' | 'naFala'>, campos: Campos, f: Falado, id: string, dub: FalaDublada[] = []): Dito | null {
  const dito = ditoDoMotion(m, f)
  if (!dito) return null
  const x0 = src2ed(f.ranges, f.edDur, m.srcT)
  const de = linhasDe(m.tpl, m.campos)
  let ls = linhasDe(m.tpl, campos)
  /** A dublagem da fala que se ouve neste ponto do vídeo (s depois do começo do motion). */
  const falaEm = (t: number) => dub.findLast((d) => d.ini <= x0 + t + 0.05 && x0 + t < d.fim + 1.5)
  const naDub = (t: number) => {
    const d = falaEm(t)
    return d ? d.t + Math.max(0, Math.min(1, (x0 + t - d.ini) / Math.max(0.1, d.fim - d.ini))) * (d.ate - d.t) - x0 : t
  }
  const palavras = new Map<FalaDublada, Ouvida[]>()
  const ouvidasEm = (d: FalaDublada) => {
    let ou = palavras.get(d)
    if (!ou) {
      const ws = semEspaco(id) ? juntas(d.ws, id) : d.ws.flatMap((w) => palavrasDito(w.t).map((t) => ({ t, a: w.a })))
      ou = unidadesEm(ws.map((w) => w.t), id).map((u, i) => ({ ...u, a: ws[i].a - x0, T: 0 }))
      palavras.set(d, ou)
    }
    return ou
  }
  const vez: Record<string, number> = {}
  for (const l of ls) {
    const k = (vez[l.campo] = (vez[l.campo] ?? -1) + 1)
    const o = de.filter((x) => x.campo === l.campo)[k]
    const ts = o && dito[chaveDito(o.txt)]
    if (!ts) continue
    l.achou = true
    l.us = unidadesEm(l.ps, id)
    // (a que entra inteira, junto com o motion, continua assim)
    if (ts.length > 1 && !ts[ts.length - 1]) {
      comecar(l, 0, 0)
      continue
    }
    const horas = ts.map((t) => t + FOLGA)
    const [a, b] = [naDub(horas[0]) - PERTO, naDub(horas[horas.length - 1]) + PERTO]
    // o que está escrito foi dito com as mesmas palavras na dublagem da mesma fala?
    const ou = [...new Set(horas.map(falaEm))].flatMap((d) => (d ? ouvidasEm(d) : [])).filter((x) => x.a >= a && x.a <= b)
    const pares = casar(l.us.map((u) => ({ u, lin: 0 })), ou, 0, ou.length)
    const soma = (us: Unidade[]) => us.reduce((s, u) => s + u.peso, 0)
    if (pares.length && soma(pares.map(([i]) => l.us[i])) >= soma(l.us) * 0.4) {
      for (const [i, j] of pares) l.ts[i] = ou[j].a
      completar(l)
    } else l.ts = repartir(o.ps, horas.map(naDub), l.ps, id)
  }
  ls = soDitas(m.tpl, ls)
  if (!ls.length) return null
  encaixar(m.tpl, ls)
  const prim = ls.reduce((a, b) => (ini(b) < ini(a) ? b : a))
  if (ini(prim) > VAZIO) comecar(prim, 0, 0)
  return fechar(ls, m.dur)
}
/** Nos idiomas sem espaço, as palavras da voz se juntam como no texto da tela (o motor da voz as devolve bem mais picadas). */
function juntas(ws: FalaDublada['ws'], id: string): FalaDublada['ws'] {
  const fins = ws.map((_, i) => ws.slice(0, i + 1).reduce((s, x) => s + x.t.length, 0))
  let p = 0
  return palavrasDito(separar(ws.map((w) => w.t).join(''), id)).map((t) => {
    const w = ws[Math.max(0, fins.findIndex((x) => x > p))]
    p += t.length
    return { t, a: w.a }
  })
}

/** Qual destas palavras da fala é a do texto de um tipo que entra inteiro (o Lettering). null = ele não é dito ali. */
export function palavraDita(texto: unknown, it: Fala, ix: readonly number[]): number | null {
  const u = unidades(palavrasDito(texto)).find((z) => z.peso >= FORTE)
  if (!u) return null
  const ps: string[] = []
  const de: number[] = []
  for (const k of ix)
    for (const p of palavrasDito(it.words?.[k]?.t)) {
      ps.push(p)
      de.push(k)
    }
  const ou = unidades(ps)
  const o = ou.find((z) => parecidas(u, z) === 1) ?? ou.find((z) => parecidas(u, z) >= 0.6)
  return o ? de[o.de] : null
}

// ---------- acertar um motion novo ----------

/** Quanto tempo a última linha ainda precisa ficar na tela, depois de dita (s). */
const lerLinha = (l: Linha) => 0.5 + Math.max(0.7, 0.3 + l.ps.length * 0.16) + (l.conta ? CONTAR : 0)
export interface Acerto {
  /** O começo do motion (tempo T). */
  srcT: number
  dur: number
  campos: Campos
  /** Onde cada linha é dita, na cena que passou a entrar só no fim. */
  diz?: Motion['diz']
}
/** O nome da parte entra um pouco antes do que ela mostra, sem passar do corte de trás (s). */
const CHEGA_ANTES = 0.5
/** O que ele mostra pode ter começado a ser dito um pouco antes do ponto que a IA citou: "um erro comum: tentar falar de tudo" (s). */
const RECUO = 4
/** Um título dito mais do que isto antes do resto não puxa o começo do motion para ele (s). */
const TITULO_LONGE = 3
/**
 * Acerta um motion novo com a fala: ele começa quando o que ele mostra começa a ser dito e fica até a última coisa ter sido dita e
 * lida. O item que só seria dito depois do fim sai da lista. O lugar livre dele vai de `desde` até `limite` (s do vídeo editado).
 * fixo = o começo foi escolhido pela pessoa: só a duração muda.
 */
export function acertarNaFala(m: Motion, f: Falado, desde: number, limite: number, fixo = false): Acerto {
  const { ranges, edDur } = f
  const x0 = src2ed(ranges, edDur, m.srcT)
  const igual: Acerto = { srcT: m.srcT, dur: m.dur, campos: m.campos }
  if (m.naFala === false) return igual
  let { campos, diz } = m
  let ls: Linha[] | null = null
  // (os tempos daqui para baixo são do vídeo editado)
  let comeca = x0
  let acaba = x0 + m.dur
  if (!acompanha(m.tpl)) {
    if (fixo) return igual
    // o Lettering e o botão entram inteiros, na hora da palavra deles
    const u = unidades(palavrasDito(m.campos.texto)).find((z) => z.peso >= FORTE)
    comeca += (u && ouvidas(f, m.srcT, m.dur).find((o) => o.a >= -0.05 && parecidas(u, o) >= 0.6)?.a) ?? 0
  } else {
    const recuo = fixo ? 0 : Math.max(0, Math.min(RECUO, x0 - desde))
    const srcT = recuo ? ed2src(ranges, x0 - recuo) : m.srcT
    const xr = src2ed(ranges, edDur, srcT)
    const partes = !!m.ia && !fixo && (CENA_PARTES as readonly TplId[]).includes(m.tpl)
    ls = medirFala({ ...m, srcT }, f, Math.min(30, limite - xr), Math.min(partes ? LONGE_CENA : 30, limite - xr))
    if (!ls) return igual
    ls = soDitas(m.tpl, ls)
    encaixar(m.tpl, ls)
    const textos = ls.filter((l) => l.achou && !l.nome).map(ini)
    const nomes = ls.filter((l) => l.achou && l.nome).map(ini)
    const texto = Math.min(...(textos.length ? textos : nomes))
    comeca = xr + Math.min(texto, ...nomes.filter((t) => t >= texto - TITULO_LONGE))
    // um título que a pessoa não diz entra antes do que vem embaixo dele
    if (ls.some((l) => !l.achou && l.nome && !l.parte)) comeca = Math.max(comeca - CHEGA_ANTES, xr, ranges.findLast((r) => r.acc <= comeca + 0.001)?.acc ?? 0)
    if (fixo || Math.abs(comeca - x0) <= 0.25) comeca = x0
    // (de onde os tempos das linhas contam)
    let zero = xr
    let teto = Infinity
    const sai = (l: Linha) => zero + fim(l) + lerLinha(l) + MO_SAI
    if (m.ia && ehCena(m.tpl)) {
      // uma cena de impacto não se arrasta: o texto de apoio que a pessoa só diz muito depois fica de fora
      const apoio = ls.find((l) => l.campo === APOIO_CENA[m.tpl as CenaId])
      if (apoio && sai(apoio) - comeca > CENA_LONGA && ls.some((l) => l !== apoio && sai(l) < sai(apoio) - 1)) {
        ls = ls.filter((l) => l !== apoio)
        campos = { ...campos, [apoio.campo]: '' }
      }
      // três pontos, cada um com a explicação dele: ela não fica esperando na tela, entra só no fim, já com o que foi dito
      if (!fixo && Math.min(limite, Math.max(...ls.map(sai))) - comeca > CENA_MAX) {
        const tarde = Math.max(comeca, Math.min(limite, Math.max(...ls.filter((l) => l.achou).map(sai))) - CENA_ATE)
        // (com a marca de cada linha, a mesma palavra dita outra vez lá na frente não a segura)
        const marcas = { ...diz }
        for (const l of ls) if (l.achou) marcas[chaveDito(l.txt)] ??= ed2src(ranges, xr + Math.max(0, ini(l)) + 0.001)
        const agora = medirFala({ ...m, campos, diz: marcas, srcT: ed2src(ranges, tarde + 0.001) }, f, CENA_ATE)
        if (agora) {
          encaixar(m.tpl, agora)
          ls = agora
          diz = marcas
          zero = comeca = tarde
          teto = tarde + CENA_ATE
        }
      }
      acaba = Math.min(acaba, comeca + CENA_ATE)
    }
    acaba = Math.min(teto, Math.max(acaba, ...ls.map(sai)))
    ls.forEach((l) => (l.ts = l.ts.map((t) => zero + t)))
  }
  if (fixo || Math.abs(comeca - x0) <= 0.25) comeca = x0
  const cabe = Math.min(30, limite - comeca)
  if (cabe < 1.5) return igual
  const dur = Math.min(cabe, Math.max(acaba - comeca, MO_DUR_MIN[m.tpl] ?? 3))
  // o que só seria dito depois de ele sair não entra na lista
  const itens = (ls ?? []).filter((l) => l.campo === 'itens')
  const ficam = itens.filter((l) => ini(l) <= comeca + dur - MO_SAI - LER)
  if (ficam.length < itens.length && ficam.length >= 2) campos = { ...campos, itens: ficam.map((l) => l.txt.trim()).join('\n') }
  return { srcT: comeca === x0 ? m.srcT : ed2src(ranges, comeca + 0.001), dur: Math.round(dur * 100) / 100, campos, ...(diz !== m.diz && { diz }) }
}
/**
 * Acerta uma leva de motions novos: cada um pode começar depois do fim do anterior e ficar até o começo do seguinte. `outros` são os que
 * já estavam no vídeo. fixo = o começo deles fica onde está.
 */
export function acertarNovos(novos: Motion[], outros: Motion[], f: Falado, fixo = false): Motion[] {
  const ed = (T: number) => src2ed(f.ranges, f.edDur, T)
  const todos = [...outros, ...novos].map((m) => ({ m, x: ed(m.srcT) })).sort((a, b) => a.x - b.x)
  // do último para o primeiro: o começo do seguinte já está certo quando o de trás decide até onde vai
  for (let k = todos.length - 1; k >= 0; k--) {
    const { m, x } = todos[k]
    if (outros.includes(m)) continue
    const antes = todos.slice(0, k).reduce((t, y) => Math.max(t, y.x + y.m.dur + ENTRE), 0)
    const depois = Math.min(f.edDur, ...todos.slice(k + 1).filter((y) => y.x > x + 0.01).map((y) => y.x - ENTRE))
    const a = acertarNaFala(m, f, Math.min(antes, x), Math.max(depois, x), fixo)
    todos[k] = { m: { ...m, ...a }, x: ed(a.srcT) }
  }
  return novos.map((n) => todos.find((y) => y.m.id === n.id)!.m)
}
/** Entre a saída de um motion e a entrada do seguinte (s). */
const ENTRE = 0.3
