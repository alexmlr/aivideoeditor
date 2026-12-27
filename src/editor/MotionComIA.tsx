// Aba Motion graphics → "Com IA": a pessoa escolhe o visual (um dos templates ou um arquivo dela, que a IA transforma num novo) e onde
// entram os motions (no vídeo todo ou nas falas marcadas). A IA lê o texto do roteiro, escolhe os momentos e os tipos, escreve os
// textos e eles já entram no vídeo. O vídeo não é enviado: só o texto e, quando há, a imagem do arquivo escolhido.
import { useMemo, useRef, useState, type CSSProperties } from 'react'
import { moFalasIA, moPedidosIA, moTextoPedidos, moTextoRoteiro } from '../core/motion'
import { guiaMotions } from '../core/motionIA'
import { ACCEPT_MIDIAS } from '../media/converter'
import { useTrechos } from './agora'
import { BotaoIA } from './BotaoIA'
import { Traco } from './ControleVoz'
import { CustoEstimado } from './CustoEstimado'
import { estimarKit, estimarMotion, somar } from './estimativaIA'
import { criarKitIA, lerModelo, tirarModelo, useModelo, type Depois } from './kitIA'
import { escolherKit, todosKits, useKits } from './kits'
import { FilaKits, IC_GALERIA, verTemplates } from './GaleriaTemplates'
import { UsarEmTodos } from './KitsMotion'
import { useVertical } from './MiniMotion'
import { definirQuanto, gerarComIA, gerarPlanoIA, quantosMotions, useMotion, type Quanto } from './motionEstado'
import { EmBreve, Escolha, type FuncaoBreve } from './PecasMeio'
import { useEditor } from './store'

const BREVE: FuncaoBreve[] = [
  {
    id: 'zoom',
    n: 'Zoom de ênfase',
    nome: 'Zoom de ênfase',
    desc: 'A câmera se aproxima nas frases mais fortes, como nos Reels, para dar ritmo à fala.',
    tipo: 'ia',
    api: 'Claude',
    d: 'M16.5 10.5a6 6 0 1 1-12 0 6 6 0 0 1 12 0zM15 15l5 5M8 10.5h5M10.5 8v5',
  },
  {
    id: 'sons',
    n: 'Sons sob medida',
    nome: 'Sons sob medida',
    desc: 'Cria um efeito sonoro para cada motion (whoosh, clique, pop) a partir do que ele mostra na tela.',
    tipo: 'ia',
    api: 'ElevenLabs',
    d: 'M4 10v4h3l5 4V6l-5 4zM16 9a4 4 0 0 1 0 6M18.8 6.5a7.5 7.5 0 0 1 0 11',
  },
  {
    id: 'icones',
    n: 'Ícones e ilustrações',
    nome: 'Ícones e ilustrações',
    desc: 'Gera ícones e ilustrações para dentro dos motions (Callout, Lista, Atenção) no visual do template.',
    tipo: 'ia',
    api: 'geração de imagens',
    d: 'M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM11.3 9.5a1.8 1.8 0 1 1-3.6 0 1.8 1.8 0 0 1 3.6 0zM20 15l-4.5-4.5L7 19',
  },
]
const IC_ENVIAR = 'M12 16V4M7 9l5-5 5 5M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15'

