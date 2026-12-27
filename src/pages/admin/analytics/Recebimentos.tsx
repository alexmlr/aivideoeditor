// Aba Recebimentos: o dinheiro que de fato entrou (função analytics_recebimentos do banco).
import { useEffect, useState } from 'react'
import { CartaoGrafico } from '../../../components/GraficoColunas'
import { baldes } from '../../../lib/analytics'
import { reais, valorEm, type Moeda } from '../../../lib/planos'
import { supabase } from '../../../lib/supabase'
import { dataBr, num, Numero, pct, plural, type DadosAbas } from './comum'

type Tipo = 'assinatura' | 'avulso'
interface Item {
  nome: string | null
  tipo: Tipo
  moeda: Moeda
  valor: number
  fatura_url: string | null
}
interface Dados {
  total: number
  quantidade: number
  assinaturas: number
  avulsos: number
  anterior: number
  atrasado: number
  a_vencer: number
  estornado: number
  estornos: number
  dias: { dia: string; tipo: Tipo; valor: number }[]
  gateways: { gateway: 'asaas' | 'stripe'; quantidade: number; total: number }[]
  meios: { meio: string | null; quantidade: number; total: number }[]
  atrasados: (Item & { vencimento: string | null })[]
  ultimos: (Item & { meio: string | null; gateway: 'asaas' | 'stripe'; pago_em: string })[]
}

const TIPOS: Record<Tipo, string> = { assinatura: 'Assinatura', avulso: 'Créditos avulsos' }
const MEIOS: Record<string, string> = { pix: 'Pix', boleto: 'Boleto', cartao: 'Cartão' }
const GATEWAYS = { asaas: 'Asaas', stripe: 'Stripe' } as const
const SERIES = [
  { id: 'assinatura', nome: 'Assinaturas', cor: 'var(--g1)' },
  { id: 'avulso', nome: 'Créditos avulsos', cor: 'var(--g2)' },
]
const dia = (d: string) => dataBr(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(d)))

