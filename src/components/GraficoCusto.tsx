// Colunas empilhadas do custo de IA por dia (ou mês), uma cor por etapa. Passe o mouse ou use as setas do teclado.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { formatarBRL, PRECOS } from '../editor/estimativaIA'
import { ETAPAS_IA, marcas, type Coluna } from '../lib/analytics'

const ALTURA = 240
const M = { topo: 10, dir: 8, base: 24, esq: 64 }

const data = (d: string, op: Intl.DateTimeFormatOptions) =>
  new Date(d + 'T00:00:00Z').toLocaleDateString('pt-BR', { ...op, timeZone: 'UTC' })
const curta = (d: string, porMes: boolean) =>
  porMes ? data(d, { month: 'short' }).replace('.', '') + '/' + d.slice(2, 4) : data(d, { day: '2-digit', month: '2-digit' })
export const dataLonga = (d: string, porMes: boolean) =>
  porMes ? data(d, { month: 'long', year: 'numeric' }) : data(d, { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' })

/** Retângulo com o topo arredondado (4 px) só na ponta da coluna. */
function barra(x: number, y: number, l: number, h: number, ponta: boolean) {
  const r = ponta ? Math.min(4, l / 2, h) : 0
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + l - r}Q${x + l},${y} ${x + l},${y + r}V${y + h}Z`
}

export function GraficoCusto({ cols, porMes }: { cols: Coluna[]; porMes: boolean }) {
  const caixa = useRef<HTMLDivElement>(null)
  const [larg, setLarg] = useState(800)
  const [sel, setSel] = useState<number | null>(null)

  useEffect(() => {
    const el = caixa.current!
    const ro = new ResizeObserver(() => setLarg(Math.max(280, el.clientWidth)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const ticks = marcas(Math.max(0, ...cols.map((c) => c.total)) * PRECOS.dolar)
  const max = ticks[ticks.length - 1]
  const casas = ticks[1] < 1 ? 2 : 0
  const w = larg - M.esq - M.dir
  const h = ALTURA - M.topo - M.base
  const faixa = w / cols.length
  const lb = Math.min(24, Math.max(2, faixa - Math.max(2, faixa * 0.3)))
  const y = (brl: number) => M.topo + h - (brl / max) * h
  const salto = Math.ceil(cols.length / Math.max(1, Math.floor(w / 56)))
  // o período pode encolher com uma coluna ainda selecionada
  const atual = sel == null ? undefined : cols[sel]
  const xSel = sel == null ? 0 : M.esq + faixa * (sel + 0.5)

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

  return (
    <div className="ana-grafico" ref={caixa} onPointerLeave={() => setSel(null)}>
      <svg
        height={ALTURA}
        viewBox={`0 0 ${larg} ${ALTURA}`}
        tabIndex={0}
        role="img"
        aria-label={`Custo de IA por ${porMes ? 'mês' : 'dia'}, empilhado por etapa. Use as setas para percorrer; os valores também estão na tabela abaixo.`}
        onKeyDown={tecla}
        onBlur={() => setSel(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line className="grade" x1={M.esq} x2={larg - M.dir} y1={y(t)} y2={y(t)} />
            <text x={M.esq - 8} y={y(t) + 4} textAnchor="end">
              {'R$ ' + t.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: 2 })}
            </text>
          </g>
        ))}
        {cols.map((c, i) => {
          const x = M.esq + faixa * i
          const partes = ETAPAS_IA.filter((e) => c.valores[e.id] > 0)
          let soma = 0
          return (
            <g key={c.dia}>
              <rect
                className={'alvo' + (sel === i ? ' sobre' : '')}
                x={x} y={M.topo} width={faixa} height={h}
                onPointerEnter={() => setSel(i)}
                onPointerDown={() => setSel(i)}
              />
              <g pointerEvents="none">
                {partes.map((e, j) => {
                  const base = y(soma)
                  soma += c.valores[e.id] * PRECOS.dolar
                  const alt = base - y(soma)
                  // 2 px de respiro entre as partes, quando cabem
                  const vao = j > 0 && alt > 3 ? 2 : 0
                  return (
                    <path
                      key={e.id}
                      d={barra(x + (faixa - lb) / 2, y(soma), lb, Math.max(0.5, alt - vao), j === partes.length - 1)}
                      style={{ fill: e.cor }}
                    />
                  )
                })}
              </g>
              {i % salto === 0 && <text x={x + faixa / 2} y={ALTURA - 6} textAnchor="middle">{curta(c.dia, porMes)}</text>}
            </g>
          )
        })}
      </svg>
      {atual && (
        <div className="ana-dica" role="status" style={xSel > larg / 2 ? { right: larg - xSel + faixa / 2 + 8 } : { left: xSel + faixa / 2 + 8 }}>
          <span>{dataLonga(atual.dia, porMes)}</span>
          <b>{formatarBRL(atual.total)}</b>
          {ETAPAS_IA.filter((e) => atual.valores[e.id] > 0).map((e) => (
            <div key={e.id}><i style={{ background: e.cor }} /><span>{e.nome}</span>{formatarBRL(atual.valores[e.id])}</div>
          ))}
        </div>
      )}
    </div>
  )
}