/** O visual dos motions: um arquivo da pessoa ou um dos templates, numa fila (o escolhido fica sempre à vista) ou na janela com todos. */
function FilaVisuais({ parada }: { parada: boolean }) {
  const kit = useKits((s) => s.atual)
  const { arq, lendo } = useModelo()
  const entrada = useRef<HTMLInputElement>(null)
  const atual = arq ? null : kit
  const escolher = (id: string) => {
    tirarModelo()
    escolherKit(id)
  }
  return (
    <div className="miafila" role="group" aria-label="Visual dos motions">
      <div className="miafixos">
        <button type="button" className={'envia pr-api' + (arq ? ' tem' : '') + (lendo ? ' lendo' : '')} aria-pressed={!!arq} disabled={parada || lendo} title={arq ? arq.nome + '\nClique para trocar o arquivo' : 'Uma arte, um post, um slide, um cartaz… Imagem, PDF, PSD, AI ou vídeo'} onClick={() => entrada.current?.click()}>
          <i style={arq ? { backgroundImage: 'url("' + arq.capa + '")' } : undefined}>{!arq && <Traco d={IC_ENVIAR} />}</i>
          <b>{lendo ? 'Lendo…' : arq ? arq.nome : 'Enviar modelo'}</b>
        </button>
        <button type="button" className="pr-local" disabled={parada} title="Todos os templates, por estilo ou pela busca" onClick={() => verTemplates({ atual, escolher, criar: () => entrada.current?.click() })}>
          <i>
            <Traco d={IC_GALERIA} />
          </i>
          <b>
            Ver todos <small>{todosKits().length}</small>
          </b>
        </button>
      </div>
      <FilaKits atual={atual} escolher={escolher} parada={parada} />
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
    </div>
  )
}

const QUANTO: { id: Quanto; n: string }[] = [
  { id: 'poucos', n: 'Poucos' },
  { id: 'medida', n: 'Na medida' },
  { id: 'muitos', n: 'Muitos' },
]

export function MotionComIA() {
  const { items, ranges, edDur } = useTrechos()
  const peds = useEditor((s) => s.moPeds)
  const motions = useEditor((s) => s.motions)
  const { ocupado, fazendo, barra, quanto } = useMotion()
  const { arq, erro } = useModelo()
  const kit = useKits((s) => s.atual)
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
  const fixo = useMemo(() => guiaMotions().length, [])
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
            ? 'Criar ' + n + (n === 1 ? ' motion' : ' motions')
            : 'Nada marcado ainda'
          : motions.length
            ? 'Criar mais motions'
            : 'Criar os motions do vídeo'
  const criar = (depois: Depois) => {
    if (arq) void criarKitIA(depois)
    else if (onde === 'marcadas') void gerarComIA()
    else void gerarPlanoIA()
  }
  const temArquivo = (e: React.DragEvent) => [...e.dataTransfer.types].includes('Files')

  return (
    <div
      className="merol"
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
      <section className={'miacard pr-api' + (soltando ? ' solta' : '')}>
        <FilaVisuais parada={ocupado} />
        {!arq && !ocupado && <UsarEmTodos id={kit} />}
        {arq && (
          <div className="miamod">
            <span>
              {arq.cores.slice(0, 6).map((c) => (
                <i key={c.cor} style={{ '--c': c.cor } as CSSProperties} />
              ))}
            </span>
            <p>A IA cria um template novo com o visual deste arquivo</p>
            <button type="button" className="vzlink" disabled={ocupado} onClick={tirarModelo}>
              Tirar
            </button>
          </div>
        )}
        {erro && (
          <p className="miaerro" role="alert">
            {erro}
          </p>
        )}
        <div className="mialin">
          <b>Onde</b>
          <div className="miaopc">
            <Escolha
              rotulo="Onde entram os motions"
              atual={onde}
              escolher={setQual}
              opcoes={[
                { id: 'plano', n: 'Vídeo todo' },
                { id: 'marcadas', n: <>Falas marcadas{n > 0 && <small>{n}</small>}</> },
              ]}
            />
          </div>
        </div>
        {onde === 'plano' && (
          <div className="mialin">
            <b>Quantos</b>
            <div className="miaopc quantos">
              <Escolha
                rotulo="Quantos motions"
                atual={quanto}
                escolher={definirQuanto}
                opcoes={QUANTO.map((q) => ({
                  id: q.id,
                  n: (
                    <>
                      {q.n}
                      {falas > 0 && <small>{quantos(q.id)}</small>}
                    </>
                  ),
                }))}
              />
            </div>
          </div>
        )}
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
      </section>
      <h3 className="metit">Em breve</h3>
      <EmBreve lista={BREVE} />
    </div>
  )
}
