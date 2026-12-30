// "Títulos e capítulos" (Finalização): a IA lê a fala do vídeo pronto e escreve os títulos, a descrição, os capítulos, as tags, os textos da
// miniatura e um post para cada rede. A pessoa escolhe, edita e copia. Só o texto das falas sobe (textosIA.ts).
import { create } from 'zustand'
import { capitulosNoVideo, descricaoYoutube, hashtag, pontoDe, tagsYoutube, type Capitulo } from '../core/publicar'
import { trechosDoVideo } from './agora'
import { comTempo, falasDoVideo } from './falasVideo'
import { fmtDur } from './formato'
import { andamento } from './funcaoIA'
import { ehVertical, useEditor } from './store'
import { juntar, letras, pedirTexto, sobreVideo } from './textosIA'

export type Rede = 'youtube' | 'instagram' | 'tiktok' | 'linkedin'
export const REDES: { id: Rede; n: string }[] = [
  { id: 'youtube', n: 'YouTube' },
  { id: 'instagram', n: 'Instagram' },
  { id: 'tiktok', n: 'TikTok' },
  { id: 'linkedin', n: 'LinkedIn' },
]
export type Tom = 'natural' | 'chamativo' | 'serio' | 'leve'
export const TONS: { id: Tom; n: string; pedido: string }[] = [
  { id: 'natural', n: 'Natural', pedido: 'natural, como quem conta para um amigo' },
  { id: 'chamativo', n: 'Chamativo', pedido: 'chamativo e curioso, que dá vontade de clicar, sem exagerar nem enganar' },
  { id: 'serio', n: 'Profissional', pedido: 'profissional e claro, para quem busca a informação' },
  { id: 'leve', n: 'Divertido', pedido: 'leve e bem-humorado' },
]

export interface Publicacao {
  titulos: string[]
  /** O título escolhido (a posição). */
  sel: number
  descricao: string
  capitulos: Capitulo[]
  tags: string[]
  hashtags: string[]
  /** Textos curtos para a miniatura. */
  capas: string[]
  posts: Partial<Record<Rede, string>>
}
interface Resposta {
  titulos: string[]
  descricao: string
  capitulos: { fala: number; titulo: string }[]
  tags: string[]
  hashtags: string[]
  capas: string[]
  posts: { rede: Rede; texto: string }[]
}
interface Estado {
  tom: Tom
  /** O que não pode faltar nos textos. */
  pontos: string
  /** A rede que está aberta. */
  rede: Rede
  r: Publicacao | null
  /** Os textos de antes do último pedido: dá para voltar para eles. */
  antes: Publicacao | null
  /** Voltou para eles: em `antes` ficam os mais novos. */
  voltou: boolean
  /** O último capítulo tirado, para desfazer. */
  tirado: { i: number; c: Capitulo } | null
  /** Escrevendo (0 a 1); null = parada. */
  indo: number | null
  erro: string
}
const VAZIO = { r: null, antes: null, voltou: false, tirado: null, indo: null, erro: '' }
export const usePublicar = create<Estado>(() => ({ tom: 'natural', pontos: '', rede: 'youtube', ...VAZIO }))
const semEd = useEditor.subscribe((s, a) => {
  if (s.token !== a.token) usePublicar.setState({ ...VAZIO, pontos: '' })
})
import.meta.hot?.dispose(semEd)