function Partes({ titulo, cabecalho, linhas, total }: {
  titulo: string
  cabecalho: string
  linhas: { nome: string; quantidade: number; total: number }[]
  total: number
}) {
  return (
    <section className="cartao vidro">
      <div className="cartao-topo"><h2>{titulo}</h2></div>
      {linhas.length ? (
        <table className="lista">
          <thead><tr><th>{cabecalho}</th><th className="num">Recebimentos</th><th className="num">Valor</th></tr></thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={l.nome}>
                <td>{l.nome}<span className="ana-barra" style={{ width: `${total ? (l.total / total) * 100 : 0}%`, background: 'var(--g1)', height: 6 }} /></td>
                <td className="num">{num(l.quantidade)}</td>
                <td className="num">{reais(l.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <div className="vazio"><p>Nada recebido neste período.</p></div>}
    </section>
  )
}

const Fatura = ({ url, texto }: { url: string | null; texto: string }) =>
  url ? <a href={url} target="_blank" rel="noreferrer">{texto}</a> : <>—</>

export function Recebimentos({ int }: DadosAbas) {
  const [d, setD] = useState<Dados | null>(null)
  const [erro, setErro] = useState('')

  useEffect(() => {
    let vale = true
    setErro('')
    supabase.rpc('analytics_recebimentos', { p_de: int.de, p_ate: int.ate }).then(({ data, error }) => {
      if (!vale) return
      if (error) setErro(error.message)
      else setD(data as Dados)
    })
    return () => {
      vale = false
    }
  }, [int])

  if (erro) return <div className="msg err" role="alert">{erro}</div>
  if (!d) return <p className="nota">Carregando…</p>

  const b = baldes(int)
  const cols = b.chaves.map((chave) => {
    const valores: Record<string, number> = {}
    for (const l of d.dias) if (b.chave(l.dia) === chave) valores[l.tipo] = (valores[l.tipo] ?? 0) + l.valor
    return { dia: chave, valores, total: (valores.assinatura ?? 0) + (valores.avulso ?? 0) }
  })
  const variacao = d.anterior ? (d.total - d.anterior) / d.anterior : null

  return (
    <>
      <div className="numeros">
        <Numero n={1} nome="Recebido" valor={reais(d.total)}
          ajuda="Pagamentos confirmados no período, sem descontar as taxas do gateway. Vendas em dólar entram convertidas pelo câmbio do pedido.">
          {variacao == null ? plural(d.quantidade, 'recebimento', 'recebimentos') : `${variacao >= 0 ? '+' : '−'} ${pct(Math.abs(variacao))} sobre o período anterior`}
        </Numero>
        <Numero n={2} nome="De assinaturas" valor={reais(d.assinaturas)} ajuda="Parte do recebido que veio das faturas de assinatura. O resto veio de créditos avulsos.">
          {reais(d.avulsos)} de créditos avulsos
        </Numero>
        <Numero n={3} nome="Em atraso" valor={reais(d.atrasado)} ajuda="Faturas vencidas e não pagas, hoje, de qualquer período.">
          {reais(d.a_vencer)} a vencer em 30 dias
        </Numero>
        <Numero n={4} nome="Estornado" valor={reais(d.estornado)} ajuda="Pagamentos do período que foram devolvidos. Não contam no recebido.">
          {plural(d.estornos, 'estorno', 'estornos')}
        </Numero>
      </div>

      <CartaoGrafico titulo="Recebimentos" series={SERIES} cols={cols} porMes={b.porMes} vazio="Nada recebido neste período." />

      <div className="ana-duas">
        <Partes titulo="Por gateway" cabecalho="Gateway" total={d.total} linhas={d.gateways.map((g) => ({ ...g, nome: GATEWAYS[g.gateway] }))} />
        <Partes titulo="Por forma de pagamento" cabecalho="Forma" total={d.total} linhas={d.meios.map((m) => ({ ...m, nome: m.meio ? MEIOS[m.meio] ?? m.meio : 'Outra' }))} />
      </div>

      <section className="cartao vidro">
        <div className="cartao-topo"><h2>Em atraso</h2></div>
        {d.atrasados.length ? (
          <div className="ana-rolagem">
            <table className="lista">
              <thead><tr><th>Cliente</th><th>Tipo</th><th className="num">Valor</th><th className="num">Venceu em</th><th>Fatura</th></tr></thead>
              <tbody>
                {d.atrasados.map((a, i) => (
                  <tr key={i}>
                    <td><b>{a.nome || 'Sem gestor'}</b></td>
                    <td>{TIPOS[a.tipo]}</td>
                    <td className="num">{valorEm(a.moeda, a.valor)}</td>
                    <td className="num">{a.vencimento ? dataBr(a.vencimento) : '—'}</td>
                    <td><Fatura url={a.fatura_url} texto="Ver fatura" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <div className="vazio"><p>Nenhuma fatura em atraso.</p></div>}
      </section>

      {!!d.ultimos.length && (
        <section className="cartao vidro">
          <div className="cartao-topo"><h2>Últimos recebimentos</h2></div>
          <div className="ana-rolagem">
            <table className="lista">
              <thead><tr><th>Data</th><th>Cliente</th><th>Tipo</th><th className="num">Valor</th><th>Forma</th><th>Gateway</th><th>Recibo</th></tr></thead>
              <tbody>
                {d.ultimos.map((u, i) => (
                  <tr key={i}>
                    <td>{dia(u.pago_em)}</td>
                    <td>{u.nome || 'Sem gestor'}</td>
                    <td>{TIPOS[u.tipo]}</td>
                    <td className="num">{valorEm(u.moeda, u.valor)}</td>
                    <td>{u.meio ? MEIOS[u.meio] ?? u.meio : '—'}</td>
                    <td>{GATEWAYS[u.gateway]}</td>
                    <td><Fatura url={u.fatura_url} texto="Ver" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  )
}
