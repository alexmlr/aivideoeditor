// Os gráficos de um vídeo curto, ao lado da prévia dele: a frase do alto, a legenda e cada motion que aparece ali. Escolher um, aqui ou na própria
// prévia (graficosClipe.ts), abre os ajustes dele: o tamanho, os textos e tirar daqui. Tudo vale só neste vídeo.
import { useEffect, useState } from 'react'
import type { Clipe } from '../core/clipes'
import { MO_TPL, type Motion } from '../core/motion'
import { comTexto } from '../core/trocaTexto'
import { CamposMotion } from './CamposMotion'
import { motionsDoClipe, type CenaPronta } from './cenaFinal'
import { ajustarMotion, lugarEmTodos, porNoLugar, useClipes } from './clipes'
import { Traco } from './ControleVoz'
import { relogio } from './formato'
import { escolherGrafico, graficosAgora, idDoMotion, useGraficoClipe, type AlvoGrafico, type Graficos } from './graficosClipe'
import { quadroMo } from './motionDesenho'
import { IC_DESFAZ, OutrosTextos } from './OutrosTextos'
import { Regua } from './PecasMeio'
import { Grupo } from './PecasPublicar'
import { useEditor } from './store'
import { textosParados } from './textoNaTela'

const IC = {
  gancho: 'M5 6.5h14M5 6.5v3M19 6.5v3M12 6.5v11M9 17.5h6',
  legenda: 'M5.5 5.5h13A2.5 2.5 0 0 1 21 8v8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16V8a2.5 2.5 0 0 1 2.5-2.5zM7 14.5h5M14.5 14.5H17',
  motion: 'M4 17.5c3-1 5-4 6.5-8.5M10.5 9C12 13 15 15.5 20 16M4.5 4h5A1.5 1.5 0 0 1 11 5.5v2A1.5 1.5 0 0 1 9.5 9h-5A1.5 1.5 0 0 1 3 7.5v-2A1.5 1.5 0 0 1 4.5 4zM14 20h6',
}
const IC_TAMANHO = 'M4.5 14v5.5H10M19.5 10V4.5H14M4.5 19.5l6-6M19.5 4.5l-6 6'
const IC_LIXO = 'M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7M10.5 11v5M13.5 11v5'
const IC_VOLTA = 'M12 6v12M6 12h12'

/** O que a prévia dele faz com cada gráfico. */
export const graficosDe = (clipe: string): Graficos => ({
  mudar(a, l) {
    const id = idDoMotion(a)
    if (id) ajustarMotion(clipe, id, { xf: l })
    else porNoLugar(clipe, a as 'legenda' | 'gancho', l)
  },
  tirar(a) {
    const id = idDoMotion(a)
    if (id) ajustarMotion(clipe, id, { fora: true })
  },
  // (o texto da legenda é o que foi falado: ele se corrige no roteiro)
  escrever(a) {
    const el = document.querySelector<HTMLElement>(a === 'gancho' ? '.jpfrase' : '.jpgraf .mecampos :is(textarea,input)')
    if (a === 'legenda' || !el) return
    el.focus()
    ;(el as HTMLInputElement).select()
  },
})

/** O tamanho, com a régua. A prévia o muda na hora. */
function Tamanho({ a }: { a: AlvoGrafico }) {
  useGraficoClipe((s) => s.vez)
  const g = graficosAgora.g
  const s = g?.tamanho(a) ?? 1
  // (enquanto a régua anda, vale o que ela diz: a cena só é refeita depois)
  const [v, setV] = useState<number | null>(null)
  useEffect(() => setV(null), [s])
  const pct = v ?? Math.round(s * 100)
  if (!g) return null
  const { min, max } = g.faixa(a)
  return (
    <Regua
      d={IC_TAMANHO}
      nome="Tamanho"
      txt={pct + '%'}
      v={pct}
      min={Math.round(min * 100)}
      max={Math.floor(max * 100)}
      mudar={(n) => {
        setV(n)
        g.porTamanho(a, n / 100)
      }}
    />
  )
}

/** Os textos de um motion, só neste vídeo. */
function Textos({ clipe, m }: { clipe: string; m: Motion }) {
  const por = (campos: Motion['campos']) => ajustarMotion(clipe, m.id, { campos })
  return (
    <>
      <CamposMotion tpl={m.tpl} campos={m.campos} mudar={(k, v) => por({ ...m.campos, [k]: v })} />
      <OutrosTextos campos={textosParados(m, quadroMo(true)).campos} mudar={(campo, v) => por(comTexto(m.tpl, m.campos, campo, v))} />
    </>
  )
}

