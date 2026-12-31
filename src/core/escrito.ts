// Onde está cada texto da pessoa num desenho pronto. O desenho entrega as palavras (ou as letras) soltas que escreveu, na ordem, e o lugar de cada
// uma; aqui elas voltam a ser os textos. É o que deixa clicar num texto na prévia e trocá-lo ali mesmo. Quem anota o que foi escrito é
// editor/escrito.ts; quem usa, editor/textoNaTela.ts.

export interface Lugar {
  x0: number
  y0: number
  x1: number
  y1: number
}
/** Um pedaço de texto como foi escrito. `f` = quanto ele aparece (0 a 1; sem ele, inteiro). */
export interface Escrito extends Lugar {
  s: string
  f?: number
}
/** Um texto da pessoa. `sobra` = se ele não for achado (um número que ainda conta), fica com o maior texto que sobrou. */
export interface AlvoTexto {
  id: string
  s: string
  sobra?: boolean
}
export interface TextoAchado extends Lugar {
  id: string
  f?: number
}

/** Só letras e números, sem acentos nem maiúsculas. O que só tem sinais ("?!") fica como é. */
export function limpo(s: string): string {
  const n = s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]/gu, '')
  return n || s.replace(/\s|\p{Cf}/gu, '')
}
export const juntos = (a: Lugar, b: Lugar): Lugar => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) })
const area = (l: Lugar) => (l.x1 - l.x0) * (l.y1 - l.y0)

interface Pedaco {
  n: string
  l: Lugar
  f: number
  livre: boolean
}
/** O mesmo pedaço escrito várias vezes quase no mesmo lugar (as camadas de um relevo, a sombra) conta uma vez: vale a de cima. */
function semCamadas(es: Escrito[]): Pedaco[] {
  const out: Pedaco[] = []
  for (const { s, f = 1, ...l } of es) {
    const n = limpo(s)
    if (!n) continue
    const h = Math.max(1, l.y1 - l.y0)
    const perto = (a: number, b: number) => Math.abs(a - b) < h * 0.14
    let i = out.length - 1
    const ate = Math.max(0, out.length - 160)
    while (i >= ate && !(out[i].n === n && perto(out[i].l.x0, l.x0) && perto(out[i].l.y0, l.y0) && perto(out[i].l.x1, l.x1))) i--
    if (i >= ate) {
      out[i].l = l
      out[i].f = Math.max(f, out[i].f)
    } else out.push({ n, l, f, livre: true })
  }
  return out
}

interface Trecho {
  id: string
  /** Quantas letras ele cobre, e se é o texto inteiro. */
  n: number
  cheio: boolean
  ps: Pedaco[]
}
/** Os pedaços vizinhos que, juntos, estão dentro do texto. */
function trechosDe(ps: Pedaco[], id: string, alvo: string): Trecho[] {
  const out: Trecho[] = []
  for (let i = 0; i < ps.length; ) {
    let s = ''
    let j = i
    while (j < ps.length && alvo.includes(s + ps[j].n)) s += ps[j++].n
    if (j > i) out.push({ id, n: s.length, cheio: s === alvo, ps: ps.slice(i, j) })
    // (uma linha escrita de uma vez com mais alguma coisa: "Fonte: IBGE")
    else if (alvo.length > 2 && ps[i].n.includes(alvo)) out.push({ id, n: alvo.length, cheio: true, ps: [ps[i]] })
    i = Math.max(j, i + 1)
  }
  return out
}
/** Com menos letras do que isto, um pedaço solto não diz de que texto ele é. */
const POUCO = 3
const chega = (n: number, alvo: string) => n >= Math.min(POUCO, alvo.length)

/** Bem mais apagada do que a outra, uma repetição do texto é enfeite do fundo. */
const APAGADA = 0.45
/** O lugar de cada texto, uma vez para cada vez que ele aparece. Os que não estão no desenho agora ficam de fora. */
export function acharTextos(escritos: Escrito[], alvos: AlvoTexto[]): TextoAchado[] {
  const ps = semCamadas(escritos)
  const as = alvos.map((a) => ({ ...a, n: limpo(a.s) })).filter((a) => a.n)
  const out: TextoAchado[] = []
  const pega = (id: string, q: Pedaco[]) => {
    for (const p of q) p.livre = false
    out.push({ id, ...q.map((p) => p.l).reduce(juntos), f: Math.max(...q.map((p) => p.f)) })
  }
  const todos = as.map((a) => ({ a, ts: trechosDe(ps, a.id, a.n) }))
  // primeiro, cada texto fica com uma vez em que aparece inteiro (dois campos com o mesmo texto não disputam o mesmo lugar)
  for (const { a, ts } of todos.toSorted((x, y) => y.a.n.length - x.a.n.length)) {
    const t = ts.find((z) => z.cheio && z.ps.every((p) => p.livre))
    if (t) pega(a.id, t.ps)
  }
  // depois, as outras vezes e os que estão pela metade (as palavras que ainda não entraram)
  for (const t of todos.flatMap(({ a, ts }) => ts.filter((z) => chega(z.n, a.n))).sort((x, y) => +y.cheio - +x.cheio || y.n - x.n)) {
    const livres = t.ps.filter((p) => p.livre)
    if (livres.length && chega(livres.reduce((s, p) => s + p.n.length, 0), as.find((a) => a.id === t.id)!.n)) pega(t.id, livres)
  }
  const falta = () => as.filter((a) => !out.some((o) => o.id === a.id))
  // com a sombra escrita entre uma letra e outra, elas não ficam vizinhas: vale a ordem
  for (const a of falta()) {
    const q: Pedaco[] = []
    let k = 0
    for (const p of ps) {
      if (!p.livre || !a.n.startsWith(p.n, k)) continue
      q.push(p)
      k += p.n.length
    }
    if (q.length && k >= a.n.length * 0.8) pega(a.id, q)
  }
  for (const a of falta().filter((x) => x.sobra)) {
    const p = ps.filter((x) => x.livre && /\p{N}/u.test(x.n)).sort((x, y) => area(y.l) - area(x.l))[0]
    if (p) pega(a.id, [p])
  }
  return out.filter((t) => t.f! >= APAGADA * Math.max(...out.filter((o) => o.id === t.id).map((o) => o.f!)))
}
/** O texto que está neste ponto (o menor, quando um cobre o outro). */
export function textoEm<T extends Lugar>(ts: T[], x: number, y: number, folga = 0): T | null {
  return ts.filter((t) => x >= t.x0 - folga && x <= t.x1 + folga && y >= t.y0 - folga && y <= t.y1 + folga).sort((a, b) => area(a) - area(b))[0] ?? null
}
