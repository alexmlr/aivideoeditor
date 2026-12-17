// Métricas de assinatura do Analytics, calculadas a partir do histórico (assinatura_eventos).
// Definições usuais do mercado (Stripe, ChartMogul): MRR = receita mensal recorrente, com o anual valendo 1/12 por mês;
// cortesia (R$ 0) não conta como cliente pagante. Valores em centavos; dias no horário de Brasília.
import { baldes, diaBrasilia, diasNoIntervalo, somarDias, type Coluna, type Intervalo } from './analytics'
import type { Ciclo, EventoAssinatura, Plano } from './planos'

export type Evento = EventoAssinatura & { organizacao_id: string; organizacao_tipo: Plano['tipo'] }
export type Movimento = 'nova' | 'retorno' | 'expansao' | 'contracao' | 'cancelamento'

export const MOVIMENTOS: { id: Movimento; nome: string; cor: string }[] = [
  { id: 'nova', nome: 'Clientes novos', cor: 'var(--g1)' },
  { id: 'expansao', nome: 'Upgrades', cor: 'var(--g2)' },
  { id: 'retorno', nome: 'Retornos', cor: 'var(--g3)' },
  { id: 'contracao', nome: 'Downgrades', cor: 'var(--g4)' },
  { id: 'cancelamento', nome: 'Cancelamentos', cor: 'var(--g-neg)' },
]

/** Dias de um mês médio. */
const MES = 365.25 / 12

export interface Mudanca {
  dia: string
  org: string
  /** null: mudou sem mexer na receita (cortesia, troca pelo mesmo valor). */
  mov: Movimento | null
  antes: number
  depois: number
  planoAntes: string | null
  planoDepois: string | null
  ciclo: Ciclo | null
  motivo: string | null
}

/**
 * Classifica cada evento pelo efeito na receita, não pelo tipo gravado: cortesia que passa a pagar é cliente novo,
 * e pagante que vira cortesia conta como cancelamento.
 */
export function preparar(eventos: Evento[]): Mudanca[] {
  const jaPagou = new Set<string>()
  return [...eventos]
    .sort((a, b) => a.id - b.id)
    .map((e) => {
      const antes = e.mrr_antes
      const depois = e.mrr_depois
      let mov: Movimento | null = null
      if (antes === 0 && depois > 0) mov = jaPagou.has(e.organizacao_id) ? 'retorno' : 'nova'
      else if (antes > 0 && depois === 0) mov = 'cancelamento'
      else if (depois > antes) mov = 'expansao'
      else if (depois < antes) mov = 'contracao'
      if (depois > 0) jaPagou.add(e.organizacao_id)
      return {
        dia: diaBrasilia(new Date(e.criado_em)),
        org: e.organizacao_id,
        mov, antes, depois,
        planoAntes: e.plano_antes,
        planoDepois: e.plano_depois,
        ciclo: e.ciclo_depois,
        motivo: e.motivo,
      }
    })
}

export interface Situacao {
  mrr: number
  plano: string
  ciclo: Ciclo
}

/** Assinaturas ativas no fim do dia, por organização (inclui as cortesias, com mrr 0). */
export function situacaoEm(ms: Mudanca[], dia: string): Map<string, Situacao> {
  const s = new Map<string, Situacao>()
  for (const m of ms) {
    if (m.dia > dia) continue
    if (m.planoDepois && m.ciclo) s.set(m.org, { mrr: m.depois, plano: m.planoDepois, ciclo: m.ciclo })
    else s.delete(m.org)
  }
  return s
}

const somaMrr = (s: Map<string, Situacao>) => [...s.values()].reduce((a, x) => a + x.mrr, 0)
const pagantes = (s: Map<string, Situacao>) => [...s.values()].filter((x) => x.mrr > 0).length
const noPeriodo = (ms: Mudanca[], int: Intervalo) => ms.filter((m) => m.dia >= int.de && m.dia <= int.ate)

export interface Resumo {
  mrrInicio: number
  mrr: number
  pagantesInicio: number
  pagantes: number
  cortesias: number
  /** Soma da variação de MRR por movimento (negativa em downgrades e cancelamentos) e quantidade. */
  mov: Record<Movimento, { valor: number; n: number }>
  /** Receita média mensal por cliente pagante; null sem pagantes. */
  media: number | null
  /** Pagantes no início que não pagam mais no fim ÷ pagantes no início; null sem ninguém no início. */
  churn: number | null
  /** MRR no fim de quem já pagava no início ÷ MRR do início; acima de 1, os upgrades superam as perdas. */
  retencaoLiquida: number | null
  /** Igual, sem contar os aumentos. */
  retencaoBruta: number | null
  /** Receita média ÷ churn mensal; null enquanto não houver cancelamento para estimar. */
  valorVida: number | null
}

