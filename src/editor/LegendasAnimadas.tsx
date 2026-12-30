// Aba "Legendas Animadas" da coluna do meio, em três partes: o estilo (com as miniaturas animadas), os ajustes (posição, fonte,
// tamanho, espaço, linhas, maiúsculas, cores e o arquivo .srt/.vtt) e o que a Zivo IA faz (LegendasComIA.tsx). O interruptor da legenda fica
// embaixo da prévia, em todas as etapas (BarraPrevia.tsx); escolher um estilo também a liga.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { create } from 'zustand'
import { useTrechos } from './agora'
import { Traco } from './ControleVoz'
import { aplicarJeito, ESTILOS_LEG, PESO_ESTILO, LARG_MAX, LARG_MIN, largLegenda, LEG_PADRAO, letrasPorLinha, montarLegenda, mostrarEspacoLeg, mudarLegendas, multEstilo, pontoLegenda, useLarguraLetra, useLegendas, type CfgLeg, type EstiloLeg, type PalLeg } from './legendas'
import { baixarLegendas } from './legendasArquivo'
import { LegendasComIA } from './LegendasComIA'
import { SeletorFonte, SeletorPeso } from './MotionTexto'
import { Cores, Escolha, Regua, type Amostra } from './PecasMeio'
import { ehVertical } from './store'

// a frase das miniaturas: as palavras acendem uma a uma, em loop
const DEMO: PalLeg[][] = [['Isso', 'muda', 'tudo'].map((t, k) => ({ t, s: k, e: k + 1 }))]
const N_DEMO = 3

// os pontos de apoio da posição: 3 colunas e 3 linhas (o centro da legenda)
const PX = [25, 50, 75]
const PY = [12, 50, 86]
/** Perto de um ponto de apoio, a legenda gruda nele. */
const gruda = (v: number, ps: number[]) => ps.find((p) => Math.abs(p - v) < 3) ?? v

const amostras = (cs: string[]): Amostra[] => cs.map((c) => ({ c, dica: c }))
const CORES_TX = amostras(['#ffffff', '#ffd84d', '#15151a', '#8fc6e8', '#3fe6a6'])
const CORES_AC = amostras(['#ffd84d', '#3fe6a6', '#2f8cff', '#6d5ff0', '#ff7a45', '#e64980'])

const IC_TAM = 'M3.5 18L8 7l4.5 11M5 14.5h6M14.5 18l3-7.5 3 7.5M15.5 15.5h4'
const IC_ESP = 'M4 6v12M20 6v12M8 12h8M10.5 9.5L8 12l2.5 2.5M13.5 9.5L16 12l-2.5 2.5'
const IC_BAIXA = 'M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19h14'
const IC_VOLTA = 'M4.5 5v5h5M5 10a7.8 7.8 0 1 1-.6 4'

type Parte = 'estilo' | 'ajustes' | 'ia'
/** A parte aberta continua a mesma ao trocar de aba e voltar. */
const useParte = create<{ parte: Parte }>(() => ({ parte: 'estilo' }))

export function AbaLegendas({ abas }: { abas: ReactNode }) {
  const parte = useParte((s) => s.parte)
  return (
    <section className="pool mopool pr-local" aria-label="Legendas Animadas">
      {abas}
      <div className="mebarra">
        <Escolha
          rotulo="Legendas Animadas"
          atual={parte}
          escolher={(p) => useParte.setState({ parte: p })}
          opcoes={[
            { id: 'estilo', n: 'Estilo' },
            { id: 'ajustes', n: 'Ajustes' },
            {
              id: 'ia',
              n: (
                <>
                  <em>Com </em>Zivo IA
                </>
              ),
              ia: true,
            },
          ]}
        />
      </div>
      {parte === 'ia' ? (
        <LegendasComIA />
      ) : (
        <div className="merol" key={parte}>
          {parte === 'estilo' ? <Estilos /> : <Ajustes />}
        </div>
      )}
    </section>
  )
}

// ---------- estilo ----------

/** O instante das miniaturas: uma palavra por vez, em loop. */
export function useRelogioLeg() {
  const [k, setK] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setK((x) => (x + 1) % (N_DEMO + 2)), 480)
    return () => clearInterval(id)
  }, [])
  return k
}
/** Um estilo em ação, com a fonte e as cores da legenda do vídeo ou de outra (jeito) e a frase de sempre, outra de até três palavras (frase)
 *  ou uma palavra parada (texto). */
