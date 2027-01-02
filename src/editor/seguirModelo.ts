// "Editar no estilo de outro vídeo": o que a IA copia do vídeo de modelo. Cada parte pode vir dele, ficar com a IA (que escolhe pelo assunto do
// vídeo da pessoa) ou já vir definida por ela: um template, um estilo de legenda, um clima ou um par de cores (PainelEscolha.tsx). O que ela
// define fica por cima do modelo, e desfazer devolve a parte a ele. Vai por escrito no recado: a função "editar-video" já sabe seguir um modelo.
import { MODELO, NAO, SEM_ESCOLHAS, type Escolhas, type PlanoEdicao } from '../core/edicaoIA'
import { escolhido, LUGARES, RITMOS, type AbaEscolha, type Marca } from './escolhasIA'
import type { IdVidro } from './IconesVidro'
import type { VideoModelo } from './videoModelo'

export type Segue = 'ritmo' | 'cores' | 'legendas' | 'motions' | 'musica'
interface ParteModelo {
  id: Segue
  k: IdVidro
  n: string
  /** O que ela pega dele. */
  d: string
  /** Para a IA. */
  a: string
  /** A galeria em que a pessoa define esta parte e o que o botão dela faz. */
  aba?: AbaParte
  dica?: string
}
type AbaParte = Extract<AbaEscolha, 'cores' | 'legendas' | 'motions' | 'trilha'>
export const PARTES_MODELO: ParteModelo[] = [
  { id: 'ritmo', k: 'ritmo', n: 'Ritmo', d: 'Cortes por minuto', a: 'o ritmo (quantos cortes, imagens e motions por minuto)' },
  { id: 'cores', k: 'cores', n: 'Cores', d: 'Textos e gráficos', a: 'as cores (cor1, cor2 e cor3)', aba: 'cores', dica: 'Escolher as cores' },
  { id: 'legendas', k: 'legendas', n: 'Legendas', d: 'Estilo e tamanho', a: 'as legendas (o estilo, o tamanho e o lugar)', aba: 'legendas', dica: 'Escolher o estilo das legendas' },
  { id: 'motions', k: 'motions', n: 'Motions', d: 'Textos animados', a: 'os motions (motions.do_modelo: true, se ele tiver letras, tarjas ou gráficos próprios)', aba: 'motions', dica: 'Escolher o template dos motions' },
  { id: 'musica', k: 'trilha', n: 'Música', d: 'O clima da trilha', a: 'a música (se ele tem e que clima combina com ele)', aba: 'trilha', dica: 'Escolher o clima da música' },
]
export const TUDO_DO_MODELO: Segue[] = PARTES_MODELO.map((p) => p.id)
/** As partes que a pessoa pode definir. */
export const DEFINIVEIS = PARTES_MODELO.filter((p): p is ParteModelo & { aba: AbaParte } => !!p.aba)

/** O que a pessoa definiu nesta parte, pelo nome ('' = nada: ela vem do modelo ou fica com a IA). */
export function definida(id: Segue, e: Escolhas): string {
  if (id === 'ritmo') return RITMOS.find((r) => r.id === e.ritmo)?.n ?? ''
  if (id === 'cores') return escolhido('cores', e)
  if (id === 'legendas') return e.legendas && escolhido('legendas', e)
  if (id === 'motions') return e.template && e.template !== MODELO ? escolhido('motions', e) : ''
  return e.trilha && escolhido('trilha', e)
}
/** A parte volta a vir do modelo (ou da IA, se ela não estava copiando). */
export const desfazer = (id: Segue): Partial<Escolhas> =>
  id === 'ritmo' ? { ritmo: '' } : id === 'cores' ? { cores: null } : id === 'legendas' ? { legendas: '', lugar: '' } : id === 'motions' ? { template: '', impacto: '' } : { trilha: '', pedido: '' }
/** De onde ela vem. */
export type Origem = 'modelo' | 'ia' | 'pessoa'
export const origemDe = (id: Segue, segue: Segue[], e: Escolhas): Origem => (definida(id, e) ? 'pessoa' : segue.includes(id) ? 'modelo' : 'ia')
/** O detalhe que a pessoa pôs numa parte que ela não definiu: o lugar das legendas, os momentos de impacto ou um pedido para a música. */
export function detalheDe(id: Segue, e: Escolhas): string {
  if (definida(id, e)) return ''
  if (id === 'motions') return e.impacto && (e.impacto === 'sim' ? 'com' : 'sem') + ' momentos de impacto'
  return id === 'legendas' ? (LUGARES.find((l) => l.id === e.lugar)?.n.toLowerCase() ?? '') : id === 'musica' ? e.pedido.trim() : ''
}

