// Aba Visão geral: os números principais, o que mudou no período e o que precisa de atenção.
import { CartaoGrafico } from '../../../components/GraficoColunas'
import { serieSaldo } from '../../../lib/metricas'
import { reais } from '../../../lib/planos'
import { alertas, comSinal, num, Numero, pct, plural, SEM_ASSINATURA, type DadosAbas } from './comum'
import { ContaMrr } from './Receita'

export function VisaoGeral(d: DadosAbas) {
  const { resumo: r, ms, int, ia, uso, margens } = d
  const saldo = serieSaldo(ms, int)
  const receita = margens.reduce((a, m) => a + m.receita, 0)
  const custo = margens.reduce((a, m) => a + m.custo, 0)
  const avisos = alertas(d)
  return (
    <>
      <div className="numeros">
        <Numero n={1} nome="Receita mensal (MRR)" valor={reais(r.mrr)}
          ajuda="Quanto os clientes pagantes rendem por mês. Planos anuais entram divididos por 12, e cortesias não contam.">
          {r.mrr === r.mrrInicio ? 'Igual ao início do período' : `${comSinal(r.mrr - r.mrrInicio)} no período`}
        </Numero>
        <Numero n={2} nome="Clientes pagantes" valor={num(r.pagantes)}
          ajuda="Organizações com um plano pago no fim do período. Uma empresa com 5 usuários conta como 1 cliente.">
          {r.cortesias ? `Mais ${plural(r.cortesias, 'cortesia', 'cortesias')}` : `${num(r.pagantesInicio)} no início do período`}
        </Numero>
        <Numero n={3} nome="Vídeos com IA" valor={num(ia.videos)}
          ajuda="Vídeos que usaram transcrição, decupagem, inserts ou motion no período.">
          {plural(uso.ativos, 'usuário ativo', 'usuários ativos')}
        </Numero>
        <Numero n={4} nome="Margem sobre a IA" valor={receita > 0 ? pct((receita - custo) / receita) : '—'}
          ajuda="Do que entrou no período, quanto sobra depois de pagar a IA. Não inclui impostos, taxas de pagamento nem outros custos.">
          {reais(receita)} de receita e {reais(custo)} de IA
        </Numero>
      </div>

      <CartaoGrafico titulo="Receita mensal (MRR)" series={[{ id: 'mrr', nome: 'MRR', cor: 'var(--g1)' }]} cols={saldo.mrr} porMes={saldo.porMes} linha vazio={SEM_ASSINATURA} />

      <div className="ana-duas">
        <section className="cartao vidro">
          <div className="cartao-topo"><h2>O que mudou na receita</h2></div>
          <ContaMrr r={r} soMudancas />
        </section>
        <section className="cartao vidro">
          <div className="cartao-topo"><h2>Precisa de atenção</h2></div>
          {avisos.length ? (
            <ul className="ana-alertas">
              {avisos.map((a) => <li key={a.titulo} className={a.info ? 'info' : undefined}><b>{a.titulo}</b><small>{a.detalhe}</small></li>)}
            </ul>
          ) : (
            <div className="vazio"><p>Nada fora do normal neste período.</p></div>
          )}
        </section>
      </div>
    </>
  )
}
