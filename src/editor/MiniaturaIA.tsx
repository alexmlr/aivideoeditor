// Finalização → 1. Miniatura do vídeo: um quadro do vídeo editado (opcional), o texto da capa, o formato e o estilo, e a IA
// cria a capa com o motor escolhido. As prontas ficam ao lado: uma em tamanho grande, para baixar ou gravar na pasta, e as outras na fita.
import { useEffect, useRef, useState } from 'react'
import { quadroNoTempo } from '../core/trechos'
import { permitir } from '../exportar/pasta'
import { trechosDaGravacao, useTrechos } from './agora'
import { AmostraCapa } from './AmostraCapa'
import { BotaoIA, BotaoLocal } from './BotaoIA'
import { Traco } from './ControleVoz'
import { CustoEstimado } from './CustoEstimado'
import { fmtT } from './enquadramento'
import { somar } from './estimativaIA'
import { Ilustra } from './Ilustra'
import { capturarQuadro, criarMiniatura, ESTILOS_MINI, gerarMiniatura, guardar, nomeMiniatura, salvarNaPasta, useMiniaturas, type EstiloMini, type FormatoMini, type Miniatura } from './miniatura'
import { JEITO_MONTAGEM, montarMiniatura } from './montagemMiniatura'
import { SeletorFonte, SeletorPeso } from './MotionTexto'
import { esperaDoMotor, guardarMotor, MOTOR_PADRAO, motorGuardado, motorIA, usdMotor } from './motoresIA'
import { Chave, Cores, Escolha, Regua } from './PecasMeio'
import { SeletorMotorIA } from './SeletorMotorIA'
import { ehVertical } from './store'
import './miniatura.css'

/**
 * A montagem grátis no navegador (recorte da pessoa + texto). Desligada: o resultado ficou fraco perto da IA.
 * O código fica pronto para religar (montagemMiniatura.ts).
 */
const MONTAGEM_LOCAL = false
/** As cores de destaque da montagem. */
const CORES_AC = [
  { c: '#ffd84d', dica: 'Amarelo' },
  { c: '#3fe6a6', dica: 'Verde' },
  { c: '#ff4d4d', dica: 'Vermelho' },
  { c: '#4da3ff', dica: 'Azul' },
  { c: '#a78bfa', dica: 'Lilás' },
  { c: '#ff8a3d', dica: 'Laranja' },
  { c: '#ffffff', dica: 'Branco' },
]

const IC_CAPA = 'M5.5 5h13A2.5 2.5 0 0 1 21 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5v-9A2.5 2.5 0 0 1 5.5 5zM6.5 9.5h5M6.5 13h3M11.5 19c.4-3 2-4.6 4.3-4.6s3.9 1.6 4.3 4.6M15.8 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'
const IC_DEITADO = 'M5 7h14a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z'
const IC_EM_PE = 'M9 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z'
const IC_MOMENTO = 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 7.5V12l3 2.2'
const IC_BAIXAR = 'M12 4.5v11.1M7.7 11.4l4.3 4.3 4.3-4.3M5 19.5h14'
const IC_GRAVAR = 'M5.5 6h4l2 2.3h7A2.5 2.5 0 0 1 21 10.8v6.2a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17V8.5A2.5 2.5 0 0 1 5.5 6zM12 11.3v4.7M9.8 13.9l2.2 2.2 2.2-2.2'

const telaCheia = (el: Element) => void (document.fullscreenElement ? document.exitFullscreen() : el.requestFullscreen()).catch(() => {})

