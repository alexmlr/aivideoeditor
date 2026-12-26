// Tela Assinatura: planos à venda, a assinatura de cada organização do usuário e o resumo do que muda ao escolher
// um plano. As regras de créditos são as do banco (assinatura_creditos): na assinatura nova entram os créditos do mês
// e, se a organização ainda não ganhou, o bônus do plano (só em plano pago); ao mudar para um plano com mais créditos,
// a diferença entra na hora; com menos, vale a partir da próxima renovação.
// Pagamento online: Asaas para o Brasil (reais) e Stripe para fora (dólar), pela Edge Function "pagamento".
import { FunctionsHttpError } from '@supabase/supabase-js'
import { precosEm, precoTabela, type Ciclo, type Moeda, type Plano } from './planos'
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
    /** null = atribuída pela equipe (sem pagamento online). */
    gateway: 'asaas' | 'stripe' | null
    moeda: Moeda
    /** Valor por ciclo na moeda cobrada. */
    valor_moeda: number | null
    /** Até quando está pago (só no pagamento online). */
    pago_ate: string | null
    /** Cancelada: termina nesta data. */
    cancelar_em: string | null
  } | null
  /** Troca de plano que vale no fim do período pago. */
  troca?: {
    id: string; plano_id: string; plano: string; ciclo: Ciclo; moeda: Moeda; valor: number; url: string | null
    inicia_em: string; pago: boolean
  } | null
  /** Pagamento aberto e ainda não confirmado. */
  pedido: { id: string; plano: string; ciclo: Ciclo; moeda: Moeda; valor: number; url: string; criado_em: string } | null
}

