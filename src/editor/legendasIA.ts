// As legendas com a Zivo IA: revisar nomes, traduzir, quebra de linha e destaques. Só o texto das falas vai para a Edge Function "textos-ia";
// o que volta é posto nas palavras do roteiro (core/legendasIA.ts), então aparece na hora na prévia, sai na exportação e entra no
// desfazer. O pedido vai em lotes (textosIA.ts); se um deles falhar, vale o que já chegou.
import { create } from 'zustand'
import { acharCorrecoes, aplicarCorrecoes, aplicarDestaques, aplicarQuebras, emLotes, falasTexto, tirarDestaques, tirarQuebras, type Correcao, type Destaque, type Proposta, type QuebrasIA, type TipoCorrecao } from '../core/legendasIA'
import { remarcar } from '../core/regravar'
import { LOTE_REVISAR, LOTE_TEXTO } from './estimativaIA'
import { andamento } from './funcaoIA'
import { larguraLetra, limitesLegenda, useLegendas } from './legendas'
import { baseDaTraducao, casar, idiomaDe, juntarTraducao, porTraducao, useTraducoes, type BaseTrad } from './legendasIdiomas'
import { ehVertical, useEditor } from './store'
import { emFila, juntar, JUNTOS, letras, pedirTexto as pedir, plural, sobreVideo as sobre } from './textosIA'

export type FnLeg = 'revisar' | 'traduzir' | 'quebrar' | 'destacar'
export type Jeito = 'sentido' | 'curtas' | 'ritmo' | 'cinema'

/** Os jeitos de quebrar: o que vai no pedido, com as letras que cabem numa linha da legenda de agora. */
export const JEITOS: { id: Jeito; n: string; d: string; pedido: (lin: number) => string }[] = [
  {
    id: 'sentido',
    n: 'Frases completas',
    d: 'Cada legenda é uma ideia inteira',
    pedido: (lin) => `Frases completas: cada legenda é uma ideia inteira, em até 2 linhas de tamanho parecido, com até ${lin} letras cada linha. Prefira uma legenda por oração a uma legenda cheia.`,
  },
  {
    id: 'curtas',
    n: 'Curtas e rápidas',
    d: 'De 2 a 4 palavras, como nos Reels',
    pedido: (lin) => `Curtas e rápidas, como nos vídeos curtos das redes: cada legenda tem 1 linha só, de 2 a 4 palavras que fazem sentido juntas, com até ${Math.min(18, lin)} letras. Uma palavra de impacto pode ficar sozinha. Não use quebra de linha, só de legenda.`,
  },
  {
    id: 'ritmo',
    n: 'No ritmo da fala',
    d: 'Troca nas pausas de quem fala',
    pedido: (lin) => `No ritmo da fala: a legenda troca onde a pessoa respira ou faz uma pausa (as pausas estão marcadas) e não entrega o fim da frase antes de ele ser dito. Até 2 linhas, com até ${lin} letras cada uma.`,
  },
  {
    id: 'cinema',
    n: 'Estilo cinema',
    d: 'Duas linhas, a de cima mais curta',
    pedido: (lin) => `Estilo cinema: legendas em 2 linhas sempre que a frase der, a de cima mais curta que a de baixo, com até ${Math.min(42, lin)} letras cada uma. Cada legenda termina numa pontuação ou no fim de uma oração.`,
  },
]

interface Estado {
  /** A função aberta no painel. */
  fn: FnLeg
  /** O que a revisão corrige, e os nomes que a pessoa já escreveu do jeito certo. */
  tipos: Record<TipoCorrecao, boolean>
  certos: string
  jeito: Jeito
  chave: boolean
  emojis: boolean
  /** Os idiomas marcados. */
  sel: string[]
  /** O que está rodando (0 a 1). */
  indo: { fn: FnLeg; pct: number } | null
  erro: { fn: FnLeg; txt: string } | null
  /** O que a última função fez, para o painel dizer. */
  feito: { fn: FnLeg; txt: string } | null
  /** As correções achadas (null = ainda não revisou) e as que a pessoa desmarcou. */
  propostas: Proposta[] | null
  fora: string[]
  /** O andamento de cada idioma sendo traduzido, ou o erro dele. */
  idiomas: Record<string, { pct: number; erro?: string }>
  /** O painel está aberto. Fora dele, quando a IA termina, sai um aviso (AvisosIA.tsx). */
  vendo: boolean
  aviso: { txt: string; erro?: boolean } | null
}
const LIMPO = { indo: null, erro: null, feito: null, propostas: null, fora: [], idiomas: {}, aviso: null }
export const useLegIA = create<Estado>(() => ({ fn: 'revisar', tipos: { nome: true, termo: true, pontuacao: true }, certos: '', jeito: 'sentido', chave: true, emojis: false, sel: [], vendo: false, ...LIMPO }))
const IA = useLegIA
// outro vídeo: o que era do anterior sai (as traduções dele também)
const semEd = useEditor.subscribe((s, a) => {
  if (s.token === a.token) return
  IA.setState({ ...LIMPO, certos: '' })
  useTraducoes.setState({ lista: [], noVideo: null })
})
import.meta.hot?.dispose(semEd)