export function MiniaturaIA({ pasta }: { pasta: FileSystemDirectoryHandle | null }) {
  const { fontes } = useTrechos()
  // (só a gravação: na abertura e no encerramento não há quadro do apresentador)
  const { ranges, edDur } = trechosDaGravacao()
  const vertical = ehVertical(fontes)
  const [formato, setFormato] = useState<FormatoMini>(vertical ? '9:16' : '16:9')
  const [modo, setModo] = useState<Miniatura['origem']>('ia')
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
  const motorOk = motorIA(motor)
  useEffect(() => {
    if (usarQuadro && motorOk && !motorOk.edita) setMotorEstado(MOTOR_PADRAO.miniatura)
  }, [usarQuadro, motorOk])
  const custo = motorOk ? somar({ nome: 'Miniatura (' + motorOk.nome + ')', usd: usdMotor(motorOk) }) : null
  // só na montagem no navegador
  const [fonte, setFonte] = useState<string | null>(null)
  const [peso, setPeso] = useState<number | null>(null)
  const [ac, setAc] = useState(CORES_AC[0].c)
  const [lado, setLado] = useState<'esq' | 'dir'>('esq')
  const jeito = JEITO_MONTAGEM[estilo]

  const { lista, indo, erro } = useMiniaturas()
  // a que aparece em tamanho grande: a que está sendo criada (null), a escolhida na fita ou a mais nova
  const [vista, setVista] = useState<number | null>(null)
  const atual = indo && vista == null ? null : (lista.find((m) => m.id === vista) ?? lista[0] ?? null)
  const emPe = (atual?.formato ?? formato) === '9:16' ? ' em-pe' : ''
  const [aviso, setAviso] = useState<{ ok: boolean; txt: string } | null>(null)

  // o quadro escolhido (capturado aqui; só sobe se "usar um quadro" estiver ligado)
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

  const criar = async () => {
    setAviso(null)
    setVista(null)
    const t = titulo.trim()
    const m = await criarMiniatura(modo, modo === 'ia' ? esperaDoMotor(motor) : 3, async () =>
      modo === 'local'
        ? guardar(await montarMiniatura(quadro!.blob, { formato, estilo, titulo: t, fonte, peso, ac, lado }), formato, t, 'local')
        : await gerarMiniatura({ titulo: t.replace(/\*/g, ''), estilo, extra: extra.trim(), formato, quadro: usarQuadro ? (quadro?.blob ?? null) : null, motor }),
    )
    if (m) setVista(m.id)
  }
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
      setAviso({ ok: true, txt: 'Gravada em ' + pasta.name + '/' + (await salvarNaPasta(pasta, m)) })
    } catch (e) {
      setAviso({ ok: false, txt: 'Não deu para gravar: ' + ((e as Error).message || e) })
    }
  }

  return (
    <section className="bloco minicard pr-api" aria-label="Miniatura do vídeo">
      <header className="blcab">
        <span className="blic" data-n="1" aria-hidden="true">
          <Traco d={IC_CAPA} />
        </span>
        <div>
          <b>Miniatura do vídeo</b>
          <small>Opcional: a IA cria a capa</small>
        </div>
        <Escolha
          rotulo="Formato da miniatura"
          atual={formato}
          escolher={setFormato}
          opcoes={[
            { id: '16:9', n: 'YouTube (16:9)', d: IC_DEITADO },
            { id: '9:16', n: 'Shorts e Reels (9:16)', d: IC_EM_PE },
          ]}
        />
      </header>

      <div className={'minigrid' + (vertical ? ' em-pe' : '')}>
        <div className="minibase">
          <div className="miniarea">
            {usarQuadro ? (
              <div className={'minimold cheia' + (vertical ? ' em-pe' : '')}>{quadro ? <img src={quadro.url} alt="Quadro escolhido" /> : <span>Carregando o quadro…</span>}</div>
            ) : (
              <div className={'minimold' + (vertical ? ' em-pe' : '')}>
                <Ilustra k="capa" />
                <span>Sem quadro: a IA cria a capa só pelo texto e pelo estilo</span>
              </div>
            )}
          </div>
          <div className="minictl">
            <Regua
              d={IC_MOMENTO}
              nome={
                <span>
                  Momento<span className="edlongo"> do vídeo</span>
                </span>
              }
              aria-label="Momento do vídeo"
              txt={fmtT(x)}
              v={x}
              min={0}
              max={Math.max(0.1, edDur - 0.1)}
              step={0.1}
              disabled={!usarQuadro}
              mudar={setX}
            />
            <Chave on={usarQuadro} mudar={setUsarQuadro} rotulo="Usar um quadro do vídeo na miniatura">
              Usar um quadro<span className="edlongo"> do vídeo</span>
            </Chave>
            {usarQuadro && modo === 'ia' && <small>{motorOk?.google ? 'Só este quadro vai para a IA do Google.' : 'Só este quadro vai para a IA, e é apagado de lá em seguida.'}</small>}
          </div>
        </div>

        <div className="minicfg">
          {MONTAGEM_LOCAL && (
            <Escolha
              rotulo="Como criar a miniatura"
              atual={modo}
              escolher={setModo}
              opcoes={[
                { id: 'ia', n: 'Criar com IA', ia: true },
                { id: 'local', n: 'Montar no navegador (grátis)', d: IC_CAPA },
              ]}
            />
          )}
          <label className="mecampo">
            <span>Texto da capa</span>
            <input
              type="text"
              maxLength={120}
              value={titulo}
              placeholder={modo === 'local' ? 'Ex.: 3 erros que te fazem ser *ignorado*' : 'Ex.: 3 erros que te fazem ser ignorado'}
              title={modo === 'local' ? 'Palavras entre *asteriscos* ficam na cor de destaque' : undefined}
              onChange={(e) => setTitulo(e.target.value)}
            />
          </label>
          <div className="megrade minicapas" role="radiogroup" aria-label="Estilo da miniatura">
            {ESTILOS_MINI.map((s) => (
              <button key={s.id} type="button" role="radio" aria-checked={estilo === s.id} title={s.d} onClick={() => setEstilo(s.id)}>
                <AmostraCapa id={s.id} />
                <b>{s.nome}</b>
              </button>
            ))}
          </div>
          {modo === 'ia' ? (
            <>
              <label className="mecampo">
                <span>Detalhes para a IA (opcional)</span>
                <textarea rows={1} maxLength={600} value={extra} placeholder="Ex.: fundo azul, uma seta vermelha" onChange={(e) => setExtra(e.target.value)} />
              </label>
              <SeletorMotorIA tipo="imagem" valor={motor} escolher={setMotor} comQuadro={usarQuadro} />
            </>
          ) : (
            <>
              <div className="minifonte">
                <SeletorFonte atual={fonte ?? jeito.fonte} escolher={(id) => setFonte(id)} />
                <SeletorPeso fonte={fonte ?? jeito.fonte} atual={peso} padrao={jeito.peso} escolher={setPeso} />
              </div>
              <Cores nome="Destaque" amostras={CORES_AC} atual={ac} escolher={(a) => setAc(a.c)} livre={setAc} />
              {formato === '16:9' && (
                <Escolha
                  rotulo="Lado do texto"
                  atual={lado}
                  escolher={setLado}
                  opcoes={[
                    { id: 'esq', n: 'Texto à esquerda' },
                    { id: 'dir', n: 'Texto à direita' },
                  ]}
                />
              )}
            </>
          )}
          <div className="vzacao">
            {modo === 'ia' ? (
              <>
                <BotaoIA pct={indo?.como === 'ia' ? indo.pct : null} off={!!indo || (usarQuadro && !quadro)} aoClicar={criar}>
                  {indo?.como === 'ia' ? 'Criando a miniatura…' : lista.length ? 'Gerar outra miniatura' : 'Gerar miniatura com IA'}
                </BotaoIA>
                <CustoEstimado est={custo} />
              </>
            ) : (
              <BotaoLocal d={IC_CAPA} pct={indo?.como === 'local' ? indo.pct : null} off={!!indo || !usarQuadro || !quadro} aoClicar={criar}>
                {indo?.como === 'local' ? 'Montando…' : 'Montar no navegador (grátis)'}
              </BotaoLocal>
            )}
            {erro && (
              <p className="vzerro" role="alert">
                {erro}
              </p>
            )}
          </div>
        </div>

        <div className={'minires' + emPe} aria-live="polite">
          <div className="miniarea">
            {atual ? (
              <button type="button" className={'minimold cheia' + emPe} title="Ver em tela cheia (Esc para sair)" onClick={(e) => telaCheia(e.currentTarget)}>
                <img src={atual.url} alt={atual.titulo ? 'Miniatura: ' + atual.titulo : 'Miniatura ' + atual.id} />
              </button>
            ) : indo ? (
              <div className={'minimold indo anelvivo ' + (indo.como === 'ia' ? 'pr-api' : 'pr-local') + emPe}>
                <Ilustra k="capa" />
                <b>{Math.round(indo.pct * 100)}%</b>
                <span>Criando a miniatura…</span>
              </div>
            ) : (
              <div className={'minimold' + emPe}>
                <Ilustra k="capa" />
                <span>A miniatura aparece aqui</span>
              </div>
            )}
          </div>
          {lista.length > 0 && (
            <div className="miniao">
              {lista.length + (indo ? 1 : 0) > 1 && (
                <div className="minifita" role="radiogroup" aria-label="Miniaturas criadas">
                  {indo && (
                    <button type="button" role="radio" aria-checked={!atual} className={formato === '9:16' ? 'indo em-pe' : 'indo'} aria-label="A que está sendo criada" onClick={() => setVista(null)}>
                      {Math.round(indo.pct * 100)}%
                    </button>
                  )}
                  {lista.map((m) => (
                    <button key={m.id} type="button" role="radio" aria-checked={m === atual} aria-label={'Miniatura ' + m.id} onClick={() => (setVista(m.id), setAviso(null))}>
                      <img src={m.url} alt="" />
                    </button>
                  ))}
                </div>
              )}
              {atual && (
                <div className="minibts">
                  <button type="button" className="mebt" onClick={() => baixar(atual)}>
                    <Traco d={IC_BAIXAR} />
                    Baixar
                  </button>
                  <button type="button" className="mebt" disabled={!pasta} title={pasta ? 'Grava em ' + pasta.name + '/miniaturas' : 'Escolha a pasta do projeto (passo 2)'} onClick={() => gravar(atual)}>
                    <Traco d={IC_GRAVAR} />
                    Gravar na pasta
                  </button>
                </div>
              )}
              {aviso && (
                <p className={'expnota ' + (aviso.ok ? 'ok' : 'erro')} role="status">
                  <Traco d={aviso.ok ? 'M6 12.5l4 4 8-9' : 'M12 7v6M12 16.8v.2'} />
                  {aviso.txt}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
