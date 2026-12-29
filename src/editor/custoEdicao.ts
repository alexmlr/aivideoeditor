// A conta de "Editar o vídeo todo com Zivo IA": quanto custa cada parte do plano neste vídeo, o que cabe no valor que a pessoa autorizou e os
// três valores sugeridos a ela. Só faz conta (nada de tela nem de estado): quem executa o plano usa a mesma, antes de cada chamada paga.
import { repartir, type MidiaDela } from '../core/cobrir'
import { ligada, ligar, type ParteEdicao, type PlanoEdicao } from '../core/edicaoIA'
import { SEM_IMPACTO, type CenaId, type GostoImpacto } from '../core/motionCena'
import { contaMotions, guiaMotions } from '../core/motionIA'
import { estimarIdeias, estimarKit, estimarMomentos, estimarMotion, estimarPlanoCenas } from './estimativaIA'
import { motorIA, motorQueAtende, usdMotor } from './motoresIA'

/** O que a conta precisa saber do vídeo. */
export interface ContaVideo {
  /** Segundos do vídeo editado (antes dos cortes, uma previsão). */
  dur: number
  vertical: boolean
  /** Letras do que é dito nele e quantas falas são. */
  letras: number
  falas: number
  /** Os motions que ele já tem e, deles, quantos são momentos de impacto. */
  motions: number
  cenas?: number
  /** As cenas de impacto de que a pessoa gosta (sem nenhuma, a IA escolhe entre todas). */
  gosto?: CenaId[]
  /** US$ do que não depende do plano: o que falta transcrever e decupar (0 = já feito), a voz limpa pela IA e a trilha. */
  transcrever: number
  decupar: number
  voz: number
  trilha: number
  /** Os motores que a pessoa usa. */
  motores: { imagem: string; video: string; miniatura: string }
  /** O que a pessoa já pôs no vídeo: fica como está, e não custa. */
  feito?: ParteEdicao[]
  /** As mídias dela com estes ids (as que ainda existem). */
  minhas?: (ids: string[]) => MidiaDela[]
}
export const jaFeita = (k: ItemConta, v: ContaVideo) => !!v.feito?.some((x) => x === k)

/** usd = o provável; max = o que fica reservado, para o valor autorizado nunca ser ultrapassado. */
export interface Custo {
  usd: number
  max: number
}
/** O Claude cobra pelo que responde, e isso varia; o resto tem preço de tabela. */
const FOLGA_TEXTO = 1.5
const texto = (usd: number): Custo => ({ usd, max: usd * FOLGA_TEXTO })
const tabela = (usd: number): Custo => ({ usd, max: usd })
export const somaCustos = (...cs: Custo[]): Custo => cs.reduce((a, c) => ({ usd: a.usd + c.usd, max: a.max + c.max }), { usd: 0, max: 0 })
/** (para comparar somas de centavos) */
const EPS = 1e-9
export const SEM_CUSTO: Custo = { usd: 0, max: 0 }
export const cabeEm = (c: Custo, resta: number) => c.max <= resta + EPS

// ---------- as mídias ----------

/** Os vídeos criados têm 4 s: é o que fica na linha do tempo (duracaoInsert). */
export const SEG_VIDEO_IA = 4
const ECONOMICO = { imagem: 'muse-image', video: 'pixverse-v6' }
const MELHOR = { imagem: 'nano-banana-3', video: 'seedance-2-5' }
/** O motor de cada nível: o do meio é o que a pessoa já usa. */
export function motorDoNivel({ tipo, nivel }: Pick<PlanoEdicao['midias'], 'tipo' | 'nivel'>, motores: Omit<ContaVideo['motores'], 'miniatura'>): string {
  const dela = motores[tipo]
  const outro = motorQueAtende(nivel === 'economico' ? ECONOMICO[tipo] : MELHOR[tipo], tipo)
  if (nivel === 'padrao') return dela
  // (o dela já é mais barato que o econômico, ou melhor que o "melhor": fica o dela)
  const [a, b] = [motorIA(dela), motorIA(outro)]
  return a && b && (nivel === 'economico' ? a.usd <= b.usd : a.usd >= b.usd) ? dela : outro
}
/** Criar uma mídia deste tipo, neste nível. */
export const usdMidia = (m: Pick<PlanoEdicao['midias'], 'tipo' | 'nivel'>, v: Pick<ContaVideo, 'motores'> | { motores: Omit<ContaVideo['motores'], 'miniatura'> }) => {
  const motor = motorIA(motorDoNivel(m, v.motores))
  return motor ? usdMotor(motor, SEG_VIDEO_IA) : 0
}
/** A IA escolhe as falas e escreve as cenas; depois, cada mídia é criada. */
const custoMidias = (m: PlanoEdicao['midias'], v: ContaVideo): Custo => somaCustos(texto(estimarPlanoCenas(v.letras * 1.6 + 900, m.n)), tabela(m.n * usdMidia(m, v)))

