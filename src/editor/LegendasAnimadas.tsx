// Aba "Legendas animadas" da coluna do meio: ligar a legenda no vídeo, o estilo (com as miniaturas animadas), os ajustes
// (fonte, tamanho, espaço, posição, linhas, maiúsculas e cores), as funções com IA e o arquivo .srt/.vtt.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { src2ed } from '../core/trechos'
import { useTrechos } from './agora'
import { CartaoIA, icone } from './CartaoIA'
import { aplicarJeito, baixarArquivo, blocosLegenda, ESTILOS_LEG, PESO_ESTILO, LARG_MAX, LARG_MIN, largLegenda, LEG_PADRAO, letrasPorLinha, limitesLegenda, montarLegenda, mostrarEspacoLeg, mudarLegendas, pontoLegenda, textoLegendas, useLegendas, type EstiloLeg, type PalLeg } from './legendas'
import { ehVertical } from './store'
import { SeletorFonte, SeletorPeso } from './MotionTexto'

// a frase das miniaturas: as palavras acendem uma a uma, em loop
const DEMO: PalLeg[][] = [['Isso', 'muda', 'tudo'].map((t, k) => ({ t, s: k, e: k + 1 }))]
const N_DEMO = 3

// a grade de posição: 3 colunas e 3 linhas (o centro da legenda)
const PX: [number, string][] = [
  [25, 'à esquerda'],
  [50, 'no centro'],
  [75, 'à direita'],
]
const PY: [number, string][] = [
  [12, 'Em cima'],
  [50, 'No meio'],
  [86, 'Embaixo'],
]

const CORES_TX = ['#ffffff', '#ffd84d', '#15151a', '#8fc6e8', '#3fe6a6']
const CORES_AC = ['#ffd84d', '#3fe6a6', '#2f8cff', '#6d5ff0', '#ff7a45', '#e64980']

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

