// Aba Custos de IA: quanto a IA custou no período, por dia, por etapa, por organização, por usuário e por vídeo, e a
// margem por cliente e por plano. O banco guarda em dólar; a tela mostra em reais.
import { GraficoColunas, dataLonga } from '../../../components/GraficoColunas'
import { formatarBRL, PRECOS } from '../../../editor/estimativaIA'
import { colunas, diasNoIntervalo, ETAPAS_IA, variacao, type AnalyticsIA, type Intervalo } from '../../../lib/analytics'
import { reais } from '../../../lib/planos'
import { Ajuda, num, pct, plural, type DadosAbas } from './comum'

const media = (custo: number, videos: number) => (videos > 0 ? formatarBRL(custo / videos) : '—')
const dataBrasilia = (d: string) => new Date(d).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })

function duracao(seg: number) {
  const min = Math.round(seg / 60)
  return min < 60 ? `${min} min` : `${num(Math.floor(min / 60))} h ${min % 60} min`
}

function textoVariacao(d: AnalyticsIA, int: Intervalo) {
  const v = variacao(d, int)
  if (v == null) return 'Sem período anterior para comparar'
  const n = diasNoIntervalo(int)
  const anterior = n === 1 ? 'ao dia anterior' : `aos ${n} dias anteriores`
  const pct = Math.round(Math.abs(v) * 100)
  return pct === 0 ? `Igual ${anterior}` : `${v > 0 ? '▲' : '▼'} ${num(pct)}% em relação ${anterior}`
}

interface LinhaRanking {
  id: string
  nome: string
  detalhe?: string | null
  videos: number
  custo: number
}