/** Liga ou desliga uma parte. A última que ainda vem do modelo não sai: sem nenhuma, ele não serviria para nada. */
export function alternar(segue: Segue[], id: Segue, e = SEM_ESCOLHAS): Segue[] {
  if (!segue.includes(id)) return TUDO_DO_MODELO.filter((x) => x === id || segue.includes(x))
  const ficam = segue.filter((x) => x !== id)
  return ficam.some((x) => origemDe(x, ficam, e) === 'modelo') ? ficam : segue
}

export function cortesPorMinuto(t: number) {
  const n = Math.round(t)
  return n < 1 ? 'Quase sem cortes' : n + (n > 1 ? ' cortes' : ' corte') + '/min'
}
/** O que já se sabe dele, medido no computador ('' = a IA vê nos quadros, ou não deu para medir). */
export function medidaDe(id: Segue, m: Pick<VideoModelo, 'trocas' | 'musica'> | null): string {
  if (id === 'ritmo' && m?.trocas != null) return cortesPorMinuto(m.trocas)
  if (id === 'musica' && m?.musica != null) return m.musica ? 'Com música' : 'Sem música'
  return ''
}

/** (só se ela não disse se quer os momentos de impacto) */
const IMPACTO_DELE = '; motions.impacto: true, se nele a pessoa aparece numa moldura ou no meio de elementos animados de tela cheia'
/** O que a IA ainda copia de uma parte, por escrito ('' = nada). */
function copiaDe(p: ParteModelo, segue: Segue[], e: Escolhas): string {
  if (!segue.includes(p.id)) return ''
  if (p.id !== 'legendas') return definida(p.id, e) ? '' : p.a + (p.id === 'motions' && !e.impacto ? IMPACTO_DELE : '')
  // (com o estilo ou o lugar já definidos, o tamanho ainda é o dele)
  if (e.legendas === NAO) return ''
  const oque = [!e.legendas && 'o estilo', 'o tamanho', !e.lugar && 'o lugar'].filter(Boolean)
  const lista = oque.slice(0, -1).join(', ') + (oque.length > 1 ? ' e ' : '') + oque[oque.length - 1]
  return e.legendas ? lista + ' das legendas' : 'as legendas (' + lista + ')'
}
/** O pedido de seguir o modelo, por escrito para a IA. O que a pessoa definiu fica de fora: vai com as escolhas dela (pedidoDasEscolhas). */
export function pedidoDoModelo(segue: Segue[], e = SEM_ESCOLHAS): string {
  const fora: Record<Segue, string> = {
    ritmo: 'o ritmo',
    // (o template com a cara dele já viria com as cores dele)
    cores: origemDe('motions', segue, e) === 'modelo' ? 'as cores (ponha outras em cor1, cor2 e cor3)' : 'as cores (cor1, cor2 e cor3 vazias)',
    legendas: 'as legendas',
    motions: 'os motions (motions.do_modelo: false)',
    musica: 'a música',
  }
  const siga = PARTES_MODELO.map((p) => copiaDe(p, segue, e)).filter(Boolean)
  const nao = TUDO_DO_MODELO.filter((id) => origemDe(id, segue, e) === 'ia')
  return [
    siga.length ? 'Edite o meu vídeo no estilo do vídeo de modelo.' : 'O vídeo de modelo é só uma referência: edite o meu pelo que eu escolhi.',
    siga.length && 'Siga dele: ' + siga.join('; ') + '.',
    nao.length && 'Não siga dele: ' + nao.map((id) => fora[id]).join('; ') + '. Isso você escolhe pelo assunto do meu vídeo.',
  ]
    .filter(Boolean)
    .join('\n')
}
/** Como o pedido aparece na conversa. (o que a pessoa definiu tem marca própria) */
export function marcaDoModelo(segue: Segue[], e = SEM_ESCOLHAS): Marca {
  const nomes = PARTES_MODELO.filter((p) => origemDe(p.id, segue, e) === 'modelo').map((p) => p.n.toLowerCase())
  if (!nomes.length) return { k: 'modelo', txt: 'Com um modelo de referência' }
  return { k: 'modelo', txt: nomes.length === PARTES_MODELO.length ? 'No estilo do modelo' : 'Do modelo: ' + (nomes.length > 1 ? nomes.slice(0, -1).join(', ') + ' e ' : '') + nomes[nomes.length - 1] }
}
/** Sem seguir os motions dele, a IA não cria um template novo (que é pago), mesmo que ela tenha posto isso no plano. */
export const semOTemplateDele = (p: PlanoEdicao, segue: Segue[]): PlanoEdicao => (segue.includes('motions') || !p.motions.doModelo ? p : { ...p, motions: { ...p.motions, doModelo: false } })