export function GraficosDoClipe({ c, lim, cena, ir }: { c: Clipe; lim: [number, number]; cena: CenaPronta | null; ir: (x: number) => void }) {
  const { gancho, legendas, lista } = useClipes()
  const sel = useGraficoClipe((s) => s.sel)
  useEditor((s) => s.motions)
  const deles = motionsDoClipe(lim)
  const itens: { a: AlvoGrafico; n: string; d: string; nota?: string; fora?: boolean }[] = [
    ...(gancho && c.gancho.trim() ? [{ a: 'gancho' as const, n: 'Frase de impacto', d: IC.gancho }] : []),
    ...(legendas && (!cena || cena.legenda) ? [{ a: 'legenda' as const, n: 'Legenda', d: IC.legenda }] : []),
    ...deles.map(({ m, inicio }) => ({ a: `mo:${m.id}` as const, n: MO_TPL[m.tpl].n, d: IC.motion, nota: relogio(Math.max(0, inicio)), fora: c.ajustes?.motions?.[m.id]?.fora })),
  ]
  if (!itens.length) return null
  const y = itens.find((o) => o.a === sel)
  const id = y && idDoMotion(y.a)
  const base = id ? deles.find((x) => x.m.id === id)?.m : undefined
  const meu = id ? c.ajustes?.motions?.[id] : y && c.ajustes?.[y.a as 'legenda' | 'gancho']
  const fixo = base && (MO_TPL[base.tpl].cena || MO_TPL[base.tpl].cheia)
  const solto = !id && y ? (y.a as 'legenda' | 'gancho') : null
  const igual = !solto || lista.every((x) => JSON.stringify(x.ajustes?.[solto]) === JSON.stringify(c.ajustes?.[solto]))
  return (
    <Grupo nome="Gráficos deste vídeo" nota={y ? undefined : 'Clique num deles na prévia e arraste'}>
      <div className="jpgraf pr-local">
        <div className="jpgitens" role="group" aria-label="Escolher um gráfico">
          {itens.map((o) => (
            <button
              key={o.a}
              type="button"
              className={o.fora ? 'fora' : undefined}
              aria-pressed={o.a === sel}
              title={o.fora ? 'Fora deste vídeo' : undefined}
              onClick={() => {
                if (o.a === sel) return escolherGrafico(null)
                const x = graficosAgora.g?.onde(o.a)
                if (x != null) ir(x)
                escolherGrafico(o.a)
              }}
            >
              <Traco d={o.d} />
              <span>{o.n}</span>
              {o.nota && <small>{o.nota}</small>}
            </button>
          ))}
        </div>
        {y &&
          (y.fora ? (
            <div className="jpgpe">
              <button type="button" className="mebt cheio" onClick={() => ajustarMotion(c.id, id!, { fora: undefined })}>
                <Traco d={IC_VOLTA} />
                Voltar para este vídeo
              </button>
            </div>
          ) : (
            <>
              {base && <Textos clipe={c.id} m={meu && 'campos' in meu && meu.campos ? { ...base, campos: meu.campos } : base} />}
              {!fixo && cena && <Tamanho key={y.a} a={y.a} />}
              <div className="jpgpe">
                <button type="button" className="mebt" disabled={!meu} title={meu ? 'Volta ao lugar, ao tamanho e aos textos de sempre' : 'Ele está como no vídeo'} onClick={() => (id ? ajustarMotion(c.id, id, null) : porNoLugar(c.id, solto!, null))}>
                  <Traco d={IC_DESFAZ} />
                  Resetar
                </button>
                {id && (
                  <button type="button" className="mebt" title="Ele continua no vídeo inteiro (Delete)" onClick={() => ajustarMotion(c.id, id, { fora: true })}>
                    <Traco d={IC_LIXO} />
                    Tirar deste vídeo
                  </button>
                )}
                {solto && !igual && (
                  <button type="button" className="vzlink" onClick={() => lugarEmTodos(solto, c.ajustes?.[solto] ?? null)}>
                    Usar em todos os vídeos
                  </button>
                )}
              </div>
            </>
          ))}
      </div>
    </Grupo>
  )
}
