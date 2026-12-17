// Gráfico do Analytics por dia ou mês: colunas empilhadas (valores negativos descem do zero) ou, com `linha`, uma
// série só em linha. Passe o mouse ou use as setas do teclado. Valores em centavos, ou em unidades com `contagem`.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { marcas, type Coluna } from '../lib/analytics'
import { reais } from '../lib/planos'

const ALTURA = 240
const M = { topo: 10, dir: 8, base: 24, esq: 72 }

export interface Serie {
  id: string
  nome: string
  cor: string
}

const data = (d: string, op: Intl.DateTimeFormatOptions) =>
  new Date(d + 'T00:00:00Z').toLocaleDateString('pt-BR', { ...op, timeZone: 'UTC' })
const curta = (d: string, porMes: boolean) =>
  porMes ? data(d, { month: 'short' }).replace('.', '') + '/' + d.slice(2, 4) : data(d, { day: '2-digit', month: '2-digit' })
export const dataLonga = (d: string, porMes: boolean) =>
  porMes ? data(d, { month: 'long', year: 'numeric' }) : data(d, { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' })

/** Retângulo de y0 (lado do zero) até y1, com a ponta arredondada (4 px) só na extremidade da coluna. */
function barra(x: number, y0: number, y1: number, l: number, ponta: boolean) {
  const r = ponta ? Math.min(4, l / 2, Math.abs(y1 - y0)) : 0
  const s = y1 < y0 ? 1 : -1
  return `M${x},${y0}V${y1 + s * r}Q${x},${y1} ${x + r},${y1}H${x + l - r}Q${x + l},${y1} ${x + l},${y1 + s * r}V${y0}Z`
}

export function GraficoColunas({ titulo, series, cols, porMes, contagem, linha }: {
  /** O que o gráfico mostra, para leitores de tela. */
  titulo: string
  series: readonly Serie[]
  cols: Coluna[]
  porMes: boolean
  contagem?: boolean
  linha?: boolean
}) {
  const caixa = useRef<HTMLDivElement>(null)
  const [larg, setLarg] = useState(800)
  const [sel, setSel] = useState<number | null>(null)

  useEffect(() => {
    const el = caixa.current!
    const ro = new ResizeObserver(() => setLarg(Math.max(280, el.clientWidth)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const fmt = (v: number) => (contagem ? v.toLocaleString('pt-BR') : reais(v))
  const soma = (c: Coluna, sinal: 1 | -1) => series.reduce((a, s) => a + Math.max(0, sinal * (c.valores[s.id] ?? 0)), 0)
  const maxPos = Math.max(0, ...cols.map((c) => soma(c, 1)))
  const maxNeg = Math.max(0, ...cols.map((c) => soma(c, -1)))
  const passo = Math.max(contagem ? 1 : 0, marcas(Math.max(maxPos, maxNeg))[1])
  const acima = Math.max(maxNeg > 0 ? 0 : 1, Math.ceil(maxPos / passo - 1e-9))
  const abaixo = Math.ceil(maxNeg / passo - 1e-9)
  const ticks = Array.from({ length: acima + abaixo + 1 }, (_, i) => (i - abaixo) * passo)
  const casas = !contagem && passo < 100 ? 2 : 0
  const w = larg - M.esq - M.dir
  const h = ALTURA - M.topo - M.base
  const faixa = w / cols.length
  const lb = Math.min(24, Math.max(2, faixa - Math.max(2, faixa * 0.3)))
  const y = (v: number) => M.topo + h - ((v / passo + abaixo) / (acima + abaixo)) * h
  const meio = (i: number) => M.esq + faixa * (i + 0.5)
  const salto = Math.ceil(cols.length / Math.max(1, Math.floor(w / 56)))
  // o período pode encolher com uma coluna ainda selecionada
  const atual = sel == null ? undefined : cols[sel]
  const xSel = sel == null ? 0 : meio(sel)
  const traco = linha ? cols.map((c, i) => `${i ? 'L' : 'M'}${meio(i)},${y(c.total)}`).join('') : ''

  function tecla(e: KeyboardEvent) {
    if (e.key === 'Escape') return setSel(null)
    const n = cols.length - 1
    const alvos: Record<string, number> = {
      ArrowLeft: Math.max(0, (sel ?? n + 1) - 1),
      ArrowRight: Math.min(n, (sel ?? -1) + 1),
      Home: 0,
      End: n,
    }
    if (!(e.key in alvos)) return
    e.preventDefault()
    setSel(alvos[e.key])
  }

  function partes(c: Coluna, i: number, sinal: 1 | -1) {
    const visiveis = series.filter((s) => sinal * (c.valores[s.id] ?? 0) > 0)
    let total = 0
    return visiveis.map((s, j) => {
      // 2 px de respiro entre as partes, quando cabem
      const base = y(total) - (j > 0 && Math.abs(y(c.valores[s.id]!) - y(0)) > 3 ? 2 * sinal : 0)
      total += c.valores[s.id]!
      const fim = sinal > 0 ? Math.min(y(total), base - 0.5) : Math.max(y(total), base + 0.5)
      return <path key={s.id} d={barra(meio(i) - lb / 2, base, fim, lb, j === visiveis.length - 1)} style={{ fill: s.cor }} />
    })
  }

  return (
    <div className="ana-grafico" ref={caixa} onPointerLeave={() => setSel(null)}>
      <svg
        height={ALTURA}
        viewBox={`0 0 ${larg} ${ALTURA}`}
        tabIndex={0}
        role="img"
        aria-label={`${titulo} por ${porMes ? 'mês' : 'dia'}. Use as setas para percorrer; os valores também estão na tabela abaixo.`}
        onKeyDown={tecla}
        onBlur={() => setSel(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line className={t === 0 && abaixo ? 'zero' : 'grade'} x1={M.esq} x2={larg - M.dir} y1={y(t)} y2={y(t)} />
            <text x={M.esq - 8} y={y(t) + 4} textAnchor="end">
              {contagem
                ? fmt(t)
                : (t < 0 ? '− ' : '') + 'R$ ' + (Math.abs(t) / 100).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: 2 })}
            </text>
          </g>
        ))}
        {cols.map((c, i) => (
          <g key={c.dia}>
            <rect
              className={'alvo' + (sel === i ? ' sobre' : '')}
              x={M.esq + faixa * i} y={M.topo} width={faixa} height={h}
              onPointerEnter={() => setSel(i)}
              onPointerDown={() => setSel(i)}
            />
            {!linha && <g pointerEvents="none">{partes(c, i, 1)}{partes(c, i, -1)}</g>}
            {i % salto === 0 && <text x={meio(i)} y={ALTURA - 6} textAnchor="middle">{curta(c.dia, porMes)}</text>}
          </g>
        ))}
        {linha && (
          <g pointerEvents="none">
            <path d={`${traco}L${meio(cols.length - 1)},${y(0)}L${meio(0)},${y(0)}Z`} style={{ fill: series[0].cor, opacity: 0.12 }} />
            <path d={traco} style={{ fill: 'none', stroke: series[0].cor, strokeWidth: 2, strokeLinejoin: 'round', strokeLinecap: 'round' }} />
            {(atual ?? (cols.length === 1 ? cols[0] : undefined)) && (
              <circle cx={atual ? xSel : meio(0)} cy={y((atual ?? cols[0]).total)} r={4.5} style={{ fill: series[0].cor, stroke: 'var(--panel)', strokeWidth: 2 }} />
            )}
          </g>
        )}
      </svg>
      {atual && (
        <div className="ana-dica" role="status" style={xSel > larg / 2 ? { right: larg - xSel + faixa / 2 + 8 } : { left: xSel + faixa / 2 + 8 }}>
          <span>{dataLonga(atual.dia, porMes)}</span>
          <b>{fmt(atual.total)}</b>
          {series.length > 1 && series.filter((s) => atual.valores[s.id]).map((s) => (
            <div key={s.id}><i style={{ background: s.cor }} /><span>{s.nome}</span>{fmt(atual.valores[s.id]!)}</div>
          ))}
        </div>
      )}
    </div>
  )
}

/** Cartão com título, legenda (duas séries ou mais), gráfico e a mesma informação em tabela. */
export function CartaoGrafico({ titulo, ajuda, vazio, ...g }: Parameters<typeof GraficoColunas>[0] & { ajuda?: React.ReactNode; vazio?: string }) {
  const { series, cols, porMes, contagem, linha } = g
  const fmt = (v: number | undefined) => (!v ? '—' : contagem ? v.toLocaleString('pt-BR') : reais(v))
  const linhas = cols.filter((c) => linha || Object.values(c.valores).some(Boolean)).reverse()
  return (
    <section className="cartao vidro">
      <div className="cartao-topo"><h2>{titulo}</h2>{ajuda}</div>
      {vazio && linhas.every((c) => !c.total && !Object.values(c.valores).some(Boolean)) ? (
        <div className="vazio"><p>{vazio}</p></div>
      ) : (
        <>
          {series.length > 1 && (
            <div className="ana-legenda">{series.map((s) => <span key={s.id}><i style={{ background: s.cor }} />{s.nome}</span>)}</div>
          )}
          <GraficoColunas titulo={titulo} {...g} />
          <details className="ana-tabela">
            <summary>Ver em tabela</summary>
            <div>
              <table className="lista">
                <thead>
                  <tr>
                    <th>{porMes ? 'Mês' : 'Dia'}</th>
                    {series.length > 1 && series.map((s) => <th key={s.id} className="num">{s.nome}</th>)}
                    <th className="num">{series.length > 1 ? 'Total' : series[0].nome}</th>
                  </tr>
                </thead>
                <tbody>
                  {linhas.map((c) => (
                    <tr key={c.dia}>
                      <td>{dataLonga(c.dia, porMes)}</td>
                      {series.length > 1 && series.map((s) => <td key={s.id} className="num">{fmt(c.valores[s.id])}</td>)}
                      <td className="num"><b>{fmt(c.total)}</b></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </section>
  )
}