export function resumir(ms: Mudanca[], int: Intervalo): Resumo {
  const ini = situacaoEm(ms, somarDias(int.de, -1))
  const fim = situacaoEm(ms, int.ate)
  const mov = Object.fromEntries(MOVIMENTOS.map((m) => [m.id, { valor: 0, n: 0 }])) as Resumo['mov']
  for (const m of noPeriodo(ms, int)) {
    if (!m.mov) continue
    mov[m.mov].valor += m.depois - m.antes
    mov[m.mov].n++
  }
  const base = [...ini].filter(([, s]) => s.mrr > 0)
  const mrrInicio = somaMrr(ini)
  const mrr = somaMrr(fim)
  const nFim = pagantes(fim)
  const media = nFim ? mrr / nFim : null
  const fimDe = (org: string) => fim.get(org)?.mrr ?? 0
  const churn = base.length ? base.filter(([o]) => fimDe(o) === 0).length / base.length : null
  return {
    mrrInicio, mrr, mov, media, churn,
    pagantesInicio: base.length,
    pagantes: nFim,
    cortesias: fim.size - nFim,
    retencaoLiquida: mrrInicio ? base.reduce((a, [o]) => a + fimDe(o), 0) / mrrInicio : null,
    retencaoBruta: mrrInicio ? base.reduce((a, [o, s]) => a + Math.min(s.mrr, fimDe(o)), 0) / mrrInicio : null,
    valorVida: media != null && churn ? media / Math.min(1, (churn * MES) / diasNoIntervalo(int)) : null,
  }
}

/** Colunas do período com os valores de cada mudança somados por série. */
function agrupar(ms: Mudanca[], int: Intervalo, serie: (m: Mudanca) => [string, number] | null) {
  const b = baldes(int)
  const mapa = new Map<string, Coluna>(b.chaves.map((dia) => [dia, { dia, valores: {}, total: 0 }]))
  for (const m of noPeriodo(ms, int)) {
    const x = serie(m)
    const c = x && mapa.get(b.chave(m.dia))
    if (!x || !c) continue
    c.valores[x[0]] = (c.valores[x[0]] ?? 0) + x[1]
    c.total += x[1]
  }
  return { porMes: b.porMes, cols: [...mapa.values()] }
}

export const serieMovimentos = (ms: Mudanca[], int: Intervalo) => agrupar(ms, int, (m) => (m.mov ? [m.mov, m.depois - m.antes] : null))

/** Uma venda = cliente que começa (ou volta) a pagar; troca de plano não é venda. */
const ehVenda = (m: Mudanca) => (m.mov === 'nova' || m.mov === 'retorno') && !!m.planoDepois
export const serieVendas = (ms: Mudanca[], int: Intervalo, serieDe: (plano: string) => string) =>
  agrupar(ms, int, (m) => (ehVenda(m) ? [serieDe(m.planoDepois!), 1] : null))

/** MRR e clientes pagantes no fim de cada dia ou mês do período. */
export function serieSaldo(ms: Mudanca[], int: Intervalo) {
  const b = baldes(int)
  const pontos = b.chaves.map((dia, i) => {
    const ultimo = i + 1 < b.chaves.length ? somarDias(b.chaves[i + 1], -1) : int.ate
    const s = situacaoEm(ms, ultimo)
    return { dia, mrr: somaMrr(s), pagantes: pagantes(s) }
  })
  const cols = (campo: 'mrr' | 'pagantes'): Coluna[] => pontos.map((p) => ({ dia: p.dia, valores: { [campo]: p[campo] }, total: p[campo] }))
  return { porMes: b.porMes, mrr: cols('mrr'), pagantes: cols('pagantes') }
}

export interface LinhaPlano {
  plano: Plano
  pagantes: number
  cortesias: number
  mensais: number
  anuais: number
  mrr: number
  vendas: number
  /** Pagantes que vieram de outro plano e que foram para outro plano, no período. */
  entraram: number
  sairam: number
  cancelamentos: number
}

