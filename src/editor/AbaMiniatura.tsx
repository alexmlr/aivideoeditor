// "Prepare a publicação" → Miniatura: a pessoa escreve o texto da capa, escolhe o estilo e arrasta a tira até o melhor momento do vídeo; a Zivo IA
// cria a capa a partir daquele quadro. No palco fica uma coisa por vez, grande: o quadro, a que está sendo criada ou uma pronta.
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { quadroNoTempo } from '../core/trechos'
import { trechosDaGravacao, useTrechos } from './agora'
import { AmostraCapa } from './AmostraCapa'
import { BotaoIA } from './BotaoIA'
import { Traco } from './ControleVoz'
import { CustoEstimado } from './CustoEstimado'
import { somar } from './estimativaIA'
import { relogio } from './formato'
import { noPainel } from './gerarIA'
import { IconeLixeira } from './IconeLixeira'
import { Ilustra } from './Ilustra'
import { baixarMiniatura, capturarQuadro, criarMiniatura, ESTILOS_MINI, gerarMiniatura, tirarMiniatura, useMiniaturas, usePedidoMini, type FormatoMini, type Miniatura, type PedidoMini } from './miniatura'
import { esperaDoMotor, guardarMotor, MOTOR_PADRAO, motorGuardado, motorIA, usdMotor } from './motoresIA'
import { Chave, Escolha } from './PecasMeio'
import { Escolhas, Grupo } from './PecasPublicar'
import { usePublicar } from './publicar'
import { SeletorMotorIA } from './SeletorMotorIA'
import { ehVertical } from './store'
import { useTiraDoVideo } from './tiraDoVideo'

const IC_DEITADO = 'M5 7h14a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z'
const IC_EM_PE = 'M9 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z'
const IC_BAIXAR = 'M12 4.5v10.6M7.8 11.2l4.2 4.2 4.2-4.2M5.5 19.5h13'

const mudar = (p: Partial<PedidoMini>) => usePedidoMini.setState(p)
const telaCheia = (el: Element) => void (document.fullscreenElement ? document.exitFullscreen() : el.requestFullscreen()).catch(() => {})

/** O quadro do vídeo neste instante. Enquanto a pessoa arrasta, ele só anda quando acaba de mostrar o anterior: não engasga. */
function QuadroNoTempo({ x, reserva }: { x: number; reserva?: string }) {
  const { fontes, ranges } = trechosDaGravacao()
  const { k, t } = quadroNoTempo(fontes, ranges, x)
  const url = fontes[k]?.url
  const v = useRef<HTMLVideoElement>(null)
  const quer = useRef(t)
  const pedido = useRef(-1)
  const [tem, setTem] = useState('')
  const ir = () => {
    if (!v.current || pedido.current === quer.current) return
    pedido.current = quer.current
    v.current.currentTime = quer.current
  }
  useEffect(() => {
    quer.current = t
    if (v.current && v.current.readyState >= 1 && !v.current.seeking) ir()
  }, [t])
  return (
    <>
      {reserva && tem !== url && <img src={reserva} alt="" className="jpreserva" />}
      <video
        key={url}
        ref={v}
        src={url}
        muted
        playsInline
        preload="auto"
        className={tem === url ? undefined : 'ainda'}
        onLoadedMetadata={() => {
          pedido.current = -1
          ir()
        }}
        onSeeked={() => {
          setTem(url ?? '')
          ir()
        }}
      />
    </>
  )
}

/** A tira com o vídeo inteiro: o ponteiro escolhe o momento. */
function Tira({ x, dur, qs, parada }: { x: number; dur: number; qs: (string | undefined)[]; parada: boolean }) {
  return (
    <label className={'jptira' + (parada ? ' parada' : '')} style={{ '--p': dur ? x / dur : 0 } as CSSProperties}>
      <span aria-hidden="true">
        {qs.map((q, i) => (
          <i key={i} style={q ? { backgroundImage: `url("${q}")` } : undefined} />
        ))}
      </span>
      <input type="range" aria-label="Momento do vídeo" aria-valuetext={relogio(x)} min={0} max={dur} step={0.05} value={x} disabled={parada} onChange={(e) => mudar({ x: +e.target.value, vista: 'quadro' })} />
      <output>{relogio(x)}</output>
    </label>
  )
}

