// Aba "Legendas animadas" da coluna do meio, em três partes: o estilo (com as miniaturas animadas), os ajustes (posição, fonte,
// tamanho, espaço, linhas, maiúsculas, cores e o arquivo .srt/.vtt) e o que a IA vai fazer. O interruptor liga a legenda no
// vídeo e fica sempre à vista.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { create } from 'zustand'
import { src2ed } from '../core/trechos'
import { useTrechos } from './agora'
import { CENAS_LEGENDA } from './CenasBreve'
import { Traco } from './ControleVoz'
import { aplicarJeito, baixarArquivo, blocosLegenda, ESTILOS_LEG, PESO_ESTILO, LARG_MAX, LARG_MIN, largLegenda, LEG_PADRAO, letrasPorLinha, limitesLegenda, montarLegenda, mostrarEspacoLeg, mudarLegendas, multEstilo, pontoLegenda, textoLegendas, useLegendas, type EstiloLeg, type PalLeg } from './legendas'
import { SeletorFonte, SeletorPeso } from './MotionTexto'
import { Chave, Cores, EmBreve, Escolha, Regua, type Amostra, type FuncaoBreve } from './PecasMeio'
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

const BREVE: FuncaoBreve[] = [
  {
    id: 'chave',
    n: 'Palavras-chave',
    nome: 'Palavras-chave em destaque',
    desc: 'A IA escolhe as palavras mais importantes de cada frase e pinta com a cor de destaque, sem você marcar uma a uma.',
    tipo: 'ia',
    api: 'Claude',
    d: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4M15 20h5',
  },
  {
    id: 'emojis',
    n: 'Emojis na fala',
    nome: 'Emojis no ritmo da fala',
    desc: 'Coloca um emoji que combina com a frase (💡 ideia, 🚀 crescimento, ⚠️ atenção) só onde ele ajuda.',
    tipo: 'ia',
    api: 'Claude',
    d: 'M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0zM8.5 14.5c1 1.3 2.1 2 3.5 2s2.5-.7 3.5-2M9 9.5h.01M15 9.5h.01',
  },
  {
    id: 'revisar',
    n: 'Revisar nomes',
    nome: 'Revisar nomes e termos',
    desc: 'Corrige nomes próprios, siglas e termos técnicos que a transcrição errou, e acerta a pontuação antes de legendar.',
    tipo: 'ia',
    api: 'Claude',
    d: 'M5 4h10l4 4v12H5zM8.5 13l2.5 2.5 4.5-5',
  },
  {
    id: 'idiomas',
    n: 'Outros idiomas',
    nome: 'Legendas em outros idiomas',
    desc: 'Traduz a legenda para inglês, espanhol e outros idiomas, no mesmo tempo das falas, e baixa um arquivo para cada um.',
    tipo: 'ia',
    api: 'Claude',
    d: 'M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0zM3.5 12h17M12 3.5c2.5 2.6 3.5 5.4 3.5 8.5s-1 5.9-3.5 8.5c-2.5-2.6-3.5-5.4-3.5-8.5s1-5.9 3.5-8.5z',
  },
  {
    id: 'quebra',
    n: 'Quebra de linha',
    nome: 'Quebra de linha pelo sentido',
    desc: 'A IA quebra a legenda onde a frase faz sentido, nunca no meio de uma expressão, e encurta blocos longos demais.',
    tipo: 'ia',
    api: 'Claude',
    d: 'M4 7h16M4 12h10M4 17h7M17 12v5h-3M15.5 15.5L14 17l1.5 1.5',
  },
  {
    id: 'mp4',
    n: 'Gravada no MP4',
    nome: 'Legenda gravada no MP4',
    desc: 'A legenda sai desenhada no MP4 final, no estilo e nas cores escolhidos aqui.',
    tipo: 'local',
    d: 'M5.5 5h13A2.5 2.5 0 0 1 21 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5v-9A2.5 2.5 0 0 1 5.5 5zM7 15h4M13 15h4M7 11.5h10',
  },
]

type Parte = 'estilo' | 'ajustes' | 'ia'
/** A parte aberta continua a mesma ao trocar de aba e voltar. */
const useParte = create<{ parte: Parte }>(() => ({ parte: 'estilo' }))

export function AbaLegendas({ abas }: { abas: ReactNode }) {
  const on = useLegendas((s) => s.on)
  const parte = useParte((s) => s.parte)
  return (
    <section className="pool mopool pr-local" aria-label="Legendas animadas">
      {abas}
      <div className="mebarra">
        <Escolha
          rotulo="Legendas animadas"
          atual={parte}
          escolher={(p) => useParte.setState({ parte: p })}
          opcoes={[
            { id: 'estilo', n: 'Estilo' },
            { id: 'ajustes', n: 'Ajustes' },
            { id: 'ia', n: 'Com IA', ia: true },
          ]}
        />
        <Chave on={on} rotulo={on ? 'Legendas ligadas no vídeo' : 'Legendas desligadas'} mudar={(on) => mudarLegendas({ on })}>
          {on ? 'No vídeo' : 'Desligadas'}
        </Chave>
      </div>
      <div className="merol" key={parte}>
        {parte === 'estilo' ? <Estilos /> : parte === 'ajustes' ? <Ajustes /> : <EmBreve lista={BREVE} cenas={CENAS_LEGENDA} />}
      </div>
    </section>
  )
}

// ---------- estilo ----------

function DemoLeg({ estilo, k }: { estilo: EstiloLeg; k: number }) {
  const cfg = useLegendas()
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    aplicarJeito(el, { ...cfg, estilo }, 'legdemo')
    // depois da última palavra, um respiro com tudo dito (e recomeça)
    montarLegenda(el, DEMO, Math.min(k, N_DEMO - 1), estilo)
  }, [cfg, estilo, k])
  return <div ref={ref} aria-hidden="true" />
}

function Estilos() {
  const on = useLegendas((s) => s.on)
  const estilo = useLegendas((s) => s.estilo)
  // o relógio das miniaturas
  const [k, setK] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setK((x) => (x + 1) % (N_DEMO + 2)), 480)
    return () => clearInterval(id)
  }, [])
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
  const { items, ranges, edDur, fontes } = useTrechos()
  const vertical = ehVertical(fontes)
  const larg = largLegenda(cfg, vertical)
  const porPalavra = cfg.estilo === 'palavra'
  const temFalas = items.some((x) => x.type === 'row' && !x.cut && x.words?.length)
  const baixar = (formato: 'srt' | 'vtt') => {
    const bl = blocosLegenda(items, cfg.linhas, limitesLegenda(cfg, vertical).bloco)
    baixarArquivo('legendas.' + formato, textoLegendas(bl, (t) => src2ed(ranges, edDur, t), formato))
  }
  const padrao = Object.entries(LEG_PADRAO).every(([c, v]) => cfg[c as keyof typeof cfg] === v)
  const letras = letrasPorLinha(cfg, vertical)
  return (
    <div className={'legaj' + (vertical ? ' pe' : '')}>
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
          <button type="button" disabled={!temFalas} title="Para YouTube, Premiere e DaVinci" onClick={() => baixar('srt')}>
            .srt
          </button>
          <button type="button" disabled={!temFalas} title="Para sites" onClick={() => baixar('vtt')}>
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