const FAZENDO: Record<FnLeg, string> = {
  revisar: 'A Zivo IA está revisando os nomes e os termos…',
  traduzir: 'A Zivo IA está traduzindo as legendas…',
  quebrar: 'A Zivo IA está refazendo as quebras de linha…',
  destacar: 'A Zivo IA está escolhendo os destaques da legenda…',
}
/** O que a barra do topo e a linha do tempo dizem enquanto a IA trabalha nas legendas (null = parada). */
export function useBarraLeg(): { txt: string; pct: number } | null {
  const indo = IA((s) => s.indo)
  return indo && { txt: FAZENDO[indo.fn], pct: indo.pct }
}
/** A pessoa abriu o painel ou saiu dele: o que ela já leu ali não fica para depois. */
export const olharLegIA = (vendo: boolean) => IA.setState((s) => (vendo ? { vendo, aviso: null } : { vendo, ...(!s.indo && { erro: null, feito: null }) }))
/** A IA terminou com o painel fechado: a pessoa fica sabendo por um aviso. */
const semAviso = IA.subscribe((s, a) => {
  if (!a.indo || s.indo || s.vendo) return
  const { erro, propostas, feito } = s
  if (erro) IA.setState({ aviso: { txt: erro.txt, erro: true } })
  else if (a.indo.fn === 'revisar' && propostas) IA.setState({ aviso: { txt: propostas.length ? 'A Zivo IA achou ' + plural(propostas.length, 'correção', 'correções') + ': confira em Legendas Animadas' : 'A Zivo IA não achou nada para corrigir nas legendas' } })
  else if (feito) IA.setState({ aviso: { txt: feito.txt } })
})
import.meta.hot?.dispose(semAviso)

const so = (l: { n: number; t: string }[]) => l.map(({ n, t }) => ({ n, t }))

/** Começa uma função: uma por vez. null = já tem outra rodando ou não há falas. */
function comecar(fn: FnLeg) {
  if (IA.getState().indo) return null
  const { items, token } = useEditor.getState()
  IA.setState({ indo: { fn, pct: 0.02 }, erro: null, feito: null })
  return { items, andar: (pct: number) => IA.setState((s) => (s.indo?.fn === fn ? { indo: { fn, pct } } : s)), vale: () => useEditor.getState().token === token }
}
const falhou = (fn: FnLeg, txt: string) => IA.setState({ indo: null, erro: { fn, txt } })

// ---------- revisar ----------
export async function revisar() {
  const falas = falasTexto(useEditor.getState().items)
  const c = falas.length ? comecar('revisar') : null
  if (!c) return
  IA.setState({ propostas: null, fora: [] })
  const { tipos, certos } = IA.getState()
  const pedido = juntar(
    'O que corrigir: ' + [tipos.nome && 'nomes de pessoas, marcas, empresas e lugares (tipo "nome")', tipos.termo && 'siglas, termos técnicos e palavras que a transcrição ouviu errado (tipo "termo")', tipos.pontuacao && 'pontuação e maiúsculas que atrapalham a leitura (tipo "pontuacao")'].filter(Boolean).join('; ') + '. Não proponha nada de outro tipo.',
    certos.trim() && 'Estes o criador já disse como se escreve; onde a fala tiver algo parecido com eles, use exatamente assim: ' + certos.trim(),
    sobre(),
  )
  const { rs, erro } = await emFila(emLotes(falas, LOTE_REVISAR), (l) => 7 + letras(l) / 700, c.andar, (l) => pedir<{ correcoes: Correcao[] }>({ acao: 'revisar', falas: so(l), pedido }))
  if (!c.vale()) return
  if (!rs.length) return falhou('revisar', erro)
  const { items } = useEditor.getState()
  const propostas = acharCorrecoes(items, falas, rs.flatMap((r) => r.correcoes ?? [])).filter((p) => tipos[p.tipo])
  IA.setState({ indo: null, propostas, erro: erro ? { fn: 'revisar', txt: erro } : null })
}
/** Escreve estas correções no roteiro. Os trechos marcados para virar motion acompanham as palavras. */
export const porCorrecoes = (ps: Proposta[]) =>
  useEditor.setState((s) => {
    const { items, mudou } = aplicarCorrecoes(s.items, ps)
    return { items, ...(mudou.length && { moPeds: s.moPeds.map((p) => mudou.reduce((y, m) => (m.uid === y.uid ? { ...y, sel: remarcar(y.sel, m.de, m.ate, m.novas) } : y), p)) }) }
  })
