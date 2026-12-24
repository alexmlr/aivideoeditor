// Finalização → "Miniatura do vídeo": escolher um quadro do vídeo editado (opcional), o texto da capa, o formato e o
// estilo, e montar aqui no navegador (grátis: recorte da pessoa + texto com as fontes do app) ou gerar com a IA
// (Higgsfield, Muse Image 2.0). As prontas ficam ao lado para baixar ou gravar na pasta.
import { useEffect, useRef, useState } from 'react'
import { permitir } from '../exportar/pasta'
import { useTrechos } from './agora'
import { BarraViva } from './BarraViva'
import { CustoEstimado } from './CustoEstimado'
import { somar } from './estimativaIA'
import { fmtT } from './enquadramento'
import { IconeIA } from './IconeIA'
import { guardarMotor, motorGuardado, motorHF, usdMotor } from './higgsfield'
import { capturarQuadro, ESTILOS_MINI, gerarMiniatura, guardar, nomeMiniatura, quadroNoTempo, salvarNaPasta, useMiniaturas, type EstiloMini, type FormatoMini, type Miniatura } from './miniatura'
import { JEITO_MONTAGEM, montarMiniatura } from './montagemMiniatura'
import { SeletorFonte, SeletorPeso } from './MotionTexto'
import { SeletorMotorHF } from './SeletorMotorHF'
import { ehVertical } from './store'
import './miniatura.css'

/**
 * A montagem grátis no navegador (recorte da pessoa + texto). Desligada: o resultado ficou fraco perto da IA.
 * O código fica pronto para religar (montagemMiniatura.ts).
 */
const MONTAGEM_LOCAL = false
/** As cores de destaque da montagem. */
const CORES_AC = ['#ffd84d', '#3fe6a6', '#ff4d4d', '#4da3ff', '#a78bfa', '#ff8a3d', '#ffffff']

/** As estrelinhas da montagem local (verde): uma moldura com o texto. */
function IconeMontar() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2.5" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M6.5 10h6M6.5 13.5h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <circle cx="16.5" cy="13" r="2.4" fill="currentColor" />
    </svg>
  )
}

