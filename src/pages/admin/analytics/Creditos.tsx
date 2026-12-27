// Aba Créditos: vendas de créditos avulsos no período (função analytics_creditos do banco).
import { useEffect, useState } from 'react'
import { CartaoGrafico } from '../../../components/GraficoColunas'
import { baldes } from '../../../lib/analytics'
import { numero } from '../../../lib/creditos'
import { reais, valorEm, type Moeda } from '../../../lib/planos'
import { supabase } from '../../../lib/supabase'
import { dataBr, num, Numero, pct, plural, type DadosAbas } from './comum'

interface Vendas {
  total: number
  anterior: number
  vendas: number
  creditos: number
  compradores: number
  recorrentes: number
  abertas: number
  estornos: number
  dias: { dia: string; valor: number; vendas: number }[]
  valores: { moeda: Moeda; valor: number; vendas: number; total: number }[]
  meios: { meio: 'pix' | 'boleto' | 'cartao' | null; vendas: number; total: number }[]
  quem: { id: string; nome: string | null; tipo: 'individual' | 'corporativo'; vendas: number; total: number; creditos: number; ultima: string }[]
  ultimas: { id: string; nome: string | null; moeda: Moeda; valor: number; creditos: number; meio: string | null; pago_em: string }[]
}

const MEIOS: Record<string, string> = { pix: 'Pix', boleto: 'Boleto', cartao: 'Cartão' }
const dia = (d: string) => dataBr(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(d)))

export function Creditos({ int }: DadosAbas) {
  const [v, setV] = useState<Vendas | null>(null)
  const [erro, setErro] = useState('')

  useEffect(() => {
    let vale = true
    setErro('')
    supabase.rpc('analytics_creditos', { p_de: int.de, p_ate: int.ate }).then(({ data, error }) => {
      if (!vale) return
      if (error) setErro(error.message)
      else setV(data as Vendas)
    })
    return () => {
      vale = false
    }
  }, [int])

  if (erro) return <div className="msg err" role="alert">{erro}</div>
  if (!v) return <p className="nota">Carregando…</p>

  const b = baldes(int)
  const serie = [{ id: 'venda', nome: 'Vendas de créditos', cor: 'var(--g1)' }]
  const cols = b.chaves.map((chave) => {
    const total = v.dias.filter((d) => b.chave(d.dia) === chave).reduce((a, d) => a + d.valor, 0)
    return { dia: chave, valores: { venda: total }, total }
  })
  const maisVendido = v.valores[0]
  const variacao = v.anterior ? (v.total - v.anterior) / v.anterior : null

  return (
    <>
      <div className="numeros">
        <Numero n={1} nome="Receita com créditos" valor={reais(v.total)} ajuda="Compras de créditos avulsos pagas no período, em reais. Vendas em dólar entram convertidas pelo câmbio do dia.">
          {variacao == null ? 'Sem vendas no período anterior' : `${variacao >= 0 ? '+' : '−'} ${pct(Math.abs(variacao))} sobre o período anterior`}
        </Numero>
        <Numero n={2} nome="Vendas" valor={num(v.vendas)} ajuda="Quantas compras foram pagas, e o valor médio de cada uma.">
          {v.vendas ? `Média de ${reais(Math.round(v.total / v.vendas))} por compra` : 'Nenhuma compra no período'}
        </Numero>
        <Numero n={3} nome="Compradores" valor={num(v.compradores)} ajuda="Clientes que compraram no período. Recorrente é quem já comprou mais de uma vez.">
          {v.compradores ? `${pct(v.recorrentes / v.compradores)} recorrentes` : 'Ninguém ainda'}
        </Numero>
        <Numero n={4} nome="Créditos vendidos" valor={numero(v.creditos)} ajuda="Créditos que entraram por compra avulsa no período.">
          {plural(v.abertas, 'compra não paga', 'compras não pagas')}{v.estornos ? ` · ${plural(v.estornos, 'estorno', 'estornos')}` : ''}
        </Numero>
      </div>

      <CartaoGrafico titulo="Receita com créditos avulsos" series={serie} cols={cols} porMes={b.porMes} vazio="Nenhuma venda de créditos neste período." />

      <div className="ana-duas">
        <section className="cartao vidro">
          <div className="cartao-topo"><h2>Valores que mais vendem</h2></div>
          {maisVendido ? (
            <table className="lista">
              <thead><tr><th>Valor</th><th className="num">Vendas</th><th className="num">Receita</th></tr></thead>
              <tbody>
                {v.valores.map((l) => (
                  <tr key={l.moeda + l.valor}>
                    <td><b>{valorEm(l.moeda, l.valor)}</b>
                      <span className="ana-barra" style={{ width: `${(l.vendas / maisVendido.vendas) * 100}%`, background: 'var(--g1)', height: 6 }} />
                    </td>
                    <td className="num">{num(l.vendas)}</td>
                    <td className="num">{reais(l.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <div className="vazio"><p>Nenhuma venda neste período.</p></div>}
        </section>

        <section className="cartao vidro">
          <div className="cartao-topo"><h2>Formas de pagamento</h2></div>
          {v.meios.length ? (
            <table className="lista">
              <thead><tr><th>Forma</th><th className="num">Vendas</th><th className="num">Receita</th></tr></thead>
              <tbody>
                {v.meios.map((m) => (
                  <tr key={m.meio ?? 'outro'}>
                    <td>{m.meio ? MEIOS[m.meio] : 'Outra'}
                      <span className="ana-barra" style={{ width: `${v.total ? (m.total / v.total) * 100 : 0}%`, background: 'var(--g2)', height: 6 }} />
                    </td>
                    <td className="num">{num(m.vendas)}</td>
                    <td className="num">{reais(m.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <div className="vazio"><p>Nenhuma venda neste período.</p></div>}
        </section>
      </div>

      <section className="cartao vidro">
        <div className="cartao-topo"><h2>Quem mais comprou</h2></div>
        {v.quem.length ? (
          <div className="ana-rolagem">
            <table className="lista">
              <thead><tr><th>Cliente</th><th className="num">Compras</th><th className="num">Créditos</th><th className="num">Receita</th><th className="num">Última</th></tr></thead>
              <tbody>
                {v.quem.map((q) => (
                  <tr key={q.id}>
                    <td><b>{q.nome || 'Sem gestor'}</b><small>{q.tipo === 'corporativo' ? 'Corporativo' : 'Individual'}</small></td>
                    <td className="num">{num(q.vendas)}</td>
                    <td className="num">{numero(q.creditos)}</td>
                    <td className="num">{reais(q.total)}</td>
                    <td className="num">{dia(q.ultima)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <div className="vazio"><p>Ninguém comprou créditos neste período.</p></div>}
      </section>

      {!!v.ultimas.length && (
        <section className="cartao vidro">
          <div className="cartao-topo"><h2>Últimas vendas</h2></div>
          <div className="ana-rolagem">
            <table className="lista">
              <thead><tr><th>Data</th><th>Cliente</th><th className="num">Créditos</th><th className="num">Valor</th><th>Forma</th></tr></thead>
              <tbody>
                {v.ultimas.map((u) => (
                  <tr key={u.id}>
                    <td>{dia(u.pago_em)}</td>
                    <td>{u.nome || 'Sem gestor'}</td>
                    <td className="num">{numero(u.creditos)}</td>
                    <td className="num">{valorEm(u.moeda, u.valor)}</td>
                    <td>{u.meio ? MEIOS[u.meio] : '—'}</td>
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
