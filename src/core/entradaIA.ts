// O que a IA conectada mandou para uma ferramenta (core/ponte.ts), conferido antes de mexer em qualquer coisa. Aceita jeitos diferentes de dizer o
// mesmo ("3" ou "[3]" no lugar de 3, um item solto no lugar de uma lista, "3,4" escrito no terminal) e recusa o resto com uma frase que diz o que
// corrigir: quem a lê é a própria IA.
import type { Ferramenta } from './ponte'

interface Esquema {
  type?: string
  properties?: Record<string, Esquema>
  required?: string[]
  additionalProperties?: boolean | Esquema
  items?: Esquema
  enum?: string[]
  minimum?: number
  maximum?: number
  description?: string
}
class Errada extends Error {}
const errada = (txt: string): never => {
  throw new Errada(txt)
}

const SIM = ['true', 'sim', '1', 'yes']
const NAO = ['false', 'não', 'nao', '0', 'no']
/** Um texto que é JSON ('[…]', '{…}'), como vem do terminal. */
const deTexto = (v: unknown, abre: string) => {
  if (typeof v !== 'string' || !v.trim().startsWith(abre)) return v
  try {
    return JSON.parse(v) as unknown
  } catch {
    return v
  }
}
const falta = (v: unknown) => v === undefined || v === null

function valor(e: Esquema, bruto: unknown, onde: string): unknown {
  switch (e.type) {
    case 'integer':
    case 'number': {
      const n = typeof bruto === 'string' && bruto.trim() ? Number(bruto.trim().replace(/^\[(.*)\]$/, '$1').replace(',', '.')) : bruto
      if (typeof n !== 'number' || !Number.isFinite(n) || (e.type === 'integer' && !Number.isInteger(n))) return errada('"' + onde + '" precisa ser um número' + (e.type === 'integer' ? ' inteiro' : '') + '.')
      const [a, b] = [e.minimum ?? -Infinity, e.maximum ?? Infinity]
      return n < a || n > b ? errada('"' + onde + '" vai ' + (b === Infinity ? 'de ' + a + ' para cima' : 'de ' + a + ' a ' + b) + '.') : n
    }
    case 'boolean': {
      if (typeof bruto === 'boolean') return bruto
      const s = String(bruto).trim().toLowerCase()
      return SIM.includes(s) ? true : NAO.includes(s) ? false : errada('"' + onde + '" é true ou false.')
    }
    case 'array': {
      const v = deTexto(bruto, '[')
      const soltos = typeof v === 'string' && e.items?.type !== 'object'
      const lista = Array.isArray(v) ? v : soltos ? (v as string).split(e.items?.type === 'string' ? '|' : /[,;\s]+/).filter((x) => x.trim()) : [v]
      return lista.map((x, k) => valor(e.items ?? {}, x, onde + '[' + k + ']'))
    }
    case 'object': {
      const v = deTexto(bruto, '{')
      return v && typeof v === 'object' && !Array.isArray(v) ? objeto(e, v as Record<string, unknown>, onde) : errada('"' + onde + '" precisa ser um objeto.')
    }
    case 'string': {
      // (uma lista de linhas, como os itens de um motion)
      const s = Array.isArray(bruto) ? bruto.map(String).join('\n') : typeof bruto === 'object' ? errada('"' + onde + '" precisa ser um texto.') : String(bruto)
      if (!e.enum) return s
      return e.enum.find((x) => x === s.trim().toLowerCase()) ?? errada('"' + onde + '" é um destes: ' + e.enum.join(', ') + '.')
    }
    default:
      return bruto
  }
}
function objeto(e: Esquema, v: Record<string, unknown>, onde = ''): Record<string, unknown> {
  const nome = (k: string) => (onde ? onde + '.' : '') + k
  const props = e.properties ?? {}
  const livre = typeof e.additionalProperties === 'object' ? e.additionalProperties : null
  const fora = livre ? [] : Object.keys(v).filter((k) => !Object.hasOwn(props, k))
  if (fora.length) errada('Não conheço ' + fora.map((k) => '"' + nome(k) + '"').join(', ') + '. ' + (Object.keys(props).length ? 'Aqui entram: ' + Object.keys(props).join(', ') + '.' : 'Esta ferramenta não pede nada.'))
  for (const k of e.required ?? []) if (falta(v[k])) errada('Falta "' + nome(k) + '"' + (props[k]?.description ? ': ' + props[k].description : '') + '.')
  return Object.fromEntries(Object.entries(v).flatMap(([k, x]) => (falta(x) ? [] : [[k, valor(props[k] ?? livre ?? {}, x, nome(k))]])))
}

/** Os dados prontos para usar, ou o que há de errado neles. */
export function conferirEntrada(f: Pick<Ferramenta, 'entrada'>, entrada: unknown): { entrada: Record<string, unknown> } | { erro: string } {
  try {
    const v = deTexto(entrada ?? {}, '{')
    if (typeof v !== 'object' || v === null || Array.isArray(v)) return { erro: 'Mande um objeto JSON com os dados da ferramenta.' }
    return { entrada: objeto(f.entrada as Esquema, v as Record<string, unknown>) }
  } catch (e) {
    if (e instanceof Errada) return { erro: e.message }
    throw e
  }
}