export function MiniaturaIA({ pasta }: { pasta: FileSystemDirectoryHandle | null }) {
  const { fontes, ranges, edDur } = useTrechos()
  const vertical = ehVertical(fontes)
  const [formato, setFormato] = useState<FormatoMini>(vertical ? '9:16' : '16:9')
  const [usarQuadro, setUsarQuadro] = useState(true)
  const [x, setX] = useState(() => Math.min(edDur * 0.2, 8))
  const [quadro, setQuadro] = useState<{ blob: Blob; url: string } | null>(null)
  const [titulo, setTitulo] = useState('')
  const [estilo, setEstilo] = useState<EstiloMini>('impacto')
  const [extra, setExtra] = useState('')
  const [motor, setMotorEstado] = useState(() => motorGuardado('miniatura'))
  const setMotor = (id: string) => {
    setMotorEstado(id)
    guardarMotor('miniatura', id)
  }
  // com o quadro ligado, só os motores que editam a partir dele
  const motorOk = motorHF(motor)
  useEffect(() => {
    if (usarQuadro && motorOk && !motorOk.edita) setMotorEstado('muse-image')
  }, [usarQuadro, motorOk])
  const custo = motorOk ? somar({ nome: 'Miniatura (Higgsfield · ' + motorOk.nome + ')', usd: usdMotor(motorOk) }) : null
  const [fonte, setFonte] = useState<string | null>(null)
  const [peso, setPeso] = useState<number | null>(null)
  const [ac, setAc] = useState(CORES_AC[0])
  const [lado, setLado] = useState<'esq' | 'dir'>('esq')
  const [gerando, setGerando] = useState<'' | 'ia' | 'local'>('')
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [grande, setGrande] = useState<Miniatura | null>(null)
  const lista = useMiniaturas((s) => s.lista)
  // Esc fecha a miniatura grande
  useEffect(() => {
    if (!grande) return
    const f = (e: KeyboardEvent) => e.key === 'Escape' && setGrande(null)
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  }, [grande])

  // o quadro escolhido (capturado aqui; só sobe se "usar o quadro" estiver ligado)
  const pedido = useRef(0)
  useEffect(() => {
    if (!usarQuadro || !edDur) return
    const n = ++pedido.current
    const id = setTimeout(async () => {
      const { k, t } = quadroNoTempo(fontes, ranges, x)
      const f = fontes[k]
      if (!f?.url) return
      try {
        const blob = await capturarQuadro(f.url, t, 1920)
        if (n !== pedido.current) return
        setQuadro((q) => {
          if (q) URL.revokeObjectURL(q.url)
          return { blob, url: URL.createObjectURL(blob) }
        })
      } catch {
        /* sem quadro: gera só pelo texto */
      }
    }, 180)
    return () => clearTimeout(id)
  }, [x, usarQuadro, fontes, ranges, edDur])

  const gerar = async (como: 'ia' | 'local') => {
    setErro('')
    setAviso('')
    setGerando(como)
    try {
      const t = titulo.trim()
      const m =
        como === 'local'
          ? guardar(
              await montarMiniatura(quadro!.blob, {
                formato,
                estilo,
                titulo: t,
                fonte,
                peso,
                ac,
                lado,
              }),
              formato,
              t,
              'local',
            )
          : await gerarMiniatura({
              titulo: t.replace(/\*/g, ''),
              estilo,
              extra: extra.trim(),
              formato,
              quadro: usarQuadro ? (quadro?.blob ?? null) : null,
              motor,
            })
      setGrande(m)
    } catch (e) {
      setErro(String((e as Error).message || e))
    } finally {
      setGerando('')
    }
  }
  const jeito = JEITO_MONTAGEM[estilo]
  const baixar = (m: Miniatura) => {
    const a = document.createElement('a')
    a.href = m.url
    a.download = nomeMiniatura(m)
    a.click()
  }
  const gravar = async (m: Miniatura) => {
    if (!pasta) return
    try {
      if (!(await permitir(pasta, true))) throw new Error('O navegador não deu permissão para gravar na pasta.')
      setAviso('✓ Gravada em ' + pasta.name + '/' + (await salvarNaPasta(pasta, m)))
    } catch (e) {
      setAviso('Não deu para gravar: ' + ((e as Error).message || e))
    }
  }

  // a descrição para a IA e o botão (no modo só IA, ficam soltos na coluna dos ajustes)
  const camposIA = (
    <>
      <SeletorMotorHF tipo="imagem" valor={motor} escolher={setMotor} comQuadro={usarQuadro} />
      <label className="minicampo">
        <span className="minirot">
          Detalhes para a IA <i>(opcional)</i>
        </span>
        <textarea className="minitx" rows={3} maxLength={600} value={extra} placeholder="Ex.: fundo azul, eu apontando para o texto, uma seta vermelha" onChange={(e) => setExtra(e.target.value)} />
      </label>
      <div className="miniacao">
        <div className="comcusto">
          <button type="button" className="btnp btnia minibt" disabled={!!gerando || (usarQuadro && !quadro)} onClick={() => gerar('ia')}>
            {gerando === 'ia' ? <span className="iagira" aria-hidden="true" /> : <IconeIA />}
            {gerando === 'ia' ? 'Gerando com IA…' : 'Gerar miniatura com IA'}
          </button>
          <CustoEstimado est={custo} />
        </div>
        {gerando === 'ia' && <BarraViva pct={60} tipo="api" estado="viva" />}
      </div>
    </>
  )

  return (
    <section className="card expcard minicard" aria-label="Miniatura do vídeo">
      <div className="minicab">
        <div className="lab">1. Miniatura do vídeo <span className="miniop">(opcional)</span></div>
        <span className="minitags">
          {MONTAGEM_LOCAL && <span className="minitag local">Grátis no navegador</span>}
          <span className="minitag">IA · Higgsfield{motorOk ? ' · ' + motorOk.nome : ''}</span>
        </span>
      </div>
      <div className="minigrid">
        <div className="miniqcol">
          <div className="minicolcab">
            <span className="minirot">Quadro de base</span>
            <label className="minisw">
              <input type="checkbox" checked={usarQuadro} onChange={(e) => setUsarQuadro(e.target.checked)} />
              <span>Usar um quadro do vídeo</span>
            </label>
          </div>
          {usarQuadro ? (
            <>
              <div className={'miniqimg' + (vertical ? ' em-pe' : '')}>{quadro ? <img src={quadro.url} alt="Quadro escolhido" /> : <span>Carregando o quadro…</span>}</div>
              <div className="miniqt">
                <input type="range" min={0} max={Math.max(0.1, edDur - 0.1)} step={0.1} value={x} aria-label="Instante do quadro" onChange={(e) => setX(+e.target.value)} />
                <b>{fmtT(x)}</b>
              </div>
              <small>
                {MONTAGEM_LOCAL
                  ? 'Na montagem, o quadro não sai do computador. Na IA, só ele é enviado, e é apagado de lá assim que a miniatura volta.'
                  : 'Arraste para escolher o momento (você, o cenário). Só este quadro vai para a IA, e é apagado de lá assim que a miniatura volta.'}
              </small>
            </>
          ) : (
            <div className={'miniqimg vazio' + (vertical ? ' em-pe' : '')}>
              <span>Sem quadro: a IA cria a capa só pelo texto e pelo estilo.</span>
            </div>
          )}
        </div>

        <div className="minicfg">
          <div className="minicampo">
            <span className="minirot">Formato</span>
            <div className="mtxseg" role="radiogroup" aria-label="Formato da miniatura">
              {(
                [
                  ['16:9', 'YouTube (16:9)'],
                  ['9:16', 'Shorts e Reels (9:16)'],
                ] as const
              ).map(([f, n]) => (
                <button key={f} type="button" role="radio" aria-checked={formato === f} className={formato === f ? 'on' : ''} onClick={() => setFormato(f)}>
                  {n}
                </button>
              ))}
            </div>
          </div>

          <label className="minicampo">
            <span className="minirot">Texto da capa</span>
            <input className="minitx" type="text" maxLength={120} value={titulo} placeholder={MONTAGEM_LOCAL ? 'Ex.: 3 erros que te fazem ser *ignorado*' : 'Ex.: 3 erros que te fazem ser ignorado'} onChange={(e) => setTitulo(e.target.value)} />
            {MONTAGEM_LOCAL && <small>Palavras entre *asteriscos* ficam na cor de destaque (na montagem).</small>}
          </label>

          <div className="minicampo">
            <span className="minirot">Estilo</span>
            <div className="miniest" role="radiogroup" aria-label="Estilo da miniatura">
              {ESTILOS_MINI.map((s) => (
                <button key={s.id} type="button" role="radio" aria-checked={estilo === s.id} className={estilo === s.id ? 'on' : ''} title={s.d} onClick={() => setEstilo(s.id)}>
                  {s.nome}
                </button>
              ))}
            </div>
          </div>

          {MONTAGEM_LOCAL ? (
            <div className="minimodos">
              <div className="minimodo local">
                <div className="minimcab">
                  <b>Montar no navegador</b>
                  <small>Grátis, na hora e sem enviar nada: recorta você do quadro e põe o texto com as fontes do app.</small>
                </div>
                <div className="minilin">
                  <span className="minirot">Fonte</span>
                  <span className="minifonte">
                    <SeletorFonte atual={fonte ?? jeito.fonte} escolher={(id) => setFonte(id)} />
                    <SeletorPeso fonte={fonte ?? jeito.fonte} atual={peso} padrao={jeito.peso} escolher={setPeso} />
                  </span>
                </div>
                <div className="minilin">
                  <span className="minirot">Destaque</span>
                  <span className="minicores" role="radiogroup" aria-label="Cor de destaque">
                    {CORES_AC.map((c) => (
                      <button key={c} type="button" role="radio" aria-checked={ac === c} aria-label={'Cor ' + c} className={ac === c ? 'on' : ''} style={{ background: c }} onClick={() => setAc(c)} />
                    ))}
                  </span>
                </div>
                {formato === '16:9' && (
                  <div className="minilin">
                    <span className="minirot">Texto à</span>
                    <div className="mtxseg" role="radiogroup" aria-label="Lado do texto">
                      {(
                        [
                          ['esq', 'Esquerda'],
                          ['dir', 'Direita'],
                        ] as const
                      ).map(([v, n]) => (
                        <button key={v} type="button" role="radio" aria-checked={lado === v} className={lado === v ? 'on' : ''} onClick={() => setLado(v)}>
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <div className="miniacao">
                  <button
                    type="button"
                    className="btnp minibt minilocal"
                    disabled={!!gerando || !usarQuadro || !quadro}
                    title={!usarQuadro ? 'Ligue "Usar um quadro do vídeo" para montar' : undefined}
                    onClick={() => gerar('local')}
                  >
                    {gerando === 'local' ? <span className="iagira" aria-hidden="true" /> : <IconeMontar />}
                    {gerando === 'local' ? 'Montando…' : 'Montar no navegador (grátis)'}
                  </button>
                  {gerando === 'local' && <BarraViva pct={60} tipo="local" estado="viva" />}
                </div>
              </div>
              <div className="minimodo ia">
                <div className="minimcab">
                  <b>Gerar com IA</b>
                  <small>Uma capa mais elaborada, criada pela IA do Higgsfield (cada uma tem custo).</small>
                </div>
                {camposIA}
              </div>
            </div>
          ) : (
            camposIA
          )}
          {erro && (
            <div className="expaviso" role="alert">
              {erro}
            </div>
          )}
        </div>

        <div className="minires" aria-live="polite">
          {!lista.length ? (
            <div className="minivazio">
              <IconeIA />
              <span>As miniaturas aparecem aqui, para baixar ou gravar na pasta do projeto.</span>
            </div>
          ) : (
            <>
              <div className="minilista">
                {lista.map((m) => (
                  <div key={m.id} className={'miniitem' + (m.formato === '9:16' ? ' em-pe' : '') + (grande?.id === m.id ? ' on' : '')}>
                    <button type="button" className="miniver" onClick={() => setGrande(m)} aria-label={'Ver a miniatura ' + m.id}>
                      <img src={m.url} alt={m.titulo ? 'Miniatura: ' + m.titulo : 'Miniatura ' + m.id} />
                      <span className={'miniorig ' + m.origem}>{m.origem === 'ia' ? 'IA' : 'Grátis'}</span>
                    </button>
                    <div className="minibts">
                      <button type="button" onClick={() => baixar(m)}>
                        Baixar
                      </button>
                      <button type="button" disabled={!pasta} title={pasta ? 'Grava em ' + pasta.name + '/miniaturas' : 'Escolha a pasta do projeto (passo 2)'} onClick={() => gravar(m)}>
                        Gravar na pasta
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              {aviso && <div className="tsub">{aviso}</div>}
            </>
          )}
        </div>
      </div>

      {grande && (
        <div className="minigrande" role="dialog" aria-label="Miniatura em tamanho grande" onClick={() => setGrande(null)}>
          <img src={grande.url} alt="Miniatura em tamanho grande" />
          <span>Clique para fechar</span>
        </div>
      )}
    </section>
  )
}