export function DemoLeg({ estilo, k, jeito, texto, frase }: { estilo: EstiloLeg; k: number; jeito?: CfgLeg; texto?: string; frase?: string }) {
  const dela = useLegendas()
  const cfg = jeito ?? dela
  const ref = useRef<HTMLDivElement>(null)
  // depois da última palavra, um respiro com tudo dito (e recomeça)
  const n = texto ? 0 : Math.min(k, frase ? frase.split(' ').length - 1 : N_DEMO - 1)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    aplicarJeito(el, { ...cfg, estilo }, 'legdemo')
    const linhas = texto ? [[{ t: texto, s: 0, e: 1 }]] : frase ? [frase.split(' ').map((t, i) => ({ t, s: i, e: i + 1 }))] : DEMO
    montarLegenda(el, linhas, n, estilo)
  }, [cfg, estilo, n, texto, frase])
  return <div ref={ref} aria-hidden="true" />
}

function Estilos() {
  const on = useLegendas((s) => s.on)
  const estilo = useLegendas((s) => s.estilo)
  const k = useRelogioLeg()
  return (
    <div className={'megrade legest' + (on ? '' : ' off')} role="radiogroup" aria-label="Estilo da legenda">
      {ESTILOS_LEG.map((e) => (
        <button key={e.id} type="button" role="radio" aria-checked={estilo === e.id} title={e.d} onClick={() => mudarLegendas({ estilo: e.id, on: true })}>
          <span className="legdemow">
            <DemoLeg estilo={e.id} k={k} />
          </span>
          <b>{e.n}</b>
        </button>
      ))}
    </div>
  )
}

// ---------- ajustes ----------

/** O quadro do vídeo em miniatura: a legenda vai para onde for arrastada (e gruda nos pontos de apoio). */
function Posicao({ vertical, larg, thumb }: { vertical: boolean; larg: number; thumb: string | null }) {
  const { x, y, cor, ac, tam, linhas, estilo } = useLegendas()
  const quadro = useRef<HTMLDivElement>(null)
  const [arr, setArr] = useState(false)
  const por = (nx: number, ny: number, solto = false) => {
    const p = pontoLegenda(nx, ny, solto)
    mudarLegendas({ x: p.x, y: p.y })
  }
  const seguir = (e: React.PointerEvent) => {
    const r = quadro.current!.getBoundingClientRect()
    por(gruda(((e.clientX - r.left) / r.width) * 100, PX), gruda(((e.clientY - r.top) / r.height) * 100, PY))
  }
  const uma = linhas === 1 || estilo === 'palavra'
  return (
    <div
      ref={quadro}
      className={'legpad' + (vertical ? ' pe' : '') + (arr ? ' arr' : '')}
      style={{ '--x': x + '%', '--y': y + '%', '--l': (estilo === 'palavra' ? 34 : larg) + '%', '--c1': cor, '--c2': ac, '--t': (tam / 100) * multEstilo(estilo), backgroundImage: thumb ? `url("${thumb}")` : undefined } as CSSProperties}
      title="Arraste a legenda no quadro ou na prévia (dois cliques voltam ao lugar de sempre)"
      onPointerDown={(e) => {
        if (e.button) return
        e.currentTarget.setPointerCapture(e.pointerId)
        setArr(true)
        seguir(e)
      }}
      onPointerMove={(e) => arr && seguir(e)}
      onPointerUp={() => setArr(false)}
      onLostPointerCapture={() => setArr(false)}
      onDoubleClick={() => mudarLegendas({ x: LEG_PADRAO.x, y: LEG_PADRAO.y })}
    >
      {PY.map((py) => PX.map((px) => <i key={px + '-' + py} style={{ left: px + '%', top: py + '%' }} />))}
      {x === 50 && <i className="gx" />}
      {y === 50 && <i className="gy" />}
      <button
        type="button"
        role="slider"
        aria-label="Posição da legenda (setas movem)"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(y)}
        aria-valuetext={Math.round(x) + '% da largura, ' + Math.round(y) + '% da altura'}
        onKeyDown={(e) => {
          const dx = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
          const dy = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
          if (!dx && !dy) return
          e.preventDefault()
          e.stopPropagation()
          por(x + dx, y + dy, true)
        }}
      >
        <b />
        {!uma && <b />}
      </button>
    </div>
  )
}

