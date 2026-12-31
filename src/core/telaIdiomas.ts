// Os textos escritos na tela do vídeo (motions, letterings, abertura) em outro idioma, sem rede nem tela: quais são, como cada um vai para a
// tradução e como volta para o lugar dele. O mesmo caminho (trocarTextos) recolhe e devolve, para os dois nunca se desencontrarem.
// Quem pede a tradução é editor/telaIA.ts; quem guarda, editor/telaTraduzida.ts.
import { numerosNo, separar } from './escritas'
import { ehTroca, MO_TPL, moNorm, type Campos, type TplId } from './motion'
import type { ModeloVinheta } from './vinheta'

/** Um texto da tela. */
export interface TextoTela {
  /** Como está escrito, numa linha só. É por ele que a tradução é achada: enquanto ele não muda, ela vale. */
  o: string
  /** Precisa continuar sendo uma palavra só. */
  uma?: boolean
}
/** O original → a tradução. */
export type MapaTela = Record<string, string>

/** No pedido, onde a pessoa quebrou a linha. */
const QUEBRA = '⏎'
const numaLinha = (s: string) =>
  s
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join(' ' + QUEBRA + ' ')

/** Moedas e medidas que se escrevem igual em qualquer lugar: "R$ 97", "2x", "12 km". */
const MEDIDAS = /(?<!\p{L})(?:R\$|US\$|x|km|kg|cm|mm|m|g|ml|l|gb|mb|tb|kb|hz|khz|fps|px|k|h|min|s)(?![\p{L}])/giu
/** Um perfil, um endereço ou um e-mail. */
const ENDERECO = /^@[\p{L}\p{N}._-]+$|^(?:https?:\/\/|www\.)\S+$|^\S+@\S+\.\w+$|^[\w-]+(?:\.[\w-]+)*\.(?:com|net|org|br|io|tv|app|me|co|ai|dev|edu|gov|info|store|shop|site|online|link)(?:\.\w{2})?(?:\/\S*)?$/iu
/** Há o que traduzir nele? */
export const temPalavra = (o: string) => !ENDERECO.test(o) && /\p{L}/u.test(o.replace(MEDIDAS, ''))

type Troca = (t: TextoTela) => string | undefined
/** Um texto: o que só tem número ou endereço nunca vai para a IA. */
function um(s: string, troca: Troca, num: (s: string) => string, uma = false): string {
  const o = numaLinha(s)
  if (!o) return s
  if (!temPalavra(o)) return ENDERECO.test(o) ? s : num(s)
  return troca({ o, ...(uma && { uma }) }) ?? s
}

/** "Loja: 32" e "Loja 32" (como em lerDados, em editor/motionGraficos.ts). */
const DADO = [/^(.*?)\s*[:=–-]\s*([^:]*\d[^:]*)$/, /^(.*?)\s+((?:R\$\s*)?\d[\d.,]*\s*(?:%|mil|milhões)?)$/]
/** "2019: Primeiro vídeo". */
const DATA = [/^(.{1,16}?)\s*[:–]\s+(.*)$/, /^(\S+)\s+-\s+(.*)$/]
/** Quem fala, numa conversa. */
const EU = /^(?:>|eu\s*:)\s*/i
const OUTRO = /^(?:<|ele\s*:|ela\s*:|cliente\s*:)\s*/i
/** Uma linha de uma lista. As que têm duas partes voltam sempre como "parte: parte". */
function linha(tpl: TplId, l: string, f: (s: string) => string): string {
  const partes = tpl === 'gb' || tpl === 'gl' || tpl === 'eq' ? DADO : tpl === 'lt' ? DATA : null
  const m = partes && (l.match(partes[0]) ?? l.match(partes[1]))
  if (m && m[1].trim()) return f(m[1]) + ': ' + f(m[2])
  if (tpl === 'ch') {
    if (EU.test(l)) return '> ' + f(l.replace(EU, ''))
    if (OUTRO.test(l)) return '< ' + f(l.replace(OUTRO, ''))
  }
  return f(l)
}
/** A frase do marca-texto com a parte destacada entre asteriscos. */
function comDestaque(texto: string, destaque: string | undefined): string {
  const alvo = String(destaque ?? '').split(/\s+/).map(moNorm).filter(Boolean)
  if (!alvo.length || texto.includes('*')) return texto
  const ps = texto.trim().split(/\s+/)
  const a = ps.findIndex((_, i) => alvo.every((x, k) => moNorm(ps[i + k]) === x))
  if (a < 0) return texto
  const b = a + alvo.length - 1
  ps[a] = '*' + ps[a]
  // (a pontuação do fim fica de fora do destaque)
  ps[b] = ps[b].replace(/([.,;:!?…]*)$/, '*$1')
  return ps.join(' ')
}
/** Passa por cada texto que o motion mostra, na ordem da tela, e devolve os campos com o que `troca` respondeu (sem resposta, fica o original). */
function trocarTextos(tpl: TplId, campos: Campos, troca: Troca, num: (s: string) => string = (s) => s): Campos {
  const out: Campos = { ...campos }
  const f = (s: string) => um(s, troca, num)
  for (const [k] of MO_TPL[tpl]?.campos ?? []) {
    const v = campos[k]
    if (!v?.trim()) continue
    // (a rede é uma marca, e o ícone sai dela)
    if (tpl === 'so' && k === 'rotulo') continue
    if (k === 'itens') out[k] = v.split('\n').map((l) => (l.trim() ? linha(tpl, l.trim(), f) : l)).join('\n')
    else if (tpl === 'hl' && k === 'destaque') continue
    else if (tpl === 'hl') {
      const s = comDestaque(v, campos.destaque)
      out[k] = f(s)
      if (out[k] !== s) out.destaque = ''
      else out[k] = v
    } else out[k] = um(v, troca, num, tpl === 'let')
  }
  // (as palavras do desenho que a pessoa trocou)
  for (const [k, v] of Object.entries(campos)) if (ehTroca(k) && v.trim()) out[k] = f(v)
  return out
}