export function AbaMiniatura() {
  const { fontes } = useTrechos()
  // (só a gravação: na abertura e no encerramento não há quadro do apresentador)
  const { ranges, edDur } = trechosDaGravacao()
  const deitado = !ehVertical(fontes)
  const p = usePedidoMini()
  const { lista, indo, erro } = useMiniaturas()
  const ideias = usePublicar((s) => s.r?.capas)
  const { xs, qs } = useTiraDoVideo()
  const formato: FormatoMini = p.formato ?? (deitado ? '16:9' : '9:16')
  const fim = Math.max(0, edDur - 0.1)
  const x = Math.min(p.x ?? Math.min(edDur * 0.2, 8), fim)
  const perto = xs.length ? qs[xs.reduce((m, y, i) => (Math.abs(y - x) < Math.abs(xs[m] - x) ? i : m), 0)] : undefined

  const [motor, setMotorEstado] = useState(() => motorGuardado('miniatura'))
  const setMotor = (id: string) => {
    setMotorEstado(id)
    guardarMotor('miniatura', id)
  }
  // com o quadro ligado, só os motores que editam a partir dele
  const m = motorIA(motor)
  useEffect(() => {
    if (p.usarQuadro && m && !m.edita) setMotorEstado(MOTOR_PADRAO.miniatura)
  }, [p.usarQuadro, m])
  const custo = m ? somar({ nome: 'Miniatura (' + m.nome + ')', usd: usdMotor(m) }) : null

  const atual = p.vista === 'quadro' ? null : typeof p.vista === 'number' ? (lista.find((y) => y.id === p.vista) ?? null) : indo ? null : (lista[0] ?? null)
  const criando = !atual && !!indo && p.vista !== 'quadro'
  const noQuadro = !atual && !criando
  const [falhou, setFalhou] = useState('')

  const criar = async () => {
    mudar({ vista: null })
    const nova = await criarMiniatura('ia', esperaDoMotor(motor), async () => {
      const { k, t } = quadroNoTempo(fontes, ranges, x)
      const f = fontes[k]
      const quadro = p.usarQuadro && f?.url ? await capturarQuadro(f.url, f.leve ?? f.file, t, 1920) : null
      return noPainel(motor, 'miniatura', (com) => gerarMiniatura({ titulo: p.titulo.trim(), estilo: p.estilo, extra: p.extra.trim(), formato, quadro, motor: com }))
    })
    if (nova) mudar({ vista: nova.id })
  }
  const baixar = (y: Miniatura) => {
    setFalhou('')
    baixarMiniatura(y).catch((e) => setFalhou((e as Error).message || 'Não deu para gravar.'))
  }

  return (
    <>
      <Escolhas
        pe={
          <>
            <BotaoIA pct={indo ? indo.pct : null} off={!!indo} aoClicar={() => void criar()}>
              {indo ? 'Criando… ' + Math.round(indo.pct * 100) + '%' : lista.length ? 'Criar outra com Zivo IA' : 'Criar miniatura com Zivo IA'}
            </BotaoIA>
            {erro && !indo && (
              <p className="vzerro" role="alert">
                {erro}
              </p>
            )}
            <CustoEstimado est={custo} rotulo="Custo estimado" />
          </>
        }
      >
        <label className="mecampo">
          <span>Texto da capa</span>
          <input type="text" maxLength={120} value={p.titulo} placeholder="Ex.: 3 erros que te fazem ser ignorado" onChange={(e) => mudar({ titulo: e.target.value })} />
        </label>
        {!!ideias?.length && (
          <div className="jpideias" role="group" aria-label="Ideias da Zivo IA">
            {ideias.map((t) => (
              <button key={t} type="button" aria-pressed={p.titulo === t} title="Usar este texto" onClick={() => mudar({ titulo: t })}>
                {t}
              </button>
            ))}
          </div>
        )}
        <Grupo nome="Estilo" nota={ESTILOS_MINI.find((s) => s.id === p.estilo)?.nome}>
          <div className="jpestilos" role="radiogroup" aria-label="Estilo da miniatura">
            {ESTILOS_MINI.map((s) => (
              <button key={s.id} type="button" role="radio" aria-checked={p.estilo === s.id} title={s.d} onClick={() => mudar({ estilo: s.id })}>
                <AmostraCapa id={s.id} />
                <b>{s.nome}</b>
              </button>
            ))}
          </div>
        </Grupo>
        <Grupo nome="Formato">
          <Escolha
            rotulo="Formato da miniatura"
            atual={formato}
            escolher={(f) => mudar({ formato: f })}
            opcoes={[
              { id: '16:9', n: 'YouTube', d: IC_DEITADO, dica: 'Deitada (16:9)' },
              { id: '9:16', n: 'Shorts e Reels', d: IC_EM_PE, dica: 'Em pé (9:16)' },
            ]}
          />
        </Grupo>
        <label className="mecampo jplivre">
          <span>Mais algum detalhe?</span>
          <textarea rows={2} maxLength={600} value={p.extra} placeholder="Ex.: fundo azul, uma seta vermelha apontando para mim" onChange={(e) => mudar({ extra: e.target.value })} />
        </label>
        <SeletorMotorIA tipo="imagem" valor={motor} escolher={setMotor} comQuadro={p.usarQuadro} />
      </Escolhas>

      <section className="jppalco" aria-label="A miniatura" aria-live="polite">
        <div className="jparea">
          {atual ? (
            <button type="button" key={atual.id} className={'jpmold pronta' + (atual.formato === '9:16' ? ' em-pe' : '')} title="Ver em tela cheia (Esc para sair)" onClick={(e) => telaCheia(e.currentTarget)}>
              <img src={atual.url} alt={atual.titulo ? 'Miniatura: ' + atual.titulo : 'Miniatura ' + atual.id} />
            </button>
          ) : criando ? (
            <div className={'jpmold indo anelvivo pr-api' + (formato === '9:16' ? ' em-pe' : '')}>
              {p.usarQuadro && perto && <img src={perto} alt="" />}
              <b>{Math.round(indo!.pct * 100)}%</b>
              <span>Criando a sua miniatura…</span>
            </div>
          ) : p.usarQuadro ? (
            <div className={'jpmold' + (deitado ? '' : ' em-pe')}>
              <QuadroNoTempo x={x} reserva={perto} />
            </div>
          ) : (
            <div className={'jpmold vazia' + (formato === '9:16' ? ' em-pe' : '')}>
              <Ilustra k="capa" />
              <span>Sem um quadro do vídeo, a Zivo IA cria a cena toda a partir do texto e do estilo.</span>
            </div>
          )}
        </div>

        <div className="jpbase">
          {atual ? (
            <>
              <p>
                <b>{atual.titulo || 'Miniatura ' + atual.id}</b>
                <small>{falhou || (atual.formato === '9:16' ? 'Em pé, para Shorts e Reels' : 'Deitada, para o YouTube')}</small>
              </p>
              <button type="button" className="mebt tira" title="Tirar esta miniatura" aria-label="Tirar esta miniatura" onClick={() => tirarMiniatura(atual.id)}>
                <IconeLixeira />
              </button>
              <button type="button" className="mebt cheio" onClick={() => baixar(atual)}>
                <Traco d={IC_BAIXAR} />
                Baixar
              </button>
            </>
          ) : criando ? (
            <p>
              <small>Pode mexer em outra aba enquanto ela fica pronta.</small>
            </p>
          ) : (
            <>
              <Tira x={x} dur={fim} qs={qs} parada={!p.usarQuadro} />
              <Chave on={p.usarQuadro} mudar={(usarQuadro) => mudar({ usarQuadro })} rotulo="Usar este quadro do vídeo na miniatura (só ele vai para a IA)">
                Usar este quadro
              </Chave>
            </>
          )}
        </div>

        {(lista.length > 0 || indo) && (
          <div className="jpfita" role="radiogroup" aria-label="Miniaturas criadas">
            <button type="button" role="radio" aria-checked={noQuadro} className={'quadro' + (deitado ? '' : ' em-pe')} title="Escolher o quadro do vídeo" onClick={() => mudar({ vista: 'quadro' })}>
              {perto && p.usarQuadro ? <img src={perto} alt="" /> : <Ilustra k="capa" />}
              <span>Quadro</span>
            </button>
            {indo && (
              <button type="button" role="radio" aria-checked={criando} className={formato === '9:16' ? 'indo em-pe' : 'indo'} aria-label="A que está sendo criada" onClick={() => mudar({ vista: null })}>
                {Math.round(indo.pct * 100)}%
              </button>
            )}
            {lista.map((y) => (
              <button key={y.id} type="button" role="radio" aria-checked={y === atual} aria-label={'Miniatura ' + y.id} className={y.formato === '9:16' ? 'em-pe' : undefined} onClick={() => (mudar({ vista: y.id }), setFalhou(''))}>
                <img src={y.url} alt="" />
              </button>
            ))}
          </div>
        )}
      </section>
    </>
  )
}
