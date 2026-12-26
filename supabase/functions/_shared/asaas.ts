// Asaas (clientes do Brasil, em reais). API v3: https://docs.asaas.com
// A chave vem da conexão feita na tela "Chaves das APIs" (_shared/gateways.ts).
import type { Credenciais } from './gateways.ts'

export type Asaas = <T = Record<string, unknown>>(caminho: string, metodo?: string, corpo?: unknown) => Promise<T>

export function clienteAsaas({ chave, ambiente }: Pick<Credenciais, 'chave' | 'ambiente'>): Asaas {
  const base = ambiente === 'producao' ? 'https://api.asaas.com/v3' : 'https://api-sandbox.asaas.com/v3'
  return async <T = Record<string, unknown>>(caminho: string, metodo = 'GET', corpo?: unknown): Promise<T> => {
    const r = await fetch(base + caminho, {
      method: metodo,
      headers: {
        access_token: chave,
        'Content-Type': 'application/json',
        // exigido pelo Asaas nas contas criadas a partir de 2024
        'User-Agent': 'aivideoeditor',
      },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    })
    const texto = await r.text()
    let j: Record<string, unknown> = {}
    try {
      j = texto ? JSON.parse(texto) : {}
    } catch {
      // resposta sem JSON
    }
    if (!r.ok) {
      const erros = (j.errors as { description?: string }[] | undefined) ?? []
      throw new Error(`Asaas ${r.status}: ${erros.map((e) => e.description).join('; ') || texto.slice(0, 200)}`)
    }
    return j as T
  }
}

/** Data de hoje + n dias em Brasília, no formato do Asaas (AAAA-MM-DD). */
export function dataBrasilia(diasAFrente = 0) {
  return new Date(Date.now() + diasAFrente * 86400000).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
}

/** Data do Asaas (AAAA-MM-DD, horário de Brasília) → ISO; meio-dia, para não mudar de dia em outro fuso. */
export function dataAsaasParaIso(d: unknown): string | null {
  if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(d)) return null
  return d.length === 10 ? `${d}T12:00:00-03:00` : new Date(d.replace(' ', 'T') + '-03:00').toISOString()
}

export function meioAsaas(tipo: unknown): 'pix' | 'boleto' | 'cartao' | null {
  if (tipo === 'PIX') return 'pix'
  if (tipo === 'BOLETO') return 'boleto'
  if (tipo === 'CREDIT_CARD' || tipo === 'DEBIT_CARD') return 'cartao'
  return null
}

/** Situação da cobrança no Asaas → situação na plataforma. */
export function situacaoAsaas(status: unknown): 'pendente' | 'pago' | 'atrasado' | 'estornado' | null {
  switch (status) {
    case 'PENDING':
    case 'AWAITING_RISK_ANALYSIS':
      return 'pendente'
    case 'CONFIRMED':
    case 'RECEIVED':
    case 'RECEIVED_IN_CASH':
      return 'pago'
    case 'OVERDUE':
      return 'atrasado'
    case 'REFUNDED':
      return 'estornado'
    default:
      return null
  }
}