/** Põe no roteiro as correções marcadas. */
export function aplicarRevisao() {
  const { propostas, fora } = IA.getState()
  const ps = (propostas ?? []).filter((p) => !fora.includes(p.id))
  if (!ps.length) return
  porCorrecoes(ps)
  IA.setState({ propostas: null, fora: [], feito: { fn: 'revisar', txt: plural(ps.length, 'correção aplicada', 'correções aplicadas') } })
}
export const largarRevisao = () => IA.setState({ propostas: null, fora: [] })

// ---------- quebra de linha ----------
/** As letras que cabem numa linha da legenda de agora. */
export function letrasDaLinha() {
  const cfg = useLegendas.getState()
  return limitesLegenda(cfg, ehVertical(useEditor.getState().fontes), larguraLetra(cfg)).bloco
}
export async function quebrarLinhas() {
  const falas = falasTexto(useEditor.getState().items, true)
  const c = falas.length ? comecar('quebrar') : null
  if (!c) return
  const j = JEITOS.find((x) => x.id === IA.getState().jeito)!
  const pedido = 'O jeito escolhido: ' + j.pedido(letrasDaLinha())
  const { rs, erro } = await emFila(emLotes(falas, LOTE_TEXTO), (l) => 6 + letras(l) / 180, c.andar, (l) => pedir<{ falas: QuebrasIA[] }>({ acao: 'quebrar', falas: so(l), pedido }))
  if (!c.vale()) return
  const { items, n } = aplicarQuebras(useEditor.getState().items, falas, rs.flatMap((r) => r.falas ?? []))
  if (!n) return falhou('quebrar', erro || 'A Zivo IA não devolveu as quebras. Tente de novo.')
  useEditor.setState({ items })
  IA.setState({ indo: null, erro: erro ? { fn: 'quebrar', txt: erro } : null, feito: { fn: 'quebrar', txt: 'Legendas refeitas' } })
}
export function voltarQuebra() {
  useEditor.setState((s) => ({ items: tirarQuebras(s.items) }))
  IA.setState((s) => ({ feito: s.feito?.fn === 'quebrar' ? null : s.feito }))
}

// ---------- palavras-chave e emojis ----------
export async function destacar() {
  const falas = falasTexto(tirarDestaques(useEditor.getState().items))
  const { chave, emojis } = IA.getState()
  const c = falas.length && (chave || emojis) ? comecar('destacar') : null
  if (!c) return
  const pedido = juntar(
    'O que escolher: ' + [chave && 'as palavras-chave', emojis && 'os emojis'].filter(Boolean).join(' e ') + '.' + (chave ? '' : ' Deixe "palavras" vazio.') + (emojis ? '' : ' Deixe "emoji" e "depois" vazios.'),
    sobre(),
  )
  const { rs, erro } = await emFila(emLotes(falas, LOTE_TEXTO * 2), (l) => 6 + letras(l) / 600, c.andar, (l) => pedir<{ falas: Destaque[] }>({ acao: 'destacar', falas: so(l), pedido }))
  if (!c.vale()) return
  if (!rs.length) return falhou('destacar', erro)
  const r = aplicarDestaques(useEditor.getState().items, falas, rs.flatMap((x) => x.falas ?? []), { chave, emojis })
  useEditor.setState({ items: r.items })
  const txt = [chave && plural(r.n, 'destaque', 'destaques'), emojis && plural(r.emojis, 'emoji', 'emojis')].filter(Boolean).join(' e ')
  IA.setState({ indo: null, erro: erro ? { fn: 'destacar', txt: erro } : null, feito: { fn: 'destacar', txt: txt + ' na legenda' } })
}
export function voltarDestaques() {
  useEditor.setState((s) => ({ items: tirarDestaques(s.items) }))
  IA.setState((s) => ({ feito: s.feito?.fn === 'destacar' ? null : s.feito }))
}

