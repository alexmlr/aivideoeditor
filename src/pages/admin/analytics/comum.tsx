// O que as abas do Analytics compartilham: dados já calculados, formatação e o botão de explicação.
import type { ReactNode } from 'react'
import { PRECOS } from '../../../editor/estimativaIA'
import { diaBrasilia, somarDias, type AnalyticsIA, type Intervalo } from '../../../lib/analytics'
import { preparar, receitaPorOrg, resumir, situacaoEm, type Evento, type Mudanca, type Resumo, type Situacao } from '../../../lib/metricas'
import { reais, type Plano } from '../../../lib/planos'

/** Retorno da função analytics_clientes do banco. */
export interface AnalyticsClientes {
  ativos: number
  ativos_anterior: number
  contas: number
  clientes: ClienteUso[]
}
export interface ClienteUso {
  id: string
  tipo: Plano['tipo']
  nome: string | null
  membros: number
  /** Custo de IA no período, em dólar. */
  custo: number
  videos: number
  ativos: number
  ultimo_uso: string | null
}

export interface Margem {
  id: string
  nome: string
  detalhe?: string
  /** Centavos, no período. */
  receita: number
  custo: number
}

export interface DadosAbas {
  int: Intervalo
  hoje: string
  ia: AnalyticsIA
  uso: AnalyticsClientes
  eventos: Evento[]
  planos: Plano[]
  ms: Mudanca[]
  resumo: Resumo
  /** Assinaturas ativas no fim do período. */
  fim: Map<string, Situacao>
  margens: Margem[]
  margensPlano: Margem[]
  nomeOrg: (id: string) => string
  nomePlano: (id: string | null) => string
}

export function montar(int: Intervalo, hoje: string, ia: AnalyticsIA, uso: AnalyticsClientes, eventos: Evento[], cadastrados: Plano[]): DadosAbas {
  // um plano excluído continua no histórico
  const planos = [...cadastrados]
  for (const e of eventos) {
    for (const [id, nome] of [[e.plano_antes, e.plano_antes_nome], [e.plano_depois, e.plano_depois_nome]]) {
      if (id && !planos.some((p) => p.id === id)) planos.push({ id, nome: nome ?? 'Plano excluído', tipo: e.organizacao_tipo } as Plano)
    }
  }
  const clientes = new Map(uso.clientes.map((c) => [c.id, c]))
  const nomeOrg = (id: string) => (clientes.has(id) ? clientes.get(id)!.nome || 'Sem gestor' : 'Organização excluída')
  const nomePlano = (id: string | null) => planos.find((p) => p.id === id)?.nome ?? 'Sem plano'
  const ms = preparar(eventos)
  const fim = situacaoEm(ms, int.ate)
  const receita = receitaPorOrg(ms, int)

  const margens: Margem[] = []
  const porPlano = new Map<string, Margem>()
  for (const id of new Set([...receita.keys(), ...clientes.keys()])) {
    const r = receita.get(id) ?? 0
    const custo = (clientes.get(id)?.custo ?? 0) * PRECOS.dolar * 100
    if (!r && !custo) continue
    const s = fim.get(id)
    const plano = s?.plano ?? null
    margens.push({ id, nome: nomeOrg(id), detalhe: nomePlano(plano) + (s && !s.mrr ? ' · cortesia' : ''), receita: r, custo })
    const p = porPlano.get(plano ?? '') ?? { id: plano ?? '', nome: nomePlano(plano), receita: 0, custo: 0 }
    p.receita += r
    p.custo += custo
    porPlano.set(plano ?? '', p)
  }
  const ordem = (a: Margem, b: Margem) => a.receita - a.custo - (b.receita - b.custo)
  return {
    int, hoje, ia, uso, eventos, planos, ms, fim, nomeOrg, nomePlano,
    resumo: resumir(ms, int),
    margens: margens.sort(ordem),
    margensPlano: [...porPlano.values()].sort(ordem),
  }
}

export interface Alerta {
  titulo: string
  detalhe: string
  info?: boolean
}

const SEM_USO = 14

/** O que merece atenção agora: prejuízo, pagante parado, cancelamentos e gasto sem receita. */
export function alertas(d: DadosAbas): Alerta[] {
  const r: Alerta[] = []
  for (const m of d.margens) {
    const mrr = d.fim.get(m.id)?.mrr ?? 0
    // compara também com a mensalidade cheia: quem acabou de assinar ainda tem poucos dias de receita
    if (mrr > 0 && m.custo > Math.max(m.receita, mrr)) {
      r.push({ titulo: `${m.nome} custa mais do que paga`, detalhe: `Custo de IA de ${reais(m.custo)} para ${reais(m.receita)} de receita no período.` })
    }
  }
  const limite = somarDias(d.hoje, -SEM_USO)
  for (const [org, s] of situacaoEm(d.ms, d.hoje)) {
    const c = d.uso.clientes.find((x) => x.id === org)
    const desde = d.ms.filter((m) => m.org === org && m.antes === 0 && m.depois > 0).at(-1)?.dia
    if (!c || !s.mrr || !desde || desde > limite) continue
    const ultimo = c.ultimo_uso ? diaBrasilia(new Date(c.ultimo_uso)) : null
    if (ultimo && ultimo > limite) continue
    r.push({
      titulo: `${c.nome || 'Cliente sem gestor'} paga e não está usando`,
      detalhe: (ultimo ? `Último uso da IA em ${dataBr(ultimo)}.` : 'Ainda não usou a IA.') + ' Vale um contato antes que cancele.',
    })
  }
  const c = d.resumo.mov.cancelamento
  if (c.n) r.push({ titulo: plural(c.n, 'cancelamento no período', 'cancelamentos no período'), detalhe: `Menos ${reais(-c.valor)} de receita por mês.` })
  const semReceita = d.margens.filter((m) => m.custo > 0 && !m.receita)
  if (semReceita.length) {
    r.push({
      info: true,
      titulo: `${reais(semReceita.reduce((a, m) => a + m.custo, 0))} de IA sem receita`,
      detalhe: `Uso de ${plural(semReceita.length, 'organização', 'organizações')} em cortesia ou sem plano.`,
    })
  }
  return r
}

export const num = (v: number) => v.toLocaleString('pt-BR')
export const plural = (n: number, um: string, varios: string) => `${num(n)} ${n === 1 ? um : varios}`
export const pct = (v: number) => (v * 100).toLocaleString('pt-BR', { maximumFractionDigits: Math.abs(v) < 0.1 ? 1 : 0 }) + '%'
export const comSinal = (centavos: number) => (centavos > 0 ? '+ ' : '') + reais(centavos)
export const dataBr = (dia: string) => dia.split('-').reverse().join('/')

/** Botão "?" com a explicação da métrica; abre no mouse, no toque e no teclado. */
export function Ajuda({ texto }: { texto: string }) {
  return <button type="button" className="ajuda" aria-label={'O que é: ' + texto}>?<span role="tooltip" aria-hidden="true">{texto}</span></button>
}

export function Numero({ n, nome, valor, ajuda, children }: { n: 1 | 2 | 3 | 4; nome: string; valor: string; ajuda: string; children: ReactNode }) {
  return (
    <div className="numero" style={{ background: `var(--t${n})` }}>
      <span>{nome}<Ajuda texto={ajuda} /></span>
      <b>{valor}</b>
      <small>{children}</small>
    </div>
  )
}

export const SEM_ASSINATURA = 'Ainda não há assinaturas pagas neste período. Para atribuir um plano a um cliente, use a tela Organizações.'
