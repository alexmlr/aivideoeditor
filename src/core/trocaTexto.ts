// Os textos de um motion, da abertura e do encerramento, um por um, para a pessoa trocar cada um onde ele aparece (editor/textoNaTela.ts): os que ela
// escreveu e as palavras que o próprio desenho escreve ("Seguir", "PLAY"). E como o que ela digita volta para o lugar dele.
import type { AlvoTexto } from './escrito'
import { camposDe, moUmaPalavra, type Campos, type TplId } from './motion'
import type { ModeloVinheta } from './vinheta'

export interface CampoTexto {
  id: string
  /** O nome dele nos ajustes ("Título"). */
  nome: string
  valor: string
  /** O que aparece no lugar dele quando está vazio; numa palavra do desenho, a de sempre. */
  padrao?: string
  /** Aceita mais de uma linha. */
  multi?: boolean
  /** É uma palavra do próprio desenho: ela pode voltar a ser a de sempre. */
  doDesenho?: boolean
  max?: number
}
/** O que o desenho escreve por conta própria: a palavra → como ela aparece agora. Com um @, o que ele põe no lugar de um campo vazio. */
export type Fixas = ReadonlyMap<string, string>

const UM: Record<string, string> = { Itens: 'Item', Etapas: 'Etapa', Partes: 'Parte', Mensagens: 'Mensagem' }
const semExemplo = (lab: string) => lab.replace(/\s*\(.*\)$/, '')
const nomeDaLinha = (lab: string, n: number) => {
  const s = semExemplo(lab).split(',')[0]
  return (UM[s] ?? s) + ' ' + n
}
const palavras = (fixas: Fixas, dela: (base: string) => string | undefined): CampoTexto[] =>
  [...fixas].filter(([b]) => b[0] !== '@').map(([b, no]) => ({ id: '#' + b, nome: 'Texto do template', valor: dela(b) ?? no, padrao: no, doDesenho: true }))

export function camposDeTexto(tpl: TplId, campos: Campos, fixas: Fixas = new Map()): CampoTexto[] {
  const out: CampoTexto[] = []
  for (const [k, lab, multi] of camposDe(tpl, campos)) {
    // (a palavra destacada já está na frase, e a rede é um ícone)
    if ((tpl === 'hl' && k === 'destaque') || (tpl === 'so' && k === 'rotulo')) continue
    const valor = campos[k] ?? ''
    if (k !== 'itens') out.push({ id: k, nome: semExemplo(lab), valor, padrao: fixas.get('@' + k), multi })
    else {
      let n = 0
      valor.split('\n').forEach((l, i) => l.trim() && out.push({ id: 'itens:' + i, nome: nomeDaLinha(lab, ++n), valor: l }))
    }
  }
  return [...out, ...palavras(fixas, (b) => campos['#' + b])]
}
/** Os campos com este texto no lugar. */
export function comTexto(tpl: TplId, campos: Campos, { id, padrao, doDesenho }: CampoTexto, v: string): Campos {
  if (doDesenho) {
    const { [id]: _, ...resto } = campos
    return v === padrao ? resto : { ...campos, [id]: v }
  }
  if (id.startsWith('itens:')) {
    const ls = (campos.itens ?? '').split('\n')
    ls[+id.slice(6)] = v.replace(/\s*\n\s*/g, ' ')
    return { ...campos, itens: ls.join('\n') }
  }
  // (o Lettering é uma palavra só)
  if (tpl === 'let') v = /\s/.test(v.trim()) ? moUmaPalavra(v) : v.replace(/\s/g, '')
  return { ...campos, [id]: v }
}
/** Sem as linhas que ficaram vazias numa lista. */
export const semLinhasVazias = (campos: Campos): Campos => (campos.itens && /^\s*$/m.test(campos.itens) ? { ...campos, itens: campos.itens.split('\n').filter((l) => l.trim()).join('\n') } : campos)

export const TEXTO_VINHETA = 90
export function camposDaVinheta(abre: boolean, { titulo, sub, trocas }: Pick<ModeloVinheta, 'titulo' | 'sub' | 'trocas'>, fixas: Fixas = new Map()): CampoTexto[] {
  return [
    { id: 'titulo', nome: abre ? 'Título' : 'Chamada', valor: titulo, max: TEXTO_VINHETA },
    { id: 'sub', nome: abre ? 'Subtítulo' : 'Texto menor', valor: sub, max: TEXTO_VINHETA },
    ...palavras(fixas, (b) => trocas?.[b]).map((c) => ({ ...c, max: 40 })),
  ]
}
/** O que muda no modelo da vinheta com este texto no lugar. */
export function modeloComTexto({ trocas }: Pick<ModeloVinheta, 'trocas'>, { id, padrao, doDesenho }: CampoTexto, v: string): Partial<ModeloVinheta> {
  if (!doDesenho) return { [id]: v }
  const { [id.slice(1)]: _, ...resto } = trocas ?? {}
  if (v !== padrao) resto[id.slice(1)] = v
  return { trocas: Object.keys(resto).length ? resto : undefined }
}

/** O que procurar no desenho. (Um número pode estar contando: se não for achado, é o que sobrou.) */
export const alvosDe = (cs: CampoTexto[]): AlvoTexto[] => cs.map((c) => ({ id: c.id, s: c.valor || c.padrao || '', sobra: !c.doDesenho && c.valor.length <= 14 && /\d/.test(c.valor) }))
