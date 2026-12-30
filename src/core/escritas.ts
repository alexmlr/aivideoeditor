// Como se escreve em cada idioma, sem tela: as letras que se desenham juntas, as palavras de quem não usa espaço entre elas, a ordem de quem
// lê da direita para a esquerda e a pontuação dos números. É o que deixa os motions e a abertura saírem traduzidos (core/telaIdiomas.ts).

/** Entre duas palavras escritas coladas (japonês, chinês, tailandês): não aparece, e a linha pode quebrar ali. */
export const COLA = '\u200b'
/** Prende a direção da palavra: sem ela, o ponto final do árabe iria para o lado errado. */
const RLM = '\u200f'
/** Onde uma palavra acaba. */
export const ENTRE_PALAVRAS = /[\s\u200b]+/

const DIREITA = /[\u0590-\u08ff\u200f\ufb1d-\ufdff\ufe70-\ufefc]/
/** Tem árabe ou hebraico? */
export const daDireita = (s: string) => DIREITA.test(s)

/** Letras que se ligam umas às outras: o árabe e as escritas da Índia. (No hebraico e no tailandês, elas também não se afastam nem se apertam.) */
export const letrasLigadas = (s: string) => /[\u0590-\u08ff\u0900-\u0e7f\ufb1d-\ufdff\ufe70-\ufefc]/.test(s)

/** Letras feitas de mais de um sinal: acentos soltos, o hindi, o tailandês e os emojis compostos. */
const COMPOSTAS = /[\p{M}\u200d\u0e30-\u0e4e]/u
let grafemas: Intl.Segmenter | null = null
/** Um texto letra por letra, como quem o digita: cada uma com os acentos dela. */
export function toques(s: string): string[] {
  if (!COMPOSTAS.test(s)) return [...s]
  grafemas ??= new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  return Array.from(grafemas.segment(s), (x) => x.segment)
}
/** As letras de uma palavra, como se desenham. O árabe e o hebraico não se separam: a palavra anda inteira. */
export const letrasDe = (s: string): string[] => (DIREITA.test(s) ? [s] : toques(s))

// ---------- da direita para a esquerda ----------

/** As palavras de um texto em árabe ou hebraico, cada uma com a direção presa nela. As latinas, e o número que vem depois delas, ficam como estão. */
export function prenderDirecao(ps: string[]): string[] {
  let latina = false
  return ps.map((p) => {
    latina = !DIREITA.test(p) && (latina || /\p{L}/u.test(p))
    return latina ? p : RLM + p + RLM
  })
}
/** A ordem em que as palavras de uma linha ficam na tela, da esquerda para a direita. Um nome em letras latinas ("Zivo Studio") não se inverte. */
export function ordemNaTela(ps: string[]): number[] {
  const trechos: number[][] = []
  ps.forEach((p, i) => {
    if (i && !DIREITA.test(p) && !DIREITA.test(ps[i - 1])) trechos[trechos.length - 1].push(i)
    else trechos.push([i])
  })
  return ps.some(daDireita) ? trechos.reverse().flat() : ps.map((_, i) => i)
}

// ---------- sem espaço entre as palavras ----------

const SEM_ESPACO = /^(ja|zh|th)\b/
/** O idioma escreve as palavras coladas? */
export const semEspaco = (id: string) => SEM_ESPACO.test(id)
const SO_SINAL = /^[\p{P}\p{S}]+$/u
const ABRE = /^[\p{Ps}\p{Pi}]+$/u
/** O que nunca começa uma linha: as partículas e as terminações do japonês, as partículas do chinês e a repetição do tailandês. */
const GRUDA: Record<string, RegExp> = {
  ja: /^(?:[\u3040-\u30ff者的性化式系]|でも|から|まで|より|だけ|など|って|なら|です|でし|でしょ|ます|まし|ませ|いる|いた|いま|いき|いっ|いく|ある|あり|あっ|ない|なく|なし|なかっ|なる|なり|なっ|なさ|する|した|して|しま|しっ|くだ|くだい|くれ|もら|もの|こと|ところ|さい|みる|みた|みま|おい|おく|しか|ほど|さえ|こそ|ので|のに|たい|たく|たら|たり|だっ|だろ|られ|れる|れた|せる|せず|させ|させる|そう|よう|らし|べき|はず|まま|ながら|つつ|ござい|とい|とし|とは|には|では|にも|への|との|での|につ|によ|にお|ついて|ため|たち|さん|さま|ごと|ずつ|くらい|ばかり)$/,
  zh: /^[的了吗呢吧着过们地得个]$/,
  th: /^[ๆฯ]/,
}
/** No japonês, o que vem em hiragana logo depois de um ideograma ou do katakana é a terminação ou a partícula dele: 変|わった não se separa. */
const TERMINA = /[\p{Script=Han}\p{Script=Katakana}ー]$/u
const HIRAGANA = /^[\u3041-\u309f]/
/** No japonês, o que se escreve antes da palavra por respeito. */
const ANTES = /^[ごお]$/
/** Uma palavra com o que se gruda nela não passa disto (letras). */
const GRUPO = 12
/**
 * Marca (com COLA) onde acaba cada palavra dos idiomas sem espaço. A pontuação fica com a palavra de trás, o parêntese que abre com a da
 * frente, e o número com a unidade dele. O destaque (*assim*) vira uma palavra à parte.
 */