export function AbaLegendas({ abas }: { abas: ReactNode }) {
  const cfg = useLegendas()
  const { items, ranges, edDur, fontes } = useTrechos()
  const vertical = ehVertical(fontes)
  const larg = largLegenda(cfg, vertical)
  const porPalavra = cfg.estilo === 'palavra'
  // o relógio das miniaturas
  const [k, setK] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setK((x) => (x + 1) % (N_DEMO + 2)), 480)
    return () => clearInterval(id)
  }, [])
  const temFalas = items.some((x) => x.type === 'row' && !x.cut && x.words?.length)
  const baixar = (formato: 'srt' | 'vtt') => {
    const bl = blocosLegenda(items, cfg.linhas, limitesLegenda(cfg, vertical).bloco)
    baixarArquivo('legendas.' + formato, textoLegendas(bl, (t) => src2ed(ranges, edDur, t), formato))
  }
  const padrao = Object.entries(LEG_PADRAO).every(([c, v]) => cfg[c as keyof typeof cfg] === v)

  return (
    <section className="pool mopool legpool" aria-label="Legendas animadas">
      {abas}
      <div className="legrol">
        <div className="legcab">
          <div>
            <b>Legendas animadas</b>
            <small>Feitas com o texto do roteiro e o tempo de cada palavra.</small>
          </div>
          <button type="button" className={'legsw' + (cfg.on ? ' on' : '')} role="switch" aria-checked={cfg.on} onClick={() => mudarLegendas({ on: !cfg.on })}>
            <span>{cfg.on ? 'No vídeo' : 'Desligadas'}</span>
            <i aria-hidden="true" />
          </button>
        </div>

        <div className={'legest' + (cfg.on ? '' : ' off')} role="radiogroup" aria-label="Estilo da legenda">
          {ESTILOS_LEG.map((e) => (
            <button
              key={e.id}
              type="button"
              role="radio"
              aria-checked={cfg.estilo === e.id}
              className={'legestc' + (cfg.estilo === e.id ? ' on' : '')}
              title={e.d}
              onClick={() => mudarLegendas({ estilo: e.id, on: true })}
            >
              <span className="legdemow">
                <DemoLeg estilo={e.id} k={k} />
              </span>
              <b>{e.n}</b>
            </button>
          ))}
        </div>

        <div className="legaj">
          <div className="legajcab">
            <b>Ajustes</b>
            {!padrao && (
              <button type="button" className="mtxzera" onClick={() => mudarLegendas({ ...LEG_PADRAO })}>
                Voltar ao padrão
              </button>
            )}
          </div>
          <div className="leglin legfonte">
            <span className="legrot">Fonte</span>
            <SeletorFonte atual={cfg.fonte} escolher={(id) => mudarLegendas({ fonte: id })} />
            <SeletorPeso fonte={cfg.fonte} atual={cfg.peso} padrao={PESO_ESTILO[cfg.estilo]} escolher={(w) => mudarLegendas({ peso: w })} />
          </div>
          <label className="leglin">
            <span className="legrot">Tamanho</span>
            <input type="range" min={60} max={180} step={5} value={cfg.tam} onChange={(e) => mudarLegendas({ tam: +e.target.value })} />
            <b className="legval">{cfg.tam}%</b>
          </label>
          <label
            className={'leglin legesp' + (porPalavra ? ' off' : '')}
            title={porPalavra ? 'Palavra a palavra mostra uma palavra por vez: o espaço não muda nada' : 'Mais estreito, menos palavras por linha; mais largo, mais palavras. A legenda é refeita na hora.'}
            onPointerEnter={() => !porPalavra && mostrarEspacoLeg(true)}
            onPointerLeave={() => mostrarEspacoLeg(false, 900)}
          >
            <span className="legrot">Espaço</span>
            <input
              type="range"
              min={LARG_MIN}
              max={LARG_MAX}
              step={1}
              value={larg}
              disabled={porPalavra}
              aria-label="Largura do espaço da legenda"
              aria-valuetext={larg + '% da largura do vídeo, até ' + letrasPorLinha(cfg, vertical) + ' letras por linha'}
              onFocus={() => mostrarEspacoLeg(true)}
              onBlur={() => mostrarEspacoLeg(false, 900)}
              onChange={(e) => {
                mostrarEspacoLeg(true)
                mudarLegendas({ larg: +e.target.value })
              }}
            />
            <b className="legval">{porPalavra ? '—' : larg + '%'}</b>
            {!porPalavra && <small className="legesp-n">até {letrasPorLinha(cfg, vertical)} letras por linha{cfg.larg == null ? ' · padrão' : ''}</small>}
          </label>
          <div className="leglin legpos">
            <span className="legrot">Posição</span>
            <div className="mtxpos" role="radiogroup" aria-label="Posição da legenda">
              {PY.map(([y, nv]) =>
                PX.map(([x, nh]) => {
                  const on = cfg.x === x && cfg.y === y
                  return (
                    <button key={x + '-' + y} type="button" role="radio" aria-checked={on} className={on ? 'on' : ''} title={nv + ', ' + nh} aria-label={nv + ', ' + nh} onClick={() => mudarLegendas({ x, y })}>
                      <i />
                    </button>
                  )
                }),
              )}
            </div>
            <div className="legxy">
              <label>
                <span>Horizontal</span>
                <input type="range" min={5} max={95} step={0.5} value={cfg.x} onChange={(e) => mudarLegendas({ x: pontoLegenda(+e.target.value, cfg.y).x })} />
              </label>
              <label>
                <span>Vertical</span>
                <input type="range" min={4} max={96} step={0.5} value={cfg.y} onChange={(e) => mudarLegendas({ y: pontoLegenda(cfg.x, +e.target.value).y })} />
              </label>
              <small>Ou arraste a legenda na prévia.</small>
            </div>
          </div>
          <div className="leglin">
            <span className="legrot">Linhas</span>
            <div className="mtxseg" role="radiogroup" aria-label="Linhas por legenda">
              {([1, 2] as const).map((n) => (
                <button key={n} type="button" role="radio" aria-checked={cfg.linhas === n} className={cfg.linhas === n ? 'on' : ''} onClick={() => mudarLegendas({ linhas: n })}>
                  {n === 1 ? '1 linha (curta)' : 'Até 2 linhas'}
                </button>
              ))}
            </div>
            <button type="button" className={'mtxaa' + (cfg.caixa ? ' on' : '')} aria-pressed={cfg.caixa} title="Tudo em maiúsculas" onClick={() => mudarLegendas({ caixa: !cfg.caixa })}>
              AA
            </button>
          </div>
          {(
            [
              ['cor', 'Texto', CORES_TX],
              ['ac', 'Destaque', CORES_AC],
            ] as const
          ).map(([c, nome, cores]) => (
            <div key={c} className="leglin">
              <span className="legrot">{nome}</span>
              <div className="mtxsw" role="radiogroup" aria-label={'Cor: ' + nome}>
                {cores.map((x) => (
                  <button
                    key={x}
                    type="button"
                    role="radio"
                    aria-checked={cfg[c] === x}
                    className={cfg[c] === x ? 'on' : ''}
                    title={x}
                    style={{ '--c': x } as CSSProperties}
                    onClick={() => mudarLegendas({ [c]: x })}
                  />
                ))}
                <label className="mtxpick" title="Outra cor">
                  <input type="color" value={cfg[c]} onChange={(e) => mudarLegendas({ [c]: e.target.value })} />
                </label>
              </div>
            </div>
          ))}
        </div>

        <div className="moiacab">
          <b>Legendas com IA</b>
          <small>Só o texto da transcrição vai para a IA; o vídeo não sai do seu computador.</small>
        </div>
        <div className="leglista">
          <CartaoIA
            tipo="ia"
            api="Claude"
            nome="Palavras-chave em destaque"
            desc="A IA escolhe as palavras mais importantes de cada frase e pinta com a cor de destaque, sem você marcar uma a uma."
            ico={icone(<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4M15 20h5" />)}
          />
          <CartaoIA
            tipo="ia"
            api="Claude"
            nome="Emojis no ritmo da fala"
            desc="Coloca um emoji que combina com a frase (💡 ideia, 🚀 crescimento, ⚠️ atenção) só onde ele ajuda."
            ico={icone(
              <>
                <circle cx="12" cy="12" r="8.5" />
                <path d="M8.5 14.5c1 1.3 2.1 2 3.5 2s2.5-.7 3.5-2" />
                <path d="M9 9.5h.01M15 9.5h.01" />
              </>,
            )}
          />
          <CartaoIA
            tipo="ia"
            api="Claude"
            nome="Revisar nomes e termos"
            desc="Corrige nomes próprios, siglas e termos técnicos que a transcrição errou, e acerta a pontuação antes de legendar."
            ico={icone(
              <>
                <path d="M5 4h10l4 4v12H5z" />
                <path d="M8.5 13l2.5 2.5 4.5-5" />
              </>,
            )}
          />
          <CartaoIA
            tipo="ia"
            api="Claude"
            nome="Legendas em outros idiomas"
            desc="Traduz a legenda para inglês, espanhol e outros idiomas, no mesmo tempo das falas, e baixa um arquivo para cada um."
            ico={icone(
              <>
                <circle cx="12" cy="12" r="8.5" />
                <path d="M3.5 12h17M12 3.5c2.5 2.6 3.5 5.4 3.5 8.5s-1 5.9-3.5 8.5c-2.5-2.6-3.5-5.4-3.5-8.5s1-5.9 3.5-8.5z" />
              </>,
            )}
          />
          <CartaoIA
            tipo="ia"
            api="Claude"
            nome="Quebra de linha pelo sentido"
            desc="A IA quebra a legenda onde a frase faz sentido, nunca no meio de uma expressão, e encurta blocos longos demais."
            ico={icone(<path d="M4 7h16M4 12h10M4 17h7M17 12v5h-3M15.5 15.5L14 17l1.5 1.5" />)}
          />
          <CartaoIA
            tipo="local"
            nome="Baixar a legenda"
            desc="Arquivo .srt (YouTube, Premiere, DaVinci) ou .vtt (sites), no tempo do vídeo editado, com os cortes já aplicados."
            dica={temFalas ? undefined : 'O roteiro ainda não tem falas'}
            acoes={[
              { rotulo: '.srt', fazer: () => baixar('srt'), ok: temFalas },
              { rotulo: '.vtt', fazer: () => baixar('vtt'), ok: temFalas },
            ]}
            ico={icone(<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19h14" />)}
          />
          <CartaoIA
            tipo="local"
            nome="Legenda gravada no MP4"
            desc="A legenda sai desenhada no MP4 final, no estilo e nas cores escolhidos aqui."
            ico={icone(
              <>
                <rect x="3" y="5" width="18" height="14" rx="2.5" />
                <path d="M7 15h4M13 15h4M7 12h10" />
              </>,
            )}
          />
        </div>
      </div>
    </section>
  )
}