/** Os textos de um motion que precisam de tradução. */
export function textosDoMotion(tpl: TplId, campos: Campos): TextoTela[] {
  const out: TextoTela[] = []
  trocarTextos(tpl, campos, (t) => (out.push(t), undefined))
  return out
}
/**
 * Os campos no outro idioma. Junto deles vão, com um @: o idioma ('@'), que muda as letras, os números e as palavras fixas do desenho, e o
 * original de cada campo ('numero@'), de onde o desenho tira o tamanho de uma barra ou o ícone de um botão.
 */
export function camposNo(tpl: TplId, campos: Campos, mapa: MapaTela, id: string): Campos {
  const out = trocarTextos(
    tpl,
    campos,
    ({ o, uma }) => {
      const t = mapa[o]
      return t == null ? undefined : uma ? t : separar(t, id)
    },
    (s) => numerosNo(s, id),
  )
  for (const [k, v] of Object.entries(campos)) out[k + '@'] = v
  out['@'] = id
  return out
}
/** O campo como a pessoa o escreveu, também no motion traduzido. */
export const original = (campos: Campos, k: string): string | undefined => campos[k + '@'] ?? campos[k]

/** Os textos da abertura ou do encerramento. */
export const textosDoModelo = (m: Pick<ModeloVinheta, 'titulo' | 'sub' | 'trocas'>): TextoTela[] => [m.titulo, m.sub, ...Object.values(m.trocas ?? {})].flatMap((s) => (s?.trim() && temPalavra(numaLinha(s)) ? [{ o: numaLinha(s) }] : []))
/** O modelo dela no outro idioma. */
export function modeloNo(m: ModeloVinheta, mapa: MapaTela, id: string): ModeloVinheta {
  const f = (s: string) => um(s ?? '', ({ o }) => (mapa[o] == null ? undefined : separar(mapa[o], id)), (x) => numerosNo(x, id))
  const trocas = m.trocas && Object.fromEntries(Object.entries(m.trocas).map(([k, v]) => [k, f(v)]))
  return { ...m, titulo: f(m.titulo), sub: f(m.sub), ...(trocas && { trocas }), idioma: id, de: { titulo: m.titulo, sub: m.sub } }
}

/** Todos os textos, um de cada. */
export function semRepetir(ts: TextoTela[]): TextoTela[] {
  const m = new Map<string, TextoTela>()
  for (const t of ts) if (!m.has(t.o) || t.uma) m.set(t.o, t)
  return [...m.values()]
}
/**
 * A resposta da IA pronta para guardar: as quebras de volta no lugar e os acentos juntos das letras. Quebra ou destaque que não está em `o`, o original,
 * também não entra: numa lista, a linha a mais seria um item a mais.
 */
export function arrumarTela(t: string, o: string): string {
  const r = t
    .normalize('NFC')
    .split(QUEBRA)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join(o.includes(QUEBRA) ? '\n' : ' ')
  return o.includes('*') ? r : r.replace(/\*/g, '')
}
