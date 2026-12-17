// Aba Receita: o MRR, como ele cresceu ou caiu no período e cada mudança que explica o número.
import { CartaoGrafico } from '../../../components/GraficoColunas'
import { diaBrasilia } from '../../../lib/analytics'
import { MOVIMENTOS, serieMovimentos, serieSaldo, type Movimento, type Resumo } from '../../../lib/metricas'
import { descreverEvento, reais } from '../../../lib/planos'
import { Ajuda, comSinal, dataBr, Numero, pct, plural, SEM_ASSINATURA, type DadosAbas } from './comum'

const EXPLICA: Record<Movimento, [string, string]> = {
  nova: ['começou a pagar', 'começaram a pagar'],
  expansao: ['passou a pagar mais', 'passaram a pagar mais'],
  retorno: ['tinha cancelado e voltou', 'tinham cancelado e voltaram'],
  contracao: ['passou a pagar menos', 'passaram a pagar menos'],
  cancelamento: ['deixou de pagar', 'deixaram de pagar'],
}

/** A conta do MRR: início do período, cada tipo de mudança e o resultado. */
export function ContaMrr({ r, soMudancas }: { r: Resumo; soMudancas?: boolean }) {
  const linhas = MOVIMENTOS.filter((m) => !soMudancas || r.mov[m.id].n > 0)
  if (!linhas.length) return <div className="vazio"><p>Nenhuma mudança de receita neste período.</p></div>
  return (
    <ul className="ana-conta">
      {!soMudancas && <li><span>MRR no início do período</span><b>{reais(r.mrrInicio)}</b></li>}
      {linhas.map((m) => (
        <li key={m.id}>
          <i style={{ background: m.cor }} />
          <span>{m.nome}<small>{plural(r.mov[m.id].n, ...EXPLICA[m.id])}</small></span>
          <b>{comSinal(r.mov[m.id].valor)}</b>
        </li>
      ))}
      {!soMudancas && <li className="total"><span>MRR no fim do período</span><b>{reais(r.mrr)}</b></li>}
    </ul>
  )
}

export function Receita({ resumo: r, ms, int, eventos, nomeOrg }: DadosAbas) {
  const saldo = serieSaldo(ms, int)
  const mov = serieMovimentos(ms, int)
  const doPeriodo = eventos
    .filter((e) => {
      const dia = diaBrasilia(new Date(e.criado_em))
      return dia >= int.de && dia <= int.ate
    })
    .sort((a, b) => b.id - a.id)
  return (
    <>
      <div className="numeros">
        <Numero n={1} nome="Receita mensal (MRR)" valor={reais(r.mrr)}
          ajuda="Quanto os clientes pagantes rendem por mês. Planos anuais entram divididos por 12, e cortesias não contam.">
          {reais(r.mrrInicio)} no início do período
        </Numero>
        <Numero n={2} nome="Crescimento" valor={r.mrrInicio ? pct(r.mrr / r.mrrInicio - 1) : '—'}
          ajuda="Quanto o MRR subiu ou caiu entre o início e o fim do período.">
          {r.mrrInicio ? `${comSinal(r.mrr - r.mrrInicio)} por mês` : 'Não havia receita no início do período'}
        </Numero>
        <Numero n={3} nome="Projeção de 12 meses" valor={reais(r.mrr * 12)}
          ajuda="O MRR vezes 12 (ARR): quanto entraria em um ano se nada mudasse. Não é uma previsão de vendas.">
          Se tudo continuar como está
        </Numero>
        <Numero n={4} nome="Retenção de receita" valor={r.retencaoLiquida == null ? '—' : pct(r.retencaoLiquida)}
          ajuda="Da receita de quem já era cliente no início do período, quanto resta agora, com upgrades, downgrades e cancelamentos. Acima de 100%, os clientes atuais fazem a receita crescer mesmo sem vendas novas.">
          {r.retencaoBruta == null ? 'Precisa de clientes desde o início do período' : `${pct(r.retencaoBruta)} sem contar os aumentos`}
        </Numero>
      </div>

      <CartaoGrafico titulo="Receita mensal (MRR)" series={[{ id: 'mrr', nome: 'MRR', cor: 'var(--g1)' }]} cols={saldo.mrr} porMes={saldo.porMes} linha vazio={SEM_ASSINATURA} />
      <CartaoGrafico
        titulo="O que fez a receita mudar" series={MOVIMENTOS} cols={mov.cols} porMes={mov.porMes} vazio="Nenhuma mudança de receita neste período."
        ajuda={<Ajuda texto="Acima da linha, o que aumentou o MRR; abaixo, o que diminuiu." />}
      />

      <section className="cartao vidro">
        <div className="cartao-topo"><h2>A conta do período</h2></div>
        <ContaMrr r={r} />
        {doPeriodo.length > 0 && (
          <details className="ana-tabela">
            <summary>Ver cada mudança ({doPeriodo.length})</summary>
            <div>
              <table className="lista">
                <thead><tr><th>Dia</th><th>Cliente</th><th>O que aconteceu</th><th className="num">MRR</th></tr></thead>
                <tbody>
                  {doPeriodo.map((e) => (
                    <tr key={e.id}>
                      <td>{dataBr(diaBrasilia(new Date(e.criado_em)))}</td>
                      <td className="corta" title={nomeOrg(e.organizacao_id)}><b>{nomeOrg(e.organizacao_id)}</b></td>
                      <td>{descreverEvento(e)}{e.motivo && <small>Motivo: {e.motivo}</small>}</td>
                      <td className="num">{comSinal(e.mrr_depois - e.mrr_antes)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        )}
      </section>
    </>
  )
}
