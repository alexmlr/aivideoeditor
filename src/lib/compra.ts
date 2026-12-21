// Tela Assinatura: planos à venda, a assinatura de cada organização do usuário e o resumo do que muda ao escolher
// um plano. As regras de créditos são as do banco (assinatura_creditos): na assinatura nova entram os créditos do mês
// e, se a organização ainda não ganhou, o bônus do plano (só em plano pago); ao mudar para um plano com mais créditos,
// a diferença entra na hora; com menos, vale a partir da próxima renovação.
import { precoTabela, type Ciclo, type Plano } from './planos'
import { supabase } from './supabase'

export type PlanoVenda = Omit<Plano, 'a_venda'>

export interface OrgAssinatura {
  id: string
  nome: string | null
  tipo: Plano['tipo']
  papel: 'gestor' | 'editor'
  /** Pessoas na equipe hoje, com o gestor. */
  usuarios: number
  /** A organização ainda não recebeu o bônus de primeira assinatura. */
  tem_bonus: boolean
  assinatura: {
    plano_id: string
    plano: string
    ciclo: Ciclo
    preco: number
    creditos: number
    usuarios: number
    inicio: string
  } | null
}

export async function lerPlanosAVenda(): Promise<PlanoVenda[]> {
  const { data, error } = await supabase.rpc('planos_a_venda')
  if (error) throw error
  return (data ?? []) as PlanoVenda[]
}

export async function lerMinhasAssinaturas(): Promise<OrgAssinatura[]> {
  const { data, error } = await supabase.rpc('minhas_assinaturas')
  if (error) throw error
  return (data ?? []) as OrgAssinatura[]
}

export type Situacao = 'atual' | 'nova' | 'mais' | 'menos' | 'igual'

export interface Resumo {
  situacao: Situacao
  /** Por que não dá para escolher este plano; null = pode. */
  bloqueio: string | null
  /** Usuários cobrados: as pessoas da equipe hoje, no mínimo as vagas do plano (no individual, 1). */
  usuarios: number
  /** Valor por ciclo, com os usuários extras. */
  preco: number
  /** Equivalente por mês (anual ÷ 12). */
  porMes: number
  creditosMes: number
  /** Créditos que entram ao confirmar (do mês ou a diferença, mais o bônus). */
  creditosAgora: number
  bonus: number
}

export function resumoCompra(p: PlanoVenda, ciclo: Ciclo, org: OrgAssinatura): Resumo {
  const a = org.assinatura
  const usuarios = p.tipo === 'corporativo' ? Math.max(org.usuarios, p.vagas) : 1
  const preco = precoTabela({ ...p, a_venda: true }, ciclo, usuarios)
  const porMes = ciclo === 'anual' ? Math.round(preco / 12) : preco

  let situacao: Situacao = 'nova'
  if (a) {
    if (a.plano_id === p.id && a.ciclo === ciclo) situacao = 'atual'
    else situacao = p.creditos > a.creditos ? 'mais' : p.creditos < a.creditos ? 'menos' : 'igual'
  }
  const bonus = situacao === 'nova' && org.tem_bonus && preco > 0 ? p.bonus_creditos : 0
  const creditosAgora = situacao === 'nova' ? p.creditos + bonus : situacao === 'mais' ? p.creditos - (a?.creditos ?? 0) : 0

  let bloqueio: string | null = null
  if (situacao === 'atual') bloqueio = 'É o seu plano atual.'
  else if (org.papel !== 'gestor') bloqueio = 'Só o gestor da empresa pode mudar o plano.'
  else if (p.tipo !== org.tipo) {
    bloqueio = p.tipo === 'corporativo'
      ? 'Planos de empresa são contratados para uma equipe. Fale com a gente para criar a sua.'
      : 'Este plano é para uso individual.'
  } else if (p.tipo === 'corporativo' && org.usuarios > p.vagas && p.preco_vaga_extra == null) {
    bloqueio = `Este plano comporta ${p.vagas} usuários e a sua equipe tem ${org.usuarios}.`
  } else if (ciclo === 'anual' && p.preco_anual == null) {
    bloqueio = 'Este plano não tem opção anual.'
  }

  return { situacao, bloqueio, usuarios, preco, porMes, creditosMes: p.creditos, creditosAgora, bonus }
}

/** Maior desconto do anual entre os planos, em % inteira. */
export function maiorDescontoAnual(planos: Pick<Plano, 'preco_mensal' | 'preco_anual'>[]): number {
  let m = 0
  for (const p of planos) {
    if (p.preco_anual == null || p.preco_mensal <= 0) continue
    m = Math.max(m, Math.round((1 - p.preco_anual / (p.preco_mensal * 12)) * 100))
  }
  return m
}