function Ajustes() {
  const cfg = useLegendas()
  const { items, fontes } = useTrechos()
  const vertical = ehVertical(fontes)
  const larg = largLegenda(cfg, vertical)
  const porPalavra = cfg.estilo === 'palavra'
  const temFalas = items.some((x) => x.type === 'row' && !x.cut && x.words?.length)
  const padrao = Object.entries(LEG_PADRAO).every(([c, v]) => cfg[c as keyof typeof cfg] === v)
  const letras = letrasPorLinha(cfg, vertical, useLarguraLetra(cfg).em)
  return (
    <div className={'legaj' + (vertical ? ' pe' : '')}>
      {!cfg.on && (
        <p className="legdesl">
          As legendas estão desligadas.
          <button type="button" className="vzlink" onClick={() => mudarLegendas({ on: true })}>
            Ver no vídeo
          </button>
        </p>
      )}
      <Posicao vertical={vertical} larg={larg} thumb={fontes[0]?.thumb || null} />
      <div className="legcampos">
        <div className="legfonte">
          <SeletorFonte atual={cfg.fonte} escolher={(id) => mudarLegendas({ fonte: id })} />
          <SeletorPeso fonte={cfg.fonte} atual={cfg.peso} padrao={PESO_ESTILO[cfg.estilo]} escolher={(w) => mudarLegendas({ peso: w })} />
        </div>
        <Regua d={IC_TAM} nome="Tamanho" txt={cfg.tam + '%'} v={cfg.tam} min={60} max={180} step={5} mudar={(v) => mudarLegendas({ tam: v })} />
        <Regua
          d={IC_ESP}
          nome="Espaço"
          nota={porPalavra ? 'uma palavra por vez' : 'até ' + letras + ' letras por linha'}
          txt={porPalavra ? '—' : larg + '%'}
          v={larg}
          min={LARG_MIN}
          max={LARG_MAX}
          step={1}
          disabled={porPalavra}
          title={porPalavra ? 'Palavra a palavra mostra uma palavra por vez: o espaço não muda nada' : 'Mais estreito, menos palavras por linha; mais largo, mais palavras. A legenda é refeita na hora.'}
          aria-label="Largura do espaço da legenda"
          onPointerEnter={() => !porPalavra && mostrarEspacoLeg(true)}
          onPointerLeave={() => mostrarEspacoLeg(false, 900)}
          onFocus={() => mostrarEspacoLeg(true)}
          onBlur={() => mostrarEspacoLeg(false, 900)}
          mudar={(v) => {
            mostrarEspacoLeg(true)
            mudarLegendas({ larg: v })
          }}
        />
        <div className="meduo">
          <Escolha
            rotulo="Linhas por legenda"
            atual={cfg.linhas === 1 ? '1' : '2'}
            escolher={(n) => mudarLegendas({ linhas: n === '1' ? 1 : 2 })}
            opcoes={[
              { id: '1', n: '1 linha', dica: 'Legendas mais curtas e rápidas' },
              { id: '2', n: 'Até 2 linhas' },
            ]}
          />
          <button type="button" className="meaa" aria-pressed={cfg.caixa} title="Tudo em maiúsculas" onClick={() => mudarLegendas({ caixa: !cfg.caixa })}>
            AA
          </button>
        </div>
        <Cores nome="Texto" amostras={CORES_TX} atual={cfg.cor} escolher={(a) => mudarLegendas({ cor: a.c })} livre={(c) => mudarLegendas({ cor: c })} />
        <Cores nome="Destaque" amostras={CORES_AC} atual={cfg.ac} escolher={(a) => mudarLegendas({ ac: a.c })} livre={(c) => mudarLegendas({ ac: c })} />
      </div>
      <div className="mepe">
        <div className="mearq" title={temFalas ? 'No tempo do vídeo editado, com os cortes já aplicados' : 'O roteiro ainda não tem falas'}>
          <Traco d={IC_BAIXA} />
          <span>
            Baixar<em> a legenda</em>
          </span>
          <button type="button" disabled={!temFalas} title="Para YouTube, Premiere e DaVinci" onClick={() => baixarLegendas('srt')}>
            .srt
          </button>
          <button type="button" disabled={!temFalas} title="Para sites" onClick={() => baixarLegendas('vtt')}>
            .vtt
          </button>
        </div>
        <button type="button" className="vzlink" disabled={padrao} aria-label="Voltar ao padrão" title="Voltar a legenda ao padrão" onClick={() => mudarLegendas({ ...LEG_PADRAO })}>
          <Traco d={IC_VOLTA} />
          <span>Voltar ao padrão</span>
        </button>
      </div>
    </div>
  )
}