export async function escreverTextos() {
  if (usePublicar.getState().indo != null) return
  const { token, fontes, titulo } = useEditor.getState()
  const falas = falasDoVideo()
  if (!falas.length) return
  const { tom, pontos, r: antes } = usePublicar.getState()
  usePublicar.setState({ indo: 0.03, erro: '' })
  const parar = andamento(21 + letras(falas) / 900, (indo) => usePublicar.setState({ indo }))
  try {
    const r = await pedirTexto<Resposta>({
      acao: 'publicar',
      falas: comTempo(falas),
      pedido: juntar(
        'Redes para os posts: instagram, tiktok e linkedin.',
        'Tom: ' + TONS.find((x) => x.id === tom)!.pedido + '.',
        'O vídeo tem ' + fmtDur(trechosDoVideo().edDur) + (ehVertical(fontes) ? ' e é vertical.' : ' e é horizontal.'),
        !!titulo.trim() && 'O título de trabalho é "' + titulo.trim() + '".',
        !!pontos.trim() && 'Não pode faltar: ' + pontos.trim(),
        !!antes && 'Estes títulos o criador já viu; traga outros: ' + antes.titulos.join(' | '),
        sobreVideo(),
      ),
    })
    if (useEditor.getState().token !== token) return
    const da = new Map(falas.map((f) => [f.n, f]))
    usePublicar.setState({
      antes,
      voltou: false,
      tirado: null,
      r: {
        titulos: r.titulos, sel: 0, descricao: r.descricao, tags: r.tags, hashtags: r.hashtags.map(hashtag), capas: r.capas,
        capitulos: r.capitulos.flatMap((c) => (da.has(c.fala) ? [{ ...pontoDe(fontes, da.get(c.fala)!.T[0]), titulo: c.titulo }] : [])),
        posts: Object.fromEntries(r.posts.map((p) => [p.rede, p.texto])),
      },
    })
  } catch (e) {
    if (useEditor.getState().token === token) usePublicar.setState({ erro: (e as Error).message || 'A Zivo IA não respondeu.' })
  } finally {
    parar()
    if (useEditor.getState().token === token) usePublicar.setState({ indo: null })
  }
}
/** Troca os textos de agora pelos de antes (e de volta). */
export const voltarTextos = () => usePublicar.setState((s) => (s.antes ? { r: s.antes, antes: s.r, voltou: !s.voltou, tirado: null } : s))
export const mudarPublicacao = (p: Partial<Publicacao>) => usePublicar.setState((s) => (s.r ? { r: { ...s.r, ...p } } : s))
/** Tira um capítulo (titulo = o nome dele antes de a pessoa apagar o texto); desfazerCapitulo traz de volta o último. */
export const tirarCapitulo = (i: number, titulo?: string) =>
  usePublicar.setState((s) => (s.r?.capitulos[i] ? { r: { ...s.r, capitulos: s.r.capitulos.toSpliced(i, 1) }, tirado: { i, c: { ...s.r.capitulos[i], titulo: titulo || s.r.capitulos[i].titulo } } } : s))
export const desfazerCapitulo = () => usePublicar.setState((s) => (s.r && s.tirado ? { r: { ...s.r, capitulos: s.r.capitulos.toSpliced(s.tirado.i, 0, s.tirado.c) }, tirado: null } : s))

/** Os capítulos no vídeo de agora. */
export function capitulosAgora(r: Publicacao) {
  const { fontes, ranges, edDur } = trechosDoVideo()
  return capitulosNoVideo(r.capitulos, fontes, ranges, edDur)
}
/** O texto que vai no campo da rede, pronto para colar. */
export function textoDaRede(r: Publicacao, rede: Rede): string {
  if (rede === 'youtube') return descricaoYoutube({ descricao: r.descricao, capitulos: capitulosAgora(r), hashtags: r.hashtags })
  const p = r.posts[rede]?.trim()
  return p ? p + '\n\n' + r.hashtags.map(hashtag).join(' ') : ''
}
/** Tudo num arquivo de texto. */
export function tudoEmTexto(r: Publicacao): string {
  const bloco = (nome: string, t: string) => (t ? '=== ' + nome + ' ===\n\n' + t : '')
  return (
    [
      bloco('YouTube', [r.titulos[r.sel], textoDaRede(r, 'youtube'), 'Tags: ' + tagsYoutube(r.tags)].filter(Boolean).join('\n\n')),
      ...REDES.slice(1).map((x) => bloco(x.n, textoDaRede(r, x.id))),
      bloco('Outros títulos', r.titulos.filter((_, i) => i !== r.sel).join('\n')),
    ]
      .filter(Boolean)
      .join('\n\n\n')
      .replace(/\n/g, '\r\n') + '\r\n'
  )
}
