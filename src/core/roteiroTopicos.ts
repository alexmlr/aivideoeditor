// O roteiro que a pessoa manda para comparar com a gravação, em qualquer formato: o texto inteiro, só os tópicos, uma tabela, anotações. Aqui se
// reconhece de que jeito ele veio, se escreve o pedido para a IA e, quando são só os tópicos, se monta o parecer de cada assunto com a resposta dela.
import type { PontoComparacao } from './validacao'

/** O limite do que vai no pedido (caracteres). */
const MAX = 60000
/** Mais linhas que isso já não são uma lista de assuntos. */
const MAX_TOPICOS = 60

/** O que vem na frente de um tópico: um ponto, um traço, "1.", "a)", "#" ou uma caixinha. */
const MARCA = /^\s*(?:(?:[-–—•●○■□▪▫◦‣·▸►➜➤→✓✔☐☑✅+]|\*(?!\*)|#{1,6})\s*(?:\[[ xX]?\]\s*)?|\[[ xX]?\]\s*|\(?\d{1,2}\s?[.)ºª°\]-]-?\s+|\(?[a-zA-Z][.)]\s+)/u
/** Uma linha que só apresenta a lista: "Tópicos:", "Pauta do vídeo". */
const TITULO = /^(?:\p{L}+\s+)?(?:t[óo]picos?|pauta|assuntos?|temas?|pontos?|roteiro|estrutura|outline|topics|script|temas|puntos|guion|guión)\b.{0,40}$/iu
const SAUDACAO = /^(?:ol[áa]|oi|e a[íi]|bom dia|boa tarde|boa noite|fala|hello|hi|hola)(?![\p{L}\p{N}])/iu

const CJK = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/gu
/** Quantas palavras (nas escritas sem espaço, duas letras contam como uma). */
export function palavras(t: string): number {
  const cjk = t.match(CJK)?.length ?? 0
  return Math.ceil(cjk / 2) + (t.replace(CJK, ' ').match(/[\p{L}\p{N}]+(?:[-'’.,][\p{L}\p{N}]+)*/gu)?.length ?? 0)
}
/** O texto só com letras e números, para comparar. */
const chave = (t: string) => (t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).join(' ')
const limpo = (t: string) => t.replace(MARCA, '').replace(/\*\*|__/g, '').replace(/\s+/g, ' ').replace(/[\s:;,.]+$/, '').trim()
const linhasDe = (t: string) => t.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
const marcada = (l: string) => MARCA.test(l)
/** De um título, o nível dele ("##" = 2; 0 = não é um título). */
const titulo = (l: string) => l.match(/^(#{1,6})\s/)?.[1].length ?? 0
// (colado do Word, o tópico traz uma tabulação depois do ponto: ela não é uma coluna)
const eTabela = (ls: string[]) => ls.length > 1 && ls.filter((l) => / \| |\t/.test(l.replace(MARCA, ''))).length >= ls.length * 0.3

/** Os assuntos, um por um, quando o roteiro é uma lista de tópicos (null = é outra coisa: um texto para ler, uma tabela, um diálogo). */
export function topicosDo(roteiro: string): string[] | null {
  let ls = linhasDe(roteiro)
  if (!ls.length || eTabela(ls)) return null
  // numa linha só: "preço, garantia e entrega"
  if (ls.length === 1) {
    const l = ls[0].replace(/^[^:,;]{2,30}:\s*/, (x) => (TITULO.test(x.replace(/:\s*$/, '')) ? '' : x))
    if (/[.!?…]$/.test(l) || SAUDACAO.test(l)) return null
    const ps = (l.includes(';') ? l.split(';') : l.replace(/\s+(?:e|and|y)\s+(?=[^,]*$)/iu, ', ').split(',')).map(limpo).filter(Boolean)
    return ps.length >= 3 && ps.every((p) => palavras(p) <= 6) ? semRepetir(ps) : null
  }
  // o título da lista não é um assunto
  const resto = ls.slice(1)
  if (titulo(ls[0]) ? !resto.some(titulo) : !marcada(ls[0]) && (ls[0].endsWith(':') || TITULO.test(ls[0]) || (resto.length > 1 && resto.every(marcada)))) ls = resto
  // nem o que só agrupa os que vêm embaixo dele
  ls = ls.filter((l, k) => {
    const abaixo = ls[k + 1]
    if (!abaixo || !marcada(abaixo)) return true
    return titulo(l) ? titulo(abaixo) > 0 && titulo(abaixo) <= titulo(l) : marcada(l) || !l.endsWith(':')
  })
  if (ls.length < 2 || ls.length > MAX_TOPICOS) return null
  // um diálogo ("Ana: …", "João: …") é um texto para ler
  const nomes = ls.map((l) => /^(\p{Lu}[\p{L} .]{0,20}):\s+\S/u.exec(l)?.[1]).filter(Boolean)
  if (nomes.length > new Set(nomes).size) return null
  // (com travessão na frente de cada fala, também)
  if (ls.every((l) => /^\s*[-–—]/.test(l)) && ls.filter((l) => /[.!?…]["”']?$/.test(l)).length > ls.length / 2 && ls.some((l) => /[!?]["”']?$/.test(l))) return null
  const n = ls.map(palavras)
  const media = n.reduce((a, b) => a + b, 0) / n.length
  const comMarca = ls.filter(marcada).length >= ls.length * 0.6
  // todos com o ponto ou o número na frente: cada assunto pode vir com uma explicação do lado
  const todos = ls.every(marcada)
  if (n.filter((x) => x <= (todos ? 30 : 14)).length < n.length * 0.85) return null
  if (media > (todos ? 13 : comMarca ? 10 : 7) || SAUDACAO.test(limpo(ls[0]))) return null
  if (!comMarca) {
    const parte = (q: (l: string) => boolean) => ls.filter(q).length / ls.length
    // frases inteiras, ou um texto corrido que só foi quebrado em linhas curtas
    if (parte((l) => /[.!?…]["”']?$/.test(l)) > 0.25 || parte((l) => l.endsWith(',')) >= 0.2) return null
    const minuscula = parte((l) => /^\p{Ll}/u.test(l))
    if (minuscula > 0.15 && minuscula < 0.9 && media > 3.5) return null
  }
  const ts = semRepetir(ls.map(limpo).filter((t) => palavras(t)))
  return ts.length > 1 ? ts : null
}
function semRepetir(ts: string[]): string[] {
  const ja = new Set<string>()
  return ts.filter((t) => !ja.has(chave(t)) && ja.add(chave(t)))
}

export type JeitoRoteiro = { tipo: 'topicos' | 'texto' | 'tabela'; n: number }
/** De que jeito o roteiro veio e quanto ele tem: assuntos, palavras ou linhas da tabela (null = vazio). */
export function jeitoDoRoteiro(roteiro: string): JeitoRoteiro | null {
  if (!roteiro.trim()) return null
  const ts = topicosDo(roteiro)
  if (ts) return { tipo: 'topicos', n: ts.length }
  const ls = linhasDe(roteiro)
  return eTabela(ls) ? { tipo: 'tabela', n: ls.length } : { tipo: 'texto', n: palavras(roteiro) }
}
const conta = (n: number, um: string, varios: string) => n.toLocaleString('pt-BR') + ' ' + (n === 1 ? um : varios)
/** "6 tópicos", "412 palavras" ou "tabela de 12 linhas", com o nome do arquivo antes, se ele veio de um. */
export function infoRoteiro(roteiro: string, arquivo?: string): string {
  const j = jeitoDoRoteiro(roteiro)
  if (!j) return ''
  const t = j.tipo === 'topicos' ? conta(j.n, 'tópico', 'tópicos') : j.tipo === 'tabela' ? 'tabela de ' + conta(j.n, 'linha', 'linhas') : conta(j.n, 'palavra', 'palavras')
  return arquivo ? arquivo + ' · ' + t : t
}

// ---------- o pedido ----------

/**
 * O que vai para a IA sobre o roteiro, no pedido da decupagem e no da comparação. As regras de cada tipo de apontamento estão na função
 * "decupar"; aqui vai por escrito como ler um roteiro que não é um texto para ser dito palavra por palavra.
 */
export function guiaRoteiro(roteiro: string): string {
  const ts = topicosDo(roteiro)
  return (
    'Roteiro planejado (compare com a gravação, como pedido em "comparacao"). A pessoa manda o roteiro do jeito que tem: o texto completo, só os tópicos, uma tabela, anotações soltas ou a legenda de outro vídeo. Antes de comparar, entenda de que tipo ele é:\n' +
    '- Texto para ser falado: compare fala por fala.\n' +
    '- Tópicos, pauta ou anotações: a pessoa fala com as palavras dela. O que importa é se cada assunto foi tratado, em qualquer tomada e com quaisquer palavras; o nome do tópico não precisa ser dito. Confira um por um, na ordem, e registre só: "faltou" para cada assunto que não foi tratado em nenhum trecho gravado; "diverge" para o assunto que só foi citado ou ficou pela metade ("gravado" copia as palavras em que ele aparece e "explicacao" diz o que ficou de fora), ou em que um número, nome ou termo saiu diferente do anotado; "a_mais" só para um assunto inteiro que não está na lista, nunca para detalhes ou exemplos de um tópico. Em "faltou" e "diverge", copie em "roteiro" o tópico como está escrito, um por item, sem juntar dois. Não deixe de fora nenhum assunto que faltou: para eles não vale o limite de itens, e eles vêm antes dos outros.\n' +
    '- Tabela: compare só a coluna do que é falado; as outras (cena, imagem, tempo) são orientação.\n' +
    'Em todos, ignore o que não é para ser falado: títulos, "Cena 1", nomes de quem fala, indicações de imagem, música e tempo, links.' +
    (ts ? '\nPelo formato, parece uma lista de assuntos. Se for, são estes ' + ts.length + ', e em "roteiro" vai o texto de um deles por item:\n' + ts.map((t, i) => i + 1 + '. ' + t).join('\n') : '') +
    '\n\nO roteiro:\n' +
    roteiro.slice(0, MAX)
  )
}

// ---------- o parecer ----------

export interface ParecerTopico {
  t: string
  /** falou = o assunto foi tratado; parte = só citado, pela metade ou com um dado diferente; faltou = não apareceu. */
  st: 'falou' | 'parte' | 'faltou'
  /** O que a IA apontou sobre ele (nada, quando foi tratado). */
  pontos: PontoComparacao[]
}
export interface Parecer {
  topicos: ParecerTopico[]
  /** O que não é sobre nenhum deles: um assunto a mais, por exemplo. */
  soltos: PontoComparacao[]
}
/** Quanto de a está em b (0 a 1), pelas palavras. */
const dentro = (a: string[], b: Set<string>) => (a.length ? a.filter((x) => b.has(x)).length / a.length : 0)
/** O que aconteceu com cada assunto: a IA aponta os que faltaram e os que ficaram pela metade; os outros foram tratados. */
export function parecerTopicos(topicos: string[], comparacao: PontoComparacao[]): Parecer {
  const ks = topicos.map(chave)
  const contem = (k: string, x: string) => (' ' + k + ' ').includes(' ' + x + ' ')
  /** De quais assuntos é este ponto: o escrito igual; os que estão dentro dele ("Preço e entrega"); ou o mais parecido. */
  const deQuais = (c: PontoComparacao): number[] => {
    const k = c.tipo === 'a_mais' ? '' : chave(limpo(c.roteiro))
    if (!k) return []
    const igual = ks.indexOf(k)
    if (igual >= 0) return [igual]
    const juntos = ks.flatMap((x, i) => (x.length > 2 && contem(k, x) ? [i] : []))
    if (juntos.length) return juntos.filter((i) => !juntos.some((j) => j !== i && ks[j].length > ks[i].length && contem(ks[j], ks[i])))
    const ws = k.split(' ')
    const notas = ks.map((x) => (dentro(ws, new Set(x.split(' '))) + dentro(x.split(' '), new Set(ws))) / 2)
    const melhor = notas.indexOf(Math.max(...notas))
    return notas[melhor] >= 0.6 ? [melhor] : []
  }
  const ps: ParecerTopico[] = topicos.map((t) => ({ t, st: 'falou', pontos: [] }))
  const soltos: PontoComparacao[] = []
  for (const c of comparacao) {
    const quais = deQuais(c)
    if (!quais.length) soltos.push(c)
    for (const i of quais) {
      ps[i].pontos.push(c)
      if (ps[i].st !== 'faltou') ps[i].st = c.tipo === 'faltou' ? 'faltou' : 'parte'
    }
  }
  return { topicos: ps, soltos }
}
export const falados = (p: Parecer) => p.topicos.filter((x) => x.st === 'falou').length

/** O parecer dos tópicos numa frase. */
export function fraseTopicos(p: Parecer): string {
  const [n, ok] = [p.topicos.length, falados(p)]
  if (ok === n) return 'Todos os ' + n + ' assuntos foram falados'
  if (!ok) return 'Nenhum dos ' + n + ' assuntos foi falado' + (p.topicos.some((x) => x.st === 'parte') ? ' por inteiro' : '')
  return ok + ' dos ' + n + ' assuntos ' + (ok === 1 ? 'foi falado' : 'foram falados')
}
/** O parecer em poucas palavras, no que a decupagem diz ao acabar. */
export function resumoDoRoteiro(roteiro: string, comparacao: PontoComparacao[]): string {
  const ts = topicosDo(roteiro)
  if (ts) return falados(parecerTopicos(ts, comparacao)) + ' de ' + conta(ts.length, 'assunto', 'assuntos') + ' do roteiro'
  return conta(comparacao.length, 'ponto', 'pontos') + ' do roteiro'
}
/** O parecer de um texto numa frase: o que ainda falta conferir de cada tipo. */
export function fraseTexto(faltou: number, diverge: number, aMais: number): string {
  const ds = [
    ...(faltou ? [conta(faltou, 'parte ficou', 'partes ficaram') + ' de fora'] : []),
    ...(diverge ? [conta(diverge, 'trecho saiu diferente', 'trechos saíram diferentes')] : []),
    ...(aMais ? [conta(aMais, 'não estava', 'não estavam') + ' no roteiro'] : []),
  ]
  return ds.length ? ds.join(', ').replace(/, ([^,]*)$/, ' e $1') : 'Tudo o que estava no roteiro foi dito'
}
