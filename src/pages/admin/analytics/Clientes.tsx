// Aba Clientes: se eles ficam (cancelamento e retenção por mês de entrada), quanto valem e se usam.
import { CartaoGrafico } from '../../../components/GraficoColunas'
import { diaBrasilia } from '../../../lib/analytics'
import { coortes, motivos, serieSaldo } from '../../../lib/metricas'
import { reais } from '../../../lib/planos'
import { Ajuda, dataBr, num, Numero, pct, plural, SEM_ASSINATURA, type DadosAbas } from './comum'

const mesCurto = (d: string) =>
  new Date(d + 'T00:00:00Z').toLocaleDateString('pt-BR', { month: 'short', year: '2-digit', timeZone: 'UTC' }).replace('. de ', '/')

export function Clientes({ resumo: r, ms, int, hoje, uso, fim, nomePlano }: DadosAbas) {
  const saldo = serieSaldo(ms, int)
  const grupos = coortes(ms, hoje)
  const colunasMes = Math.max(0, ...grupos.map((g) => g.retencao.length))
  const saidas = motivos(ms, int)
  const lista = [...uso.clientes].sort((a, b) => (fim.get(b.id)?.mrr ?? -1) - (fim.get(a.id)?.mrr ?? -1) || b.videos - a.videos)
  return (
    <>
      <div className="numeros">
        <Numero n={1} nome="Cancelamento (churn)" valor={r.churn == null ? '—' : pct(r.churn)}
          ajuda="De cada 100 clientes que pagavam no início do período, quantos deixaram de pagar até o fim. Quanto menor, melhor.">
          {r.churn == null ? 'Precisa de clientes desde o início do período' : `Dos ${plural(r.pagantesInicio, 'cliente', 'clientes')} do início do período`}
        </Numero>
        <Numero n={2} nome="Receita média por cliente" valor={r.media == null ? '—' : reais(r.media)}
          ajuda="MRR dividido pelo número de clientes pagantes (ARPA). Uma empresa conta como 1 cliente.">
          {plural(r.pagantes, 'cliente pagante', 'clientes pagantes')}
        </Numero>
        <Numero n={3} nome="Valor de um cliente (LTV)" valor={r.valorVida == null ? '—' : reais(r.valorVida)}
          ajuda="Estimativa de quanto um cliente paga até cancelar: receita média por mês dividida pelo cancelamento mensal. Ajuda a decidir quanto vale gastar para conquistar um cliente. Com poucos clientes, varia muito.">
          {r.valorVida == null ? 'Aparece quando houver cancelamentos para estimar' : 'Estimativa, do começo ao cancelamento'}
        </Numero>
        <Numero n={4} nome="Usuários ativos" valor={num(uso.ativos)}
          ajuda="Pessoas que usaram a IA (transcrição, decupagem, inserts ou motion) pelo menos uma vez no período.">
          De {plural(uso.contas, 'conta ativa', 'contas ativas')} · {num(uso.ativos_anterior)} no período anterior
        </Numero>
      </div>

      <CartaoGrafico titulo="Clientes pagantes" series={[{ id: 'pagantes', nome: 'Clientes pagantes', cor: 'var(--g1)' }]} cols={saldo.pagantes} porMes={saldo.porMes} contagem linha vazio={SEM_ASSINATURA} />

      <section className="cartao vidro">
        <div className="cartao-topo">
          <h2>Retenção por mês de entrada</h2>
          <Ajuda texto="Cada linha junta os clientes que começaram a pagar no mesmo mês e mostra quantos continuam pagando nos meses seguintes. Se a porcentagem cai sempre no mesmo mês, é ali que eles desistem. Mostra os últimos 12 meses, sem depender do filtro de período." />
        </div>
        {grupos.length ? (
          <div className="ana-rolagem ana-coortes">
            <table className="lista">
              <thead>
                <tr><th>Entrada</th><th>Clientes</th>{Array.from({ length: colunasMes }, (_, i) => <th key={i}>{i === 0 ? 'No mês' : `+${i} ${i === 1 ? 'mês' : 'meses'}`}</th>)}</tr>
              </thead>
              <tbody>
                {grupos.map((g) => (
                  <tr key={g.mes}>
                    <td><b>{mesCurto(g.mes)}</b></td>
                    <td>{num(g.clientes)}</td>
                    {g.retencao.map((v, i) => (
                      <td key={i} style={{ background: `color-mix(in srgb, var(--g1) ${Math.round(v * 38)}%, transparent)` }}>{pct(v)}</td>
                    ))}
                    {Array.from({ length: colunasMes - g.retencao.length }, (_, i) => <td key={'v' + i} />)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="vazio"><p>Aparece quando o primeiro cliente começar a pagar.</p></div>
        )}
      </section>

      <section className="cartao vidro">
        <div className="cartao-topo">
          <h2>Uso por cliente</h2>
          <Ajuda texto="Vídeos e usuários ativos são do período. O último uso considera todo o histórico da IA." />
        </div>
        <div className="ana-rolagem alta">
          <table className="lista">
            <thead>
              <tr><th>Cliente</th><th>Plano</th><th className="num">Paga por mês</th><th className="num">Vídeos</th><th className="num">Usuários ativos</th><th className="num">Último uso</th></tr>
            </thead>
            <tbody>
              {lista.map((c) => {
                const s = fim.get(c.id)
                return (
                  <tr key={c.id}>
                    <td className="corta" title={c.nome ?? ''}><b>{c.nome || 'Sem gestor'}</b><small>{c.tipo === 'corporativo' ? 'Corporativa' : 'Individual'}</small></td>
                    <td>{nomePlano(s?.plano ?? null)}</td>
                    <td className="num">{!s ? '—' : s.mrr ? reais(s.mrr) : 'Cortesia'}</td>
                    <td className="num">{num(c.videos)}</td>
                    <td className="num">{num(c.ativos)} de {num(c.membros)}</td>
                    <td className="num">{c.ultimo_uso ? dataBr(diaBrasilia(new Date(c.ultimo_uso))) : 'Nunca'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      {saidas.length > 0 && (
        <section className="cartao vidro">
          <div className="cartao-topo"><h2>Motivos de cancelamento</h2></div>
          <ul className="ana-conta">{saidas.map((m) => <li key={m.motivo}><span>{m.motivo}</span><b>{num(m.n)}</b></li>)}</ul>
        </section>
      )}
    </>
  )
}
