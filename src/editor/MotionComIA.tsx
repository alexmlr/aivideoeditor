// Aba Motion graphics → "Com Zivo IA", em três passos: o visual (um dos templates ou uma arte da pessoa, que a IA transforma num novo),
// onde entram os motions (no vídeo todo ou nas falas marcadas) e quantos. A IA lê o texto do roteiro, escolhe os momentos e os tipos,
// escreve os textos e eles já entram no vídeo. O vídeo não é enviado: só o texto e, quando há, a imagem do arquivo escolhido.
import { useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { moFalasIA, moPedidosIA, moTextoPedidos, moTextoRoteiro } from '../core/motion'
import { ACCEPT_MIDIAS } from '../media/converter'
import { useTrechos } from './agora'
import { BotaoIA } from './BotaoIA'
import { BotaoSobreVideo } from './BotaoSobreVideo'
import { Traco } from './ControleVoz'
import { CustoEstimado } from './CustoEstimado'
import { estimarKit, estimarMotion, somar } from './estimativaIA'
import { useGerar } from './geracaoIA'
import { criarKitIA, lerModelo, tirarModelo, useModelo, type Depois } from './kitIA'
import { escolherKit, resolverKit, useKits } from './kits'
import { IC_GALERIA, verTemplates } from './GaleriaTemplates'
import { UsarEmTodos } from './KitsMotion'
import { CapaKit, useVertical } from './MiniMotion'
import { definirQuanto, gerarComIA, gerarPlanoIA, guiaDaIA, quantosMotions, useMotion, type Quanto } from './motionEstado'
import { useEditor } from './store'

const IC_ENVIAR = 'M12 16V4M7 9l5-5 5 5M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15'
const IC_TIRAR = 'M7 7l10 10M17 7L7 17'

const Passo = ({ n, children, nota }: { n: number; children: ReactNode; nota?: ReactNode }) => (
  <h3 className="miapasso">
    <i aria-hidden="true">{n}</i>
    {children}
    {nota && <small>{nota}</small>}
  </h3>
)

/** O visual dos motions: a capa do template em uso, viva, ou a arte da pessoa que vai virar um novo. */
function Visual({ parada }: { parada: boolean }) {
  const kit = resolverKit(useKits((s) => s.atual))
  useKits((s) => s.ajustes)
  const { arq, lendo, erro } = useModelo()
  const entrada = useRef<HTMLInputElement>(null)
  const pedir = () => entrada.current?.click()
  const todos = () =>
    verTemplates({
      atual: arq ? null : kit.id,
      escolher: (id) => {
        tirarModelo()
        escolherKit(id)
      },
      criar: pedir,
    })
  return (
    <section aria-label="Visual dos motions">
      <Passo n={1}>Visual</Passo>
      <div className="miavis">
        <button type="button" className="miacapa" disabled={parada || lendo} title={arq ? 'Trocar o arquivo' : 'Trocar o template'} onClick={arq ? pedir : todos}>
          {arq ? <i style={{ backgroundImage: 'url("' + arq.capa + '")' }} /> : <CapaKit kit={kit} viva />}
        </button>
        <div>
          <b>{arq ? arq.nome : kit.n}</b>
          <p>{arq ? 'A Zivo IA cria um template novo com o visual deste arquivo.' : kit.desc}</p>
          {arq && (
            <span className="miacores" aria-label="Cores do arquivo">
              {arq.cores.slice(0, 6).map((c) => (
                <i key={c.cor} style={{ '--c': c.cor } as CSSProperties} />
              ))}
            </span>
          )}
          <div className="miabts">
            <button type="button" className="mebt" disabled={parada} title="Todos os templates, por estilo ou pela busca" onClick={todos}>
              <Traco d={IC_GALERIA} />
              <span>
                Trocar<i> template</i>
              </span>
            </button>
            {arq ? (
              <button type="button" className="mebt tira" disabled={parada} title="Voltar ao template em uso" onClick={tirarModelo}>
                <Traco d={IC_TIRAR} />
                <span>Tirar arquivo</span>
              </button>
            ) : (
              <button type="button" className={'mebt envia' + (lendo ? ' lendo' : '')} disabled={parada || lendo} title="Uma arte, um post, um slide, um cartaz… Imagem, PDF, PSD, AI ou vídeo" onClick={pedir}>
                <Traco d={IC_ENVIAR} />
                <span>
                  {lendo ? (
                    'Lendo…'
                  ) : (
                    <>
                      Enviar<i> minha</i> arte
                    </>
                  )}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
      {!arq && !parada && <UsarEmTodos id={kit.id} />}
      {erro && (
        <p className="miaerro" role="alert">
          {erro}
        </p>
      )}
      <input
        ref={entrada}
        type="file"
        accept={ACCEPT_MIDIAS}
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) void lerModelo(f)
        }}
      />
    </section>
  )
}