/** As mídias da pessoa que entram neste vídeo. fala = o que é dito nele, para escolher entre muitas. */
export const minhasNoVideo = (m: PlanoEdicao['minhas'], v: ContaVideo, fala = '') => repartir(v.minhas?.(m.ids) ?? [], { cobrir: m.cobrir, dur: v.dur, vertical: v.vertical, fala })
/** Letras de cada fala além do texto (o número e os tempos dela). */
const LETRAS_FALA = 24

const NIVEL_ABAIXO = { melhor: ['melhor', 'padrao', 'economico'], padrao: ['padrao', 'economico'], economico: ['economico'] } as const
/** As mídias que cabem em `resta`: antes de tirar muitas, vale um motor mais barato e, por fim, imagens no lugar de vídeos. */
export function midiasQueCabem(m: PlanoEdicao['midias'], v: ContaVideo, resta: number): PlanoEdicao['midias'] | null {
  const jeitos = [
    ...NIVEL_ABAIXO[m.nivel].map((nivel) => ({ ...m, nivel })),
    ...(m.tipo === 'video' ? (['padrao', 'economico'] as const).map((nivel) => ({ ...m, tipo: 'imagem' as const, nivel })) : []),
  ]
  for (const [i, j] of jeitos.entries()) {
    const ultimo = i === jeitos.length - 1
    // (poucas a menos, ainda no jeito pedido; no último, as que der)
    const minimo = ultimo ? 1 : Math.max(1, Math.ceil(m.n * 0.6))
    for (let n = m.n; n >= minimo; n--) if (cabeEm(custoMidias({ ...j, n }, v), resta)) return { ...j, n }
  }
  return null
}

// ---------- cada parte ----------

/** Além das partes do plano: os cortes (com a transcrição) e o template criado a partir do vídeo de referência. */
export type ItemConta = 'cortes' | 'template' | ParteEdicao
const QUADROS_MODELO = 3
/** Os momentos de impacto do plano. so = só eles, num vídeo que já tem os outros motions. */
export const impactoDoPlano = (p: PlanoEdicao, v: ContaVideo, so = false): GostoImpacto => ({ ...SEM_IMPACTO, on: p.motions.impacto, so, ids: v.gosto ?? [] })
/** Quantos motions a IA vai criar e, deles, os momentos de impacto. */
export const contaDosMotions = (p: PlanoEdicao, v: ContaVideo, so = false) =>
  contaMotions(p.motions.quanto, impactoDoPlano(p, v, so), { dur: v.dur, falas: v.falas, emPe: v.vertical, tem: v.motions, cenas: v.cenas ?? 0 })
/** O pedido leva a fala com os tempos, o guia dos tipos e o que se sabe do vídeo. */
export function custoMotions(p: PlanoEdicao, v: ContaVideo, so = false): Custo {
  const { im, alvo } = contaDosMotions(p, v, so)
  return alvo ? texto(estimarMotion(v.letras * 1.25 + guiaMotions(im).length + p.sobre.length, alvo)) : tabela(0)
}