function Ranking({ titulo, coluna, linhas }: { titulo: string; coluna: string; linhas: LinhaRanking[] }) {
  return (
    <section className="cartao vidro">
      <div className="cartao-topo"><h2>{titulo}</h2></div>
      <div className="ana-rolagem">
        <table className="lista">
          <thead><tr><th>{coluna}</th><th className="num">Vídeos</th><th className="num">Por vídeo</th><th className="num">Custo</th></tr></thead>
          <tbody>
            {linhas.map((x) => (
              <tr key={x.id}>
                <td className="corta" title={x.nome}><b>{x.nome}</b>{x.detalhe && <small>{x.detalhe}</small>}</td>
                <td className="num">{num(x.videos)}</td>
                <td className="num">{media(x.custo, x.videos)}</td>
                <td className="num">{formatarBRL(x.custo)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export function Custos({ ia: d, int, margens, margensPlano }: DadosAbas) {
  const emCentavos = d.dias.map((x) => ({ ...x, custo: x.custo * PRECOS.dolar * 100 }))
  const { porMes, cols } = colunas(emCentavos, int)
  const etapas = ETAPAS_IA
    .map((e) => {
      const x = d.etapas.find((y) => y.etapa === e.id)
      return { ...e, custo: x?.custo ?? 0, chamadas: x?.chamadas ?? 0 }
    })
    .sort((a, b) => b.custo - a.custo)
  const maior = etapas[0].custo || 1

  return (
    <>
      <div className="numeros">
        <div className="numero" style={{ background: 'var(--t1)' }}>
          <span>Custo total de IA</span>
          <b>{formatarBRL(d.total)}</b>
          <small>{textoVariacao(d, int)}</small>
        </div>
        <div className="numero" style={{ background: 'var(--t2)' }}>
          <span>Custo médio por vídeo</span>
          <b>{media(d.total_videos, d.videos)}</b>
          <small>Todas as etapas somadas</small>
        </div>
        <div className="numero" style={{ background: 'var(--t3)' }}>
          <span>Vídeos com IA</span>
          <b>{num(d.videos)}</b>
          <small>{duracao(d.segundos)} de áudio transcrito</small>
        </div>
        <div className="numero" style={{ background: 'var(--t4)' }}>
          <span>Chamadas à IA</span>
          <b>{num(d.chamadas)}</b>
          <small>{d.falhas ? `${plural(d.falhas, 'falhou', 'falharam')} com custo` : 'Nenhuma falha com custo'}</small>
        </div>
      </div>

      {d.chamadas === 0 ? (
        <section className="cartao vidro">
          <div className="vazio">
            <p>
              {d.desde
                ? 'Nenhum consumo de IA neste período.'
                : 'Ainda não há consumo registrado. Os números aparecem aqui a partir do próximo vídeo processado.'}
            </p>
          </div>
        </section>
      ) : (
        <>
          <section className="cartao vidro">
            <div className="cartao-topo">
              <h2>Custo por {porMes ? 'mês' : 'dia'}</h2>
              <div className="ana-legenda">
                {ETAPAS_IA.map((e) => <span key={e.id}><i style={{ background: e.cor }} />{e.nome}</span>)}
              </div>
            </div>
            <GraficoColunas titulo="Custo de IA" series={ETAPAS_IA} cols={cols} porMes={porMes} />
            <details className="ana-tabela">
              <summary>Ver em tabela</summary>
              <div>
                <table className="lista">
                  <thead>
                    <tr>
                      <th>{porMes ? 'Mês' : 'Dia'}</th>
                      {ETAPAS_IA.map((e) => <th key={e.id} className="num">{e.nome}</th>)}
                      <th className="num">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cols.filter((c) => c.total > 0).reverse().map((c) => (
                      <tr key={c.dia}>
                        <td>{dataLonga(c.dia, porMes)}</td>
                        {ETAPAS_IA.map((e) => <td key={e.id} className="num">{c.valores[e.id] ? reais(c.valores[e.id]!) : '—'}</td>)}
                        <td className="num"><b>{reais(c.total)}</b></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </section>

          <div className="ana-duas">
            <section className="cartao vidro">
              <div className="cartao-topo"><h2>Custo por etapa</h2></div>
              <ul className="ana-etapas">
                {etapas.map((e) => (
                  <li key={e.id}>
                    <div><b>{e.nome}</b><span>{formatarBRL(e.custo)}</span></div>
                    <span className="ana-barra" style={{ width: `${(e.custo / maior) * 100}%`, background: e.cor }} />
                    <small>{Math.round((e.custo / (d.total || 1)) * 100)}% do total · {plural(e.chamadas, 'chamada', 'chamadas')}</small>
                  </li>
                ))}
              </ul>
            </section>

            <section className="cartao vidro">
              <div className="cartao-topo"><h2>Vídeos que mais custaram</h2></div>
              <div className="ana-rolagem">
                <table className="lista">
                  <thead><tr><th>Vídeo</th><th>Último uso</th><th className="num">Custo</th></tr></thead>
                  <tbody>
                    {d.maiores_videos.map((x) => (
                      <tr key={x.id}>
                        <td className="corta" title={x.nome ?? ''}><b>{x.nome || 'Sem nome'}</b><small>{x.usuario ?? 'Conta excluída'}</small></td>
                        <td>{dataBrasilia(x.ultimo)}</td>
                        <td className="num">{formatarBRL(x.custo)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <Ranking
              titulo="Organizações que mais consomem"
              coluna="Organização"
              linhas={d.organizacoes.map((o) => ({
                id: o.id ?? 'excluida',
                nome: o.nome ?? (o.id ? 'Sem gestor' : 'Organizações excluídas'),
                detalhe: o.tipo && (o.tipo === 'corporativo' ? `Corporativa · ${plural(o.usuarios, 'usuário', 'usuários')}` : 'Individual'),
                videos: o.videos,
                custo: o.custo,
              }))}
            />
            <Ranking
              titulo="Usuários que mais consomem"
              coluna="Usuário"
              linhas={d.usuarios.map((u) => ({
                id: u.id ?? 'excluida',
                nome: u.nome || u.email || 'Contas excluídas',
                detalhe: u.nome ? u.email : null,
                videos: u.videos,
                custo: u.custo,
              }))}
            />
          </div>
        </>
      )}
      {margens.length > 0 && (
        <div className="ana-duas">
          {([['Margem por cliente', 'Cliente', margens], ['Margem por plano', 'Plano', margensPlano]] as const).map(([titulo, coluna, linhas]) => (
            <section className="cartao vidro" key={titulo}>
              <div className="cartao-topo">
                <h2>{titulo}</h2>
                <Ajuda texto="Receita do período (o valor mensal, proporcional aos dias de assinatura) menos o custo de IA. Não inclui impostos, taxas de pagamento nem outros custos." />
              </div>
              <div className="ana-rolagem alta">
                <table className="lista">
                  <thead><tr><th>{coluna}</th><th className="num">Receita</th><th className="num">Custo de IA</th><th className="num">Margem</th></tr></thead>
                  <tbody>
                    {linhas.map((m) => (
                      <tr key={m.id}>
                        <td className="corta" title={m.nome}><b>{m.nome}</b>{m.detalhe && <small>{m.detalhe}</small>}</td>
                        <td className="num">{reais(m.receita)}</td>
                        <td className="num">{reais(m.custo)}</td>
                        <td className="num"><b>{reais(m.receita - m.custo)}</b><small>{m.receita > 0 ? pct((m.receita - m.custo) / m.receita) : 'Sem receita'}</small></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
      )}
      <p className="nota">
        Valores calculados com o uso de cada chamada e os preços de tabela da Anthropic e da ElevenLabs, com US$ 1 = {formatarBRL(1)}.
        A fatura pode variar um pouco.{d.desde && ` Registro desde ${dataBrasilia(d.desde)}.`}
      </p>
    </>
  )
}
