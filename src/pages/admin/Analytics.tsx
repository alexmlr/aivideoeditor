// Analytics: quanto a IA custou no período, por dia, por etapa, por organização, por usuário e por vídeo.
// Só administradores (a função analytics_ia do banco também exige). O banco guarda em dólar; a tela mostra em reais.
import { useEffect, useState } from 'react'
import { dataLonga, GraficoCusto } from '../../components/GraficoCusto'
import { formatarBRL } from '../../editor/estimativaIA'
import {
  colunas, diaBrasilia, diasNoIntervalo, ETAPAS_IA, intervaloDe, intervaloValido, PERIODOS, variacao,
  type AnalyticsIA, type Intervalo, type Periodo,
} from '../../lib/analytics'
import { supabase } from '../../lib/supabase'

const num = (v: number) => v.toLocaleString('pt-BR')
const plural = (n: number, um: string, varios: string) => `${num(n)} ${n === 1 ? um : varios}`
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

function Dados({ d, int }: { d: AnalyticsIA; int: Intervalo }) {
  const { porMes, cols } = colunas(d.dias, int)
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
            <GraficoCusto cols={cols} porMes={porMes} />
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
                        {ETAPAS_IA.map((e) => <td key={e.id} className="num">{c.valores[e.id] ? formatarBRL(c.valores[e.id]) : '—'}</td>)}
                        <td className="num"><b>{formatarBRL(c.total)}</b></td>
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
      <p className="nota">
        Valores calculados com o uso de cada chamada e os preços de tabela da Anthropic e da ElevenLabs, com US$ 1 = {formatarBRL(1)}.
        A fatura pode variar um pouco.{d.desde && ` Registro desde ${dataBrasilia(d.desde)}.`}
      </p>
    </>
  )
}

export function Analytics() {
  const [hoje] = useState(() => diaBrasilia(new Date()))
  const [periodo, setPeriodo] = useState<Periodo>('d30')
  const [int, setInt] = useState<Intervalo>(() => intervaloDe('d30', hoje))
  const [res, setRes] = useState<{ d: AnalyticsIA; int: Intervalo } | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const valido = intervaloValido(int)

  useEffect(() => {
    if (!valido) return
    let vale = true
    setCarregando(true)
    setErro('')
    supabase.rpc('analytics_ia', { p_de: int.de, p_ate: int.ate }).then(({ data, error }) => {
      if (!vale) return
      setCarregando(false)
      if (error) setErro(error.message)
      else setRes({ d: data as AnalyticsIA, int })
    })
    return () => {
      vale = false
    }
  }, [int, valido])

  function escolher(p: Periodo) {
    setPeriodo(p)
    if (p !== 'livre') setInt(intervaloDe(p, hoje))
  }

  return (
    <div className="ana">
      <div className="ana-topo">
        <div>
          <h1>Analytics</h1>
          <p>Custo de IA da plataforma. Só administradores veem esta tela.</p>
        </div>
        <div className="ana-filtro">
          {periodo === 'livre' && (
            <>
              <input type="date" aria-label="De" value={int.de} max={int.ate || hoje} onChange={(e) => setInt({ ...int, de: e.target.value })} />
              até
              <input type="date" aria-label="Até" value={int.ate} min={int.de} max={hoje} onChange={(e) => setInt({ ...int, ate: e.target.value })} />
            </>
          )}
          <select aria-label="Período" value={periodo} onChange={(e) => escolher(e.target.value as Periodo)}>
            {Object.entries(PERIODOS).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
          </select>
        </div>
      </div>
      {!valido && <div className="msg err" role="alert">Escolha um período válido, de até 2 anos.</div>}
      {erro && <div className="msg err" role="alert">{erro}</div>}
      {res ? (
        <div className={'ana-dados' + (carregando ? ' recarregando' : '')} aria-busy={carregando}><Dados d={res.d} int={res.int} /></div>
      ) : (
        carregando && <p className="nota">Carregando…</p>
      )}
    </div>
  )
}