export function custoDe(k: ItemConta, p: PlanoEdicao, v: ContaVideo): Custo {
  if (k === 'cortes') return somaCustos(tabela(v.transcrever), texto(v.decupar))
  if (k === 'template') return p.motions.usar && p.motions.doModelo && !jaFeita('motions', v) ? texto(estimarKit(QUADROS_MODELO)) : tabela(0)
  if (!ligada(p, k) || jaFeita(k, v)) return tabela(0)
  switch (k) {
    // (se só vai ser usada quando precisa, o provável é não usar: mas o valor fica reservado)
    case 'voz':
      return { usd: p.audio.voz === 'sempre' ? v.voz : 0, max: v.voz }
    case 'trilha':
      return tabela(v.trilha)
    // (sem um título dado pela pessoa, a IA lê a fala e escreve um)
    case 'abertura':
      return p.abertura.titulo ? tabela(0) : texto(estimarIdeias(v.letras))
    // (a IA vê uma imagem de cada uma e escolhe o momento; uma gravação que cobre o vídeo não precisa dela)
    case 'minhas':
      return texto(estimarMomentos(v.letras + LETRAS_FALA * v.falas, minhasNoVideo(p.minhas, v).curtas.length))
    case 'midias':
      return custoMidias(p.midias, v)
    case 'motions':
      return custoMotions(p, v)
    case 'miniatura': {
      const m = motorIA(v.motores.miniatura)
      return tabela(m ? usdMotor(m) : 0)
    }
    default:
      return tabela(0)
  }
}
export const TODOS_ITENS: ItemConta[] = ['cortes', 'voz', 'trilha', 'template', 'abertura', 'encerramento', 'minhas', 'midias', 'motions', 'legendas', 'miniatura']
export const custoTotal = (p: PlanoEdicao, v: ContaVideo): Custo => somaCustos(...TODOS_ITENS.map((k) => custoDe(k, p, v)))

// ---------- o que cabe no valor autorizado ----------

/** O que o valor autorizado mudou no plano. */
export interface Ajuste {
  k: ItemConta
  txt: string
}
export interface Encaixe {
  plano: PlanoEdicao
  conta: Custo
  ajustes: Ajuste[]
  /** Falso: nem a transcrição e os cortes cabem no valor. */
  cabe: boolean
  /** A IA escreve o título da abertura (falso: vai o que a decupagem sugere, sem custo). */
  escreveTitulo: boolean
}
const MIN_MIDIAS = 3
export const nomeMidias = (m: Pick<PlanoEdicao['midias'], 'tipo' | 'n'>) => m.n + ' ' + (m.tipo === 'video' ? (m.n > 1 ? 'vídeos' : 'vídeo') : m.n > 1 ? 'imagens' : 'imagem')

/**
 * O plano dentro de `limite` (US$): os cortes vêm primeiro; depois, o que mais importa no vídeo, em ordem. As mídias ficam com o que sobra
 * (elas se ajustam: menos, num motor mais barato), mas o que vem depois delas na ordem não come o mínimo delas. A voz que só vai ser usada
 * se a gravação precisar fica no fim da ordem: ela quase nunca precisa, e não tira do vídeo o que vai entrar com certeza.
 */