// ---------- traduzir ----------
/** O que falta traduzir para um idioma: tudo ou, se ele já foi feito, só o que mudou desde então. */
export function faltaTraduzir(base: BaseTrad[], id: string): BaseTrad[] {
  const antes = useTraducoes.getState().lista.find((x) => x.id === id)
  return antes ? casar(base, antes).flatMap((c) => (c.velha ? [c.b] : [])) : base
}
/** Traduz para os idiomas marcados (ou para estes), todos ao mesmo tempo, cada um com o andamento dele. */
export async function traduzir(ids = IA.getState().sel) {
  const { items, fontes } = useEditor.getState()
  const base = baseDaTraducao(items, fontes)
  // a mesma lista de legendas numeradas para todos os idiomas: a IA lê também as vizinhas das que faltam
  const num = new Map(base.map((b, i) => [b, i + 1]))
  const tarefas = ids.map((id) => ({ id, falta: faltaTraduzir(base, id) })).filter((x) => x.falta.length)
  const c = tarefas.length ? comecar('traduzir') : null
  if (!c) return
  IA.setState({ idiomas: Object.fromEntries(tarefas.map((x) => [x.id, { pct: 0.02 }])) })
  const andarIdioma = (id: string, pct: number, erro?: string) => {
    if (!c.vale()) return
    IA.setState((s) => {
      const idiomas = { ...s.idiomas, [id]: { pct, erro: erro ?? s.idiomas[id]?.erro } }
      const ps = Object.values(idiomas)
      return { idiomas, indo: { fn: 'traduzir', pct: ps.reduce((a, x) => a + x.pct, 0) / ps.length } }
    })
  }
  // (os lotes de todos os idiomas numa fila só)
  type Lote = { id: string; l: { n: number; t: string }[] }
  const lotes = tarefas.flatMap(({ id, falta }) => emLotes(falta.map((b) => ({ n: num.get(b)!, t: b.o })), LOTE_TEXTO).map((l): Lote => ({ id, l })))
  const doId = new Map(tarefas.map((x) => [x.id, { lotes: lotes.filter((y) => y.id === x.id), pcts: new Map<Lote, number>(), novas: new Map<BaseTrad, string>(), erro: '' }]))
  let k = 0
  const um = async () => {
    while (k < lotes.length) {
      const lote = lotes[k++]
      const d = doId.get(lote.id)!
      if (d.erro) continue
      const andou = (p: number) => {
        d.pcts.set(lote, p)
        andarIdioma(lote.id, [...d.pcts.values()].reduce((a, x) => a + x, 0) / d.lotes.length)
      }
      const parar = andamento(4 + letras(lote.l) / 200, andou)
      try {
        const a = lote.l[0].n
        const b = lote.l[lote.l.length - 1].n
        const vizinhas = (de: number, ate: number) => base.slice(Math.max(0, de), Math.max(0, ate)).map((x) => x.o)
        const id = idiomaDe(lote.id)
        const r = await pedir<{ legendas: { n: number; t: string }[] }>({
          acao: 'traduzir',
          falas: lote.l,
          antes: vizinhas(a - 4, a - 1).join(' '),
          depois: vizinhas(b, b + 2).join(' '),
          pedido: juntar('Traduza para: ' + (id.para ?? id.n.toLowerCase()) + '.', sobre()),
        })
        const pedidas = new Set(lote.l.map((x) => x.n))
        for (const x of r.legendas ?? []) if (pedidas.has(x.n) && x.t?.trim()) d.novas.set(base[x.n - 1], x.t.trim().replace(/\s+/g, ' '))
        andou(1)
      } catch (e) {
        d.erro = (e as Error).message || 'A Zivo IA não respondeu.'
      } finally {
        parar()
      }
      // terminou este idioma: ele já aparece na lista, sem esperar pelos outros
      if (d.erro || [...d.pcts.values()].filter((p) => p === 1).length === d.lotes.length) {
        if (c.vale() && d.novas.size) porTraducao(juntarTraducao(useTraducoes.getState().lista.find((x) => x.id === lote.id), lote.id, base, d.novas))
        andarIdioma(lote.id, 1, d.erro || undefined)
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(JUNTOS + 1, lotes.length) }, um))
  if (!c.vale()) return
  const erros = [...doId.values()].filter((d) => d.erro)
  const feitos = [...doId].filter(([, d]) => !d.erro).map(([id]) => id)
  IA.setState((s) => ({
    indo: null,
    sel: s.sel.filter((x) => !feitos.includes(x)),
    idiomas: Object.fromEntries(Object.entries(s.idiomas).filter(([, x]) => x.erro)),
    erro: erros.length ? { fn: 'traduzir', txt: erros[0].erro } : null,
    feito: feitos.length ? { fn: 'traduzir', txt: plural(feitos.length, 'idioma pronto', 'idiomas prontos') } : null,
  }))
}