/** Os motions espalhados pelo vídeo, ou só nas palavras marcadas. */
const CENAS = {
  plano: (
    <svg viewBox="0 0 64 44" aria-hidden="true">
      <rect className="f" x="3" y="6" width="58" height="22" rx="5" />
      <path className="t" d="M3 36h58" />
      <path className="c" d="M8 13h9v7H8zM24 17h11v7H24zM43 11h12v7H43z" />
      <path className="a" d="M12.5 36h.01M29.5 36h.01M49 36h.01" />
    </svg>
  ),
  marcadas: (
    <svg viewBox="0 0 64 44" aria-hidden="true">
      <path className="t" d="M6 9h38M6 35h30" />
      <rect className="m" x="4" y="16" width="40" height="11" rx="3" />
      <path className="t" d="M8 21.5h31" />
      <path className="p" d="M59 9.5L48.5 24l-4 2.8.7-4.9L55.7 7.2a2 2 0 0 1 2.8-.5l.4.3a2 2 0 0 1 .1 2.5z" />
    </svg>
  ),
}

const QUANTO: { id: Quanto; n: string }[] = [
  { id: 'poucos', n: 'Poucos' },
  { id: 'medida', n: 'Na medida' },
  { id: 'muitos', n: 'Muitos' },
]
/** De quanto em quanto tempo entra um: "a cada 35 s" ou "a cada 1 min 10 s". */
const aCada = (s: number) => {
  const t = Math.max(1, Math.round(s < 20 ? s : s / 5) * (s < 20 ? 1 : 5))
  return t < 60 ? t + ' s' : Math.floor(t / 60) + ' min' + (t % 60 ? ' ' + (t % 60) + ' s' : '')
}

