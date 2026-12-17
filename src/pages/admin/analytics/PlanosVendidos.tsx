// Aba Planos: o que mais vende, quanto cada plano rende e para onde os clientes mudam.
import { CartaoGrafico, type Serie } from '../../../components/GraficoColunas'
import { porPlano, serieVendas, trocas } from '../../../lib/metricas'
import { reais } from '../../../lib/planos'
import { Ajuda, comSinal, num, Numero, pct, plural, type DadosAbas } from './comum'

const CORES = ['var(--g1)', 'var(--g2)', 'var(--g3)', 'var(--g4)']
const OUTROS: Serie = { id: 'outros', nome: 'Outros', cor: 'var(--faint)' }

export function PlanosVendidos({ ms, int, planos, nomePlano }: DadosAbas) {
  // a cor é do plano (ordem de criação), não da posição: não muda com o período
  const series: Serie[] = planos.slice(0, CORES.length).map((p, i) => ({ id: p.id, nome: p.nome, cor: CORES[i] }))
  const serieDe = (id: string) => (series.some((s) => s.id === id) ? id : OUTROS.id)
  const corDe = (id: string) => series.find((s) => s.id === id)?.cor ?? OUTROS.cor
  const linhas = porPlano(ms, int, planos)
  const vendas = serieVendas(ms, int, serieDe)
  const mudou = trocas(ms, int)
  const total = (f: (l: (typeof linhas)[number]) => number) => linhas.reduce((a, l) => a + f(l), 0)
  const [nVendas, mrr, pagantes, anuais] = [total((l) => l.vendas), total((l) => l.mrr), total((l) => l.pagantes), total((l) => l.anuais)]
  const campeao = [...linhas].sort((a, b) => b.vendas - a.vendas)[0]
  const maior = linhas[0]
  if (!linhas.length) {
    return <section className="cartao vidro"><div className="vazio"><p>Crie o primeiro plano na tela Planos para ver os números aqui.</p></div></section>
  }
  return (
    <>
      <div className="numeros">
        <Numero n={1} nome="Vendas no período" valor={num(nVendas)}
          ajuda="Clientes que começaram a pagar ou voltaram a pagar no período. Troca de plano e cortesia não contam como venda.">
          {plural(total((l) => l.cancelamentos), 'cancelamento', 'cancelamentos')}
        </Numero>
        <Numero n={2} nome="Plano mais vendido" valor={nVendas ? campeao.plano.nome : '—'} ajuda="O plano com mais vendas no período.">
          {nVendas ? `${num(campeao.vendas)} de ${plural(nVendas, 'venda', 'vendas')}` : 'Nenhuma venda no período'}
        </Numero>
        <Numero n={3} nome="Plano que mais rende" valor={mrr ? maior.plano.nome : '—'} ajuda="O plano com a maior receita mensal no fim do período. Nem sempre é o mais vendido.">
          {mrr ? `${pct(maior.mrr / mrr)} da receita mensal` : 'Sem receita'}
        </Numero>
        <Numero n={4} nome="No plano anual" valor={pagantes ? pct(anuais / pagantes) : '—'}
          ajuda="Parte dos clientes pagantes com cobrança anual. Quem paga por ano costuma cancelar menos e adianta o dinheiro.">
          {num(anuais)} no anual e {num(pagantes - anuais)} no mensal
        </Numero>
      </div>

      <CartaoGrafico titulo="Vendas por plano" series={planos.length > CORES.length ? [...series, OUTROS] : series} cols={vendas.cols} porMes={vendas.porMes} contagem vazio="Nenhuma venda neste período." />

      <section className="cartao vidro">
        <div className="cartao-topo">
          <h2>Comparação dos planos</h2>
          <Ajuda texto="Assinantes e receita são do fim do período. Vendas, trocas e cancelamentos são o que aconteceu durante o período." />
        </div>
        <div className="ana-rolagem">
          <table className="lista">
            <thead>
              <tr>
                <th>Plano</th><th className="num">Assinantes</th><th className="num">Mensal / anual</th><th className="num">Receita por mês</th>
                <th className="num">Vendas</th><th className="num">Trocas</th><th className="num">Cancelamentos</th>
              </tr>
            </thead>
            <tbody>
              {linhas.map((l) => (
                <tr key={l.plano.id}>
                  <td><b>{l.plano.nome}</b><small>{l.plano.tipo === 'corporativo' ? 'Corporativo' : 'Individual'}</small></td>
                  <td className="num">{num(l.pagantes)}{l.cortesias > 0 && <small>e {plural(l.cortesias, 'cortesia', 'cortesias')}</small>}</td>
                  <td className="num">{l.mensais} / {l.anuais}</td>
                  <td className="num">
                    {reais(l.mrr)}
                    <span className="ana-barra" style={{ width: `${mrr ? (l.mrr / maior.mrr) * 100 : 0}%`, background: corDe(l.plano.id), height: 6 }} />
                  </td>
                  <td className="num">{num(l.vendas)}</td>
                  <td className="num">{l.entraram || l.sairam ? <>{plural(l.entraram, 'entrou', 'entraram')}<small>{plural(l.sairam, 'saiu', 'saíram')}</small></> : '—'}</td>
                  <td className="num">{l.cancelamentos ? num(l.cancelamentos) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="cartao vidro">
        <div className="cartao-topo">
          <h2>Trocas entre planos</h2>
          <Ajuda texto="Clientes pagantes que mudaram de um plano para outro no período, e quanto isso mudou na receita mensal." />
        </div>
        {mudou.length ? (
          <div className="ana-rolagem">
            <table className="lista">
              <thead><tr><th>De</th><th>Para</th><th className="num">Clientes</th><th className="num">Receita por mês</th></tr></thead>
              <tbody>
                {mudou.map((t) => (
                  <tr key={t.de + t.para}><td>{nomePlano(t.de)}</td><td>{nomePlano(t.para)}</td><td className="num">{num(t.n)}</td><td className="num">{comSinal(t.valor)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="vazio"><p>Ninguém trocou de plano neste período.</p></div>
        )}
      </section>
    </>
  )
}