/** Uma cobrança do histórico (tabela public.pagamentos). */
export interface Pagamento {
  id: number
  criado_em: string
  moeda: Moeda
  valor: number
  situacao: 'pendente' | 'pago' | 'atrasado' | 'estornado' | 'cancelado'
  meio: 'pix' | 'boleto' | 'cartao' | null
  vencimento: string | null
  pago_em: string | null
  fatura_url: string | null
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

/** O que o botão do plano faz. */
export type Acao = 'assinar' | 'mudar' | 'upgrade' | 'agendar' | 'reativar'

export interface Resumo {
  situacao: Situacao
  acao: Acao
  /** Upgrade: desconto dos dias pagos e não usados do plano de hoje. */
  desconto: number
  /** Cobrado agora (0 quando a troca fica agendada). */
  aPagar: number
  /** Quando a troca agendada passa a valer; null = assim que o pagamento confirmar. */
  inicia: string | null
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

export function resumoCompra(p: PlanoVenda, ciclo: Ciclo, org: OrgAssinatura, moeda: Moeda = 'BRL', agora = Date.now()): Resumo {
  const a = org.assinatura
  const usuarios = p.tipo === 'corporativo' ? Math.max(org.usuarios, p.vagas) : 1
  const precos = precosEm({ ...p, a_venda: true }, moeda)
  const preco = precoTabela({ ...p, a_venda: true }, ciclo, usuarios, moeda)
  const porMes = ciclo === 'anual' ? Math.round(preco / 12) : preco

  let situacao: Situacao = 'nova'
  if (a) {
    if (a.plano_id === p.id && a.ciclo === ciclo) situacao = 'atual'
    else situacao = p.creditos > a.creditos ? 'mais' : p.creditos < a.creditos ? 'menos' : 'igual'
  }
  // Assinatura paga online: upgrade (mais créditos, ou o mesmo plano passando a anual) começa agora, com desconto dos
  // dias não usados; o resto vale no fim do período pago. Igual a checkout_criar (banco).
  const online = !!a?.gateway
  const reativar = online && situacao === 'atual' && !!a.cancelar_em
  let acao: Acao = a ? 'mudar' : 'assinar'
  let desconto = 0
  let inicia: string | null = null
  if (online) {
    const upgrade = !(a.ciclo === 'anual' && ciclo === 'mensal')
      && (p.creditos > a.creditos || (p.id === a.plano_id && a.ciclo === 'mensal' && ciclo === 'anual'))
    acao = reativar ? 'reativar' : upgrade ? 'upgrade' : 'agendar'
    const fim = a.pago_ate ? new Date(a.pago_ate).getTime() : 0
    if (fim > agora) {
      if (acao === 'upgrade') {
        const antes = new Date(fim)
        if (a.ciclo === 'anual') antes.setUTCFullYear(antes.getUTCFullYear() - 1)
        else antes.setUTCMonth(antes.getUTCMonth() - 1)
        const cheio = Math.floor((a.valor_moeda ?? 0) * Math.min(1, (fim - agora) / (fim - antes.getTime())))
        desconto = Math.max(0, Math.min(cheio, preco - (moeda === 'BRL' ? 500 : 100)))
      } else inicia = a.pago_ate
    }
  }
  const aPagar = inicia ? 0 : preco - desconto
  const bonus = situacao === 'nova' && org.tem_bonus && preco > 0 ? p.bonus_creditos : 0
  // troca online é uma assinatura nova: entram os créditos do plano inteiro (o que sobrou do anterior é encerrado)
  const creditosAgora = inicia ? 0 : online ? p.creditos : situacao === 'nova' ? p.creditos + bonus : situacao === 'mais' ? p.creditos - (a?.creditos ?? 0) : 0

  let bloqueio: string | null = null
  const agendado = org.troca && org.troca.plano_id === p.id && org.troca.ciclo === ciclo
  if (situacao === 'atual' && !reativar) bloqueio = 'É o seu plano atual.'
  else if (org.papel !== 'gestor') bloqueio = 'Só o gestor da empresa pode mudar o plano.'
  else if (org.troca?.pago) bloqueio = 'Já há uma troca paga aguardando a data. Fale com a gente para mudar.'
  else if (agendado) bloqueio = 'Esta troca já está agendada.'
  else if (online && a.moeda !== moeda) bloqueio = `A sua assinatura é cobrada em ${a.moeda === 'BRL' ? 'reais' : 'dólar'}.`
  else if (precos.mensal == null) bloqueio = 'Este plano ainda não está à venda fora do Brasil.'
  else if (p.tipo !== org.tipo) {
    bloqueio = p.tipo === 'corporativo'
      ? 'Planos de empresa são contratados para uma equipe. Fale com a gente para criar a sua.'
      : 'Este plano é para uso individual.'
  } else if (p.tipo === 'corporativo' && org.usuarios > p.vagas && precos.extra == null) {
    bloqueio = `Este plano comporta ${p.vagas} usuários e a sua equipe tem ${org.usuarios}.`
  } else if (ciclo === 'anual' && precos.anual == null) {
    bloqueio = 'Este plano não tem opção anual.'
  }

  return { situacao, acao, bloqueio, usuarios, preco, porMes, desconto, aPagar, inicia, creditosMes: p.creditos, creditosAgora, bonus }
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

/** Moeda provável do visitante: real para quem está no Brasil, dólar para os demais. */
export function moedaProvavel(): Moeda {
  const fuso = Intl.DateTimeFormat().resolvedOptions().timeZone ?? ''
  const brasil = /^America\/(Sao_Paulo|Bahia|Fortaleza|Recife|Maceio|Belem|Manaus|Cuiaba|Campo_Grande|Porto_Velho|Boa_Vista|Rio_Branco|Araguaina|Santarem|Noronha|Eirunepe)$/
  return brasil.test(fuso) || navigator.language === 'pt-BR' ? 'BRL' : 'USD'
}

async function chamarPagamento<T>(corpo: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('pagamento', { body: corpo })
  if (error) {
    let msg = 'Não foi possível falar com o pagamento. Tente de novo.'
    if (error instanceof FunctionsHttpError) {
      try {
        msg = (await error.context.json()).erro ?? msg
      } catch {
        // resposta sem JSON
      }
    }
    throw new Error(msg)
  }
  return data as T
}

/** Abre o pagamento: devolve o endereço para onde mandar o cliente, ou { agendado } quando a troca já ficou marcada
 *  sem sair da tela. No Brasil, documento = CPF ou CNPJ. */
export async function abrirPagamento(organizacao: string, plano: string, ciclo: Ciclo, moeda: Moeda, documento?: string) {
  return chamarPagamento<{ url?: string; agendado?: string }>({
    acao: 'checkout', organizacao, plano, ciclo, pais: moeda === 'BRL' ? 'BR' : 'XX', documento,
  })
}

/** Desiste da troca agendada (enquanto não foi paga). */
export async function desfazerTroca(organizacao: string) {
  await chamarPagamento({ acao: 'desfazer', organizacao })
}

/** Cancela a assinatura paga online; devolve até quando ela continua valendo. */
export async function cancelarAssinatura(organizacao: string) {
  const r = await chamarPagamento<{ encerra_em: string }>({ acao: 'cancelar', organizacao })
  return r.encerra_em
}

export async function lerPagamentos(organizacao: string): Promise<Pagamento[]> {
  const { data, error } = await supabase.from('pagamentos')
    .select('id, criado_em, moeda, valor, situacao, meio, vencimento, pago_em, fatura_url')
    .eq('organizacao_id', organizacao).neq('situacao', 'cancelado')
    .order('criado_em', { ascending: false }).limit(24)
  if (error) throw error
  return (data ?? []) as Pagamento[]
}