export function MotionComIA() {
  const { items, ranges, edDur } = useTrechos()
  const peds = useEditor((s) => s.moPeds)
  const motions = useEditor((s) => s.motions)
  const { ocupado, fazendo, barra, quanto } = useMotion()
  const { arq } = useModelo()
  const sobre = useGerar((s) => s.sobre)
  const [soltando, setSoltando] = useState(false)
  const pedsIA = useMemo(() => moPedidosIA(items, peds, ranges, edDur), [items, peds, ranges, edDur])
  const falas = useMemo(() => moFalasIA(items).length, [items])
  const n = pedsIA.length
  // o vídeo todo ou, com algo marcado no roteiro, as falas marcadas
  const [qual, setQual] = useState<'plano' | 'marcadas' | null>(null)
  const onde = qual ?? (n ? 'marcadas' : 'plano')
  const emPe = useVertical()
  const quantos = (q: Quanto) => quantosMotions(edDur, falas, q, emPe, motions.length)
  const alvo = quantos(quanto)

  // a estimativa (em R$ para o admin, em créditos para os demais)
  const fixo = useMemo(() => guiaDaIA().length, [sobre]) // eslint-disable-line react-hooks/exhaustive-deps
  const custoMotions = useMemo(() => {
    if (onde === 'marcadas') return n ? { nome: 'Motions das falas marcadas (Claude)', usd: estimarMotion(fixo + moTextoPedidos(items, pedsIA).length, n) } : null
    return falas ? { nome: 'Motions do vídeo todo (Claude)', usd: estimarMotion(fixo + moTextoRoteiro(items, motions, ranges, edDur).length, alvo) } : null
  }, [onde, n, falas, items, pedsIA, motions, ranges, edDur, alvo, fixo])
  const custoKit = arq ? { nome: 'Template a partir do arquivo (Claude)', usd: estimarKit(arq.imagens.length) } : null
  const partes = [custoKit, custoMotions].filter((x) => x != null)

  const temOnde = onde === 'marcadas' ? n > 0 : falas > 0
  const falta = onde === 'marcadas' ? 'Marque palavras ou falas no roteiro' : 'O roteiro ainda não tem falas'
  const pct = ocupado && barra ? barra.pct : null
  const rotulo =
    pct != null
      ? (fazendo === 'kit' ? 'Criando o template' : fazendo === 'marcadas' ? 'Criando os motions' : 'Escolhendo os motions') + '… ' + Math.round(pct * 100) + '%'
      : arq
        ? 'Criar o template e os motions'
        : onde === 'marcadas'
          ? n
            ? 'Criar ' + n + (n === 1 ? ' motion' : ' motions') + ' com Zivo IA'
            : 'Nada marcado ainda'
          : (motions.length ? 'Criar mais motions' : 'Criar os motions') + ' com Zivo IA'
  const criar = (depois: Depois) => {
    if (arq) void criarKitIA(depois)
    else if (onde === 'marcadas') void gerarComIA()
    else void gerarPlanoIA()
  }
  const temArquivo = (e: React.DragEvent) => [...e.dataTransfer.types].includes('Files')
  const lugar = (id: 'plano' | 'marcadas', nome: string, nota: string) => (
    <button type="button" role="radio" aria-checked={onde === id} disabled={ocupado} onClick={() => setQual(id)}>
      {CENAS[id]}
      <span>
        <b>{nome}</b>
        <small>{nota}</small>
      </span>
    </button>
  )

  return (
    <>
      <div
        className={'merol mia pr-api' + (soltando ? ' solta' : '')}
        onDragOver={(e) => {
          if (!temArquivo(e) || ocupado) return
          e.preventDefault()
          setSoltando(true)
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setSoltando(false)
        }}
        onDrop={(e) => {
          if (!temArquivo(e) || ocupado) return
          e.preventDefault()
          setSoltando(false)
          const f = e.dataTransfer.files[0]
          if (f) void lerModelo(f)
        }}
      >
        <Visual parada={ocupado} />
        <section aria-label="Onde entram os motions">
          <Passo n={2}>Onde</Passo>
          <div className="miaonde" role="radiogroup" aria-label="Onde entram os motions">
            {lugar('plano', 'No vídeo todo', 'A IA escolhe os momentos')}
            {lugar('marcadas', 'Nas falas marcadas', n ? (n === 1 ? '1 marcada' : n + ' marcadas') : 'Você marca no roteiro')}
          </div>
        </section>
        {onde === 'plano' ? (
          <section aria-label="Quantos motions">
            <Passo n={3} nota={falas > 0 && alvo > 0 && 'Um a cada ' + aCada(edDur / alvo)}>
              Quantos
            </Passo>
            <div className="miaqtd" role="radiogroup" aria-label="Quantos motions">
              {QUANTO.map((q) => (
                <button key={q.id} type="button" role="radio" aria-checked={quanto === q.id} disabled={ocupado} onClick={() => definirQuanto(q.id)}>
                  {falas > 0 && <b>{quantos(q.id)}</b>}
                  <span>{q.n}</span>
                </button>
              ))}
            </div>
            <div className="mialinha" aria-hidden="true">
              {Array.from({ length: Math.min(60, alvo) }, (_, i) => (
                <i key={i} style={{ left: ((i + 0.5) / Math.min(60, alvo)) * 100 + '%' }} />
              ))}
            </div>
          </section>
        ) : (
          !n && <p className="miadica">No roteiro, clique no + ao lado da fala e passe o marca-texto nas palavras.</p>
        )}
        <BotaoSobreVideo valor={sobre} mudar={(v) => useGerar.setState({ sobre: v })} />
      </div>
      <footer className="miape pr-api">
        <div className="vzacao" title={temOnde ? 'Vai para a IA só o texto do roteiro' + (arq ? ' e a imagem do arquivo' : '') + '. O vídeo não é enviado.' : falta}>
          <BotaoIA pct={pct} off={!temOnde || ocupado} aoClicar={() => criar(onde)}>
            {rotulo}
          </BotaoIA>
          {pct == null && <CustoEstimado est={partes.length ? somar(...partes) : null} rotulo="Custo estimado" />}
          {arq && pct == null && (
            <button type="button" className="miaso" onClick={() => criar('nada')}>
              Criar só o template
            </button>
          )}
        </div>
      </footer>
    </>
  )
}