export function porPlano(ms: Mudanca[], int: Intervalo, planos: Plano[]): LinhaPlano[] {
  const fim = [...situacaoEm(ms, int.ate).values()]
  const per = noPeriodo(ms, int)
  const trocou = (m: Mudanca) => m.antes > 0 && m.depois > 0 && m.planoAntes !== m.planoDepois
  return planos
    .map((plano) => {
      const dele = fim.filter((s) => s.plano === plano.id)
      const pagam = dele.filter((s) => s.mrr > 0)
      return {
        plano,
        pagantes: pagam.length,
        cortesias: dele.length - pagam.length,
        mensais: pagam.filter((s) => s.ciclo === 'mensal').length,
        anuais: pagam.filter((s) => s.ciclo === 'anual').length,
        mrr: pagam.reduce((a, s) => a + s.mrr, 0),
        vendas: per.filter((m) => ehVenda(m) && m.planoDepois === plano.id).length,
        entraram: per.filter((m) => trocou(m) && m.planoDepois === plano.id).length,
        sairam: per.filter((m) => trocou(m) && m.planoAntes === plano.id).length,
        cancelamentos: per.filter((m) => m.mov === 'cancelamento' && m.planoAntes === plano.id).length,
      }
    })
    .sort((a, b) => b.mrr - a.mrr || b.vendas - a.vendas)
}

export interface Troca {
  de: string
  para: string
  n: number
  /** Variação de MRR somada. */
  valor: number
}

export function trocas(ms: Mudanca[], int: Intervalo): Troca[] {
  const t = new Map<string, Troca>()
  for (const m of noPeriodo(ms, int)) {
    if (!m.antes || !m.depois || !m.planoAntes || !m.planoDepois || m.planoAntes === m.planoDepois) continue
    const k = m.planoAntes + '>' + m.planoDepois
    const x = t.get(k) ?? { de: m.planoAntes, para: m.planoDepois, n: 0, valor: 0 }
    x.n++
    x.valor += m.depois - m.antes
    t.set(k, x)
  }
  return [...t.values()].sort((a, b) => b.n - a.n)
}

/** Motivos de cancelamento no período, do mais comum para o menos. */
export function motivos(ms: Mudanca[], int: Intervalo): { motivo: string; n: number }[] {
  const t = new Map<string, { motivo: string; n: number }>()
  for (const m of noPeriodo(ms, int)) {
    if (m.mov !== 'cancelamento') continue
    const motivo = m.motivo?.trim() || 'Não informado'
    const x = t.get(motivo.toLowerCase()) ?? { motivo, n: 0 }
    x.n++
    t.set(motivo.toLowerCase(), x)
  }
  return [...t.values()].sort((a, b) => b.n - a.n)
}

/** Receita do período por organização: o MRR de cada dia, proporcional a um mês médio. */
export function receitaPorOrg(ms: Mudanca[], int: Intervalo): Map<string, number> {
  const r = new Map<string, number>()
  const aberto = new Map<string, { dia: string; mrr: number }>()
  const somar = (org: string, de: string, ateExclusive: string, mrr: number) => {
    const a = de > int.de ? de : int.de
    const limite = somarDias(int.ate, 1)
    const b = ateExclusive < limite ? ateExclusive : limite
    if (mrr > 0 && a < b) r.set(org, (r.get(org) ?? 0) + (mrr * (diasNoIntervalo({ de: a, ate: b }) - 1)) / MES)
  }
  for (const m of ms) {
    const x = aberto.get(m.org)
    if (x) somar(m.org, x.dia, m.dia, x.mrr)
    aberto.set(m.org, { dia: m.dia, mrr: m.depois })
  }
  for (const [org, x] of aberto) somar(org, x.dia, somarDias(int.ate, 1), x.mrr)
  return r
}

export interface Coorte {
  /** Primeiro dia do mês em que começaram a pagar. */
  mes: string
  clientes: number
  /** Fração que ainda paga no fim de cada mês seguinte; o índice 0 é o próprio mês de entrada. */
  retencao: number[]
}

/** Retenção por mês de entrada: dos clientes que começaram a pagar no mês, quantos continuam pagando. */
export function coortes(ms: Mudanca[], hoje: string, maximo = 12): Coorte[] {
  const mesDe = (d: string) => d.slice(0, 7) + '-01'
  const seguinte = (m: string) => mesDe(somarDias(m, 31))
  const entrada = new Map<string, string>()
  for (const m of ms) if (m.mov === 'nova') entrada.set(m.org, mesDe(m.dia))
  if (!entrada.size) return []
  const atual = mesDe(hoje)
  const meses: string[] = []
  for (let m = [...entrada.values()].sort()[0]; m <= atual; m = seguinte(m)) meses.push(m)
  const uteis = meses.slice(-maximo)
  const situacoes = uteis.map((m) => situacaoEm(ms, m === atual ? hoje : somarDias(seguinte(m), -1)))
  return uteis
    .map((mes, i) => {
      const orgs = [...entrada].filter(([, e]) => e === mes).map(([o]) => o)
      return {
        mes,
        clientes: orgs.length,
        retencao: situacoes.slice(i).map((s) => orgs.filter((o) => (s.get(o)?.mrr ?? 0) > 0).length / orgs.length),
      }
    })
    .filter((c) => c.clientes > 0)
}