export function separar(t: string, id: string): string {
  if (!semEspaco(id)) return t
  if (t.includes('\n')) return t.split('\n').map((l) => separar(l, id)).join('\n')
  const seg = new Intl.Segmenter(id, { granularity: 'word' })
  const gruda = GRUDA[id.slice(0, 2)]
  const ja = id.startsWith('ja')
  const partir = (s: string) => {
    const out: string[] = []
    let abre = ''
    const xs = Array.from(seg.segment(s), (x) => x.segment)
    xs.forEach((x, i) => {
      const u = out.length - 1
      if (ABRE.test(x) || (ANTES.test(x) && /^\p{Script=Han}/u.test(xs[i + 1] ?? ''))) abre += x
      else if (/^\s+$/.test(x)) out.push(' ')
      else if (u >= 0 && !abre && out[u] !== ' ' && (SO_SINAL.test(x) || ((gruda.test(x) || (ja && HIRAGANA.test(x) && TERMINA.test(out[u]))) && [...out[u] + x].length <= GRUPO) || (/\d$/.test(out[u]) && [...x].length <= 2))) out[u] += x
      else {
        out.push(abre + x)
        abre = ''
      }
    })
    if (abre) out.push(abre)
    return out.join(COLA).replaceAll(COLA + ' ' + COLA, ' ').replaceAll(COLA + ' ', ' ').replaceAll(' ' + COLA, ' ')
  }
  const ps = t.split('*')
  // (um asterisco sem par não é destaque)
  if (ps.length % 2 === 0) return partir(t)
  let out = ''
  ps.forEach((p, i) => {
    if (!p) return
    const x = i % 2 ? '*' + partir(p) + '*' : partir(p)
    const junto = !out || /\s$/.test(out) || /^\s/.test(x) || (!(i % 2) && SO_SINAL.test([...p][0]))
    out += (junto ? '' : COLA) + x
  })
  return out
}

// ---------- números ----------

export interface Pontuacao {
  /** O que separa os milhares e os centavos. */
  mil: string
  dec: string
}
const pontos = new Map<string, Pontuacao>()
/** O nosso espanhol é o da América Latina (1,250.50), e não o da Espanha (1.250,50). */
const local = (id: string) => (id === 'es' ? 'es-419' : id)
/** Como o idioma pontua os números (1.250,50 no Brasil; 1,250.50 em inglês). */
export function pontuacao(id: string): Pontuacao {
  let p = pontos.get(id)
  if (!p) {
    const ps = new Intl.NumberFormat(local(id), { numberingSystem: 'latn', useGrouping: 'always', minimumFractionDigits: 1 }).formatToParts(1234567.5)
    const de = (tipo: string, se: string) => ps.find((x) => x.type === tipo)?.value ?? se
    pontos.set(id, (p = { mil: de('group', '.'), dec: de('decimal', ',') }))
  }
  return p
}
/**
 * A pontuação dos números deste texto: a do idioma, a não ser que ele tenha sido escrito com a outra ("10,2" num texto em inglês). É com ela que
 * o desenho repete o número do jeito que está escrito.
 */
export function pontuacaoDe(s: string, id: string): Pontuacao {
  const p = pontuacao(id)
  const x = /\d[\d.,]*[.,]\d+/.exec(s)?.[0]
  if (!x) return p
  const sinais = x.match(/[.,]/g)!
  const ult = sinais[sinais.length - 1]
  const outro = ult === ',' ? '.' : ','
  // (com os dois sinais, o último é o dos centavos; o mesmo sinal duas vezes só pode ser o dos milhares)
  if (sinais.includes(outro)) return { mil: outro, dec: ult }
  const milhar = sinais.length > 1 || (ult !== p.dec && x.length - x.lastIndexOf(ult) === 4)
  if (ult === (milhar ? p.mil : p.dec)) return p
  return milhar ? { mil: ult, dec: outro } : { mil: outro, dec: ult }
}
/** Um valor escrito no idioma. mil = com o separador dos milhares. */
export const escreverValor = (v: number, casas: number, mil: boolean, id: string, p = pontuacao(id)) =>
  new Intl.NumberFormat(local(id), { numberingSystem: 'latn', useGrouping: mil ? 'always' : false, minimumFractionDigits: casas, maximumFractionDigits: casas })
    .formatToParts(v)
    .map((x) => (x.type === 'group' ? p.mil : x.type === 'decimal' ? p.dec : x.value))
    .join('')

/** Os números escritos à brasileira passam para a pontuação do idioma ("1.250,50" → "1,250.50"). O resto do texto fica igual. */
export const numerosNo = (s: string, id: string) =>
  s.replace(/(?<![\d.,])(?:\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+,\d+)(?![\d]|[.,]\d)/g, (x) => {
    const [a, b = ''] = x.split(',')
    return escreverValor(parseFloat(a.replaceAll('.', '') + '.' + (b || '0')), b.length, a.includes('.'), id)
  })
/** O caminho de volta: um texto do idioma com os números à brasileira, que é como o desenho os lê. */
export function numerosBR(s: string, id: string): string {
  const { mil, dec } = pontuacaoDe(s, id)
  if (mil === '.' && dec === ',') return s
  // (o espaço que separa os milhares pode vir de mais de um tipo)
  const sep = /\s/.test(mil) ? '[ \\u00a0\\u202f]' : '[' + mil + ']'
  const d = '[' + dec + ']'
  // (o hindi junta de dois em dois: 12,34,567)
  const milhares = '\\d{1,3}(?:' + sep + '\\d{' + (id === 'hi' ? '2,' : '') + '3})*' + sep + '\\d{3}'
  return s.replace(new RegExp(milhares + '(?:' + d + '\\d+)?(?!\\d)|\\d+' + d + '\\d+', 'g'), (x) => {
    const [a, b] = x.split(dec)
    const n = a.replace(/\D/g, '')
    return (n.length > 3 && a.length > n.length ? n.replace(/\B(?=(\d{3})+$)/g, '.') : n) + (b ? ',' + b : '')
  })
}