export function encaixar(p0: PlanoEdicao, v: ContaVideo, limite: number): Encaixe {
  let p = p0
  const ajustes: Ajuste[] = []
  const fora = (k: ParteEdicao, txt = 'fora do valor') => {
    p = ligar(p, k, false)
    ajustes.push({ k, txt })
  }
  const cortes = custoDe('cortes', p, v)
  let resta = limite - cortes.max
  const cabe = resta >= -EPS
  let guardado = 0
  const pega = (c: Custo) => {
    if (!cabeEm(c, resta - guardado)) return false
    resta -= c.max
    return true
  }
  const ordem = p0.audio.voz === 'precisa' ? [...p0.prioridade.filter((k) => k !== 'voz'), 'voz' as const] : p0.prioridade
  for (const k of ordem) {
    if (!ligada(p0, k) || jaFeita(k, v)) continue
    if (k === 'midias') {
      const min = custoMidias({ ...p0.midias, tipo: 'imagem', nivel: 'economico', n: Math.min(MIN_MIDIAS, p0.midias.n) }, v)
      if (cabeEm(min, resta)) guardado = min.max
      continue
    }
    const c = custoDe(k, p0, v)
    if (k === 'abertura') {
      // (sem as ideias da IA, ela sai com o título que a decupagem sugere: só muda o texto)
      if (c.max > 0 && !pega(c)) ajustes.push({ k, txt: 'com o título sugerido na decupagem' })
      continue
    }
    if (c.max > 0 && !pega(c)) {
      const sem = { ...p, motions: { ...p.motions, impacto: false } }
      if (k !== 'motions' || !p.motions.impacto || !pega(custoMotions(sem, v))) {
        fora(k)
        continue
      }
      p = sem
      ajustes.push({ k, txt: 'sem os momentos de impacto' })
    }
    if (k === 'motions' && p0.motions.doModelo && !pega(custoDe('template', p0, v))) {
      p = { ...p, motions: { ...p.motions, doModelo: false } }
      ajustes.push({ k: 'template', txt: 'um pronto, parecido com o do vídeo de referência' })
    }
  }
  if (p0.midias.usar && !jaFeita('midias', v)) {
    const m = midiasQueCabem(p0.midias, v, resta)
    if (!m) fora('midias')
    else {
      p = { ...p, midias: m }
      if (m.tipo !== p0.midias.tipo || m.n !== p0.midias.n) ajustes.push({ k: 'midias', txt: nomeMidias(m) + ' no lugar de ' + nomeMidias(p0.midias) })
      else if (m.nivel !== p0.midias.nivel) ajustes.push({ k: 'midias', txt: 'numa versão mais em conta' })
    }
  }
  const escreveTitulo = !ajustes.some((a) => a.k === 'abertura')
  // (o que ele custa de verdade: sem o título, a abertura não custa)
  const conta = custoTotal(escreveTitulo ? p : ligar(p, 'abertura', false), v)
  return { plano: p, conta, ajustes, cabe, escreveTitulo }
}

// ---------- os valores sugeridos ----------

export interface Nivel {
  id: 'essencial' | 'equilibrado' | 'completo'
  usd: number
}
/**
 * Até três valores para a pessoa escolher, já arredondados por `redondo` (na moeda em que ela vê): o mínimo (os cortes, as mídias dela e os motions), o do
 * meio (tudo, com imagens de um motor econômico) e o do plano inteiro. Valores quase iguais viram um só.
 */
export function niveis(p: PlanoEdicao, v: ContaVideo, redondo: (usd: number) => number): Nivel[] {
  const cortes = custoDe('cortes', p, v).max
  const essencial = redondo(cortes + custoDe('minhas', p, v).max + custoDe('motions', p, v).max)
  const completo = redondo(custoTotal(p, v).max)
  const leve = redondo(custoTotal({ ...p, midias: { ...p.midias, tipo: 'imagem', nivel: 'economico' } }, v).max)
  const entre = (x: number) => x >= essencial * 1.25 && x <= completo * 0.8
  const meio = entre(leve) ? leve : redondo(Math.sqrt(essencial * completo))
  return [
    ...(essencial > 0 && essencial < completo * 0.85 ? [{ id: 'essencial' as const, usd: essencial }] : []),
    ...(essencial > 0 && entre(meio) ? [{ id: 'equilibrado' as const, usd: meio }] : []),
    ...(completo > 0 ? [{ id: 'completo' as const, usd: completo }] : []),
  ]
}
/** Arredonda para cima, para um valor bom de ler: `porDolar` = quanto da moeda vale US$ 1 (reais ou créditos) e `passo`, o menor degrau. */
export const paraCima = (porDolar: number, passo: number) => (usd: number) => {
  const x = usd * porDolar
  if (x <= 0) return 0
  const d = x <= passo * 10 ? passo : x <= passo * 40 ? passo * 2 : x <= passo * 100 ? passo * 10 : passo * 20
  return (Math.ceil(x / d - 1e-6) * d) / porDolar
}
