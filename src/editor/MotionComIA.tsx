// Aba Motion Graphics → "Com Zivo IA": o template, onde entram os motions (no vídeo todo ou nas falas marcadas), quantos e os momentos de
// impacto. A IA lê o texto do roteiro, escolhe os momentos e os tipos, escreve os textos e eles já entram no vídeo. O vídeo não é enviado:
// só o texto.
import { useMemo, useState } from 'react'
import { moFalasIA, moPedidosIA, moTextoPedidos, moTextoRoteiro } from '../core/motion'
import { ehCena } from '../core/motionCena'
import { irCriar } from './abaMeio'
import { useTrechos } from './agora'
import { BotaoIA } from './BotaoIA'
import { BotaoSobreVideo } from './BotaoSobreVideo'
import { CustoEstimado } from './CustoEstimado'
import { estimarMotion, somar } from './estimativaIA'
import { verTemplates } from './GaleriaTemplates'
import { useGerar } from './geracaoIA'
import { escolherKit, resolverKit, useKits } from './kits'
import { UsarEmTodos } from './KitsMotion'
import { CapaKit, useVertical } from './MiniMotion'
import { CartaoImpacto } from './MomentosImpacto'
import { cenasMarcadas, definirQuanto, gerarComIA, gerarPlanoIA, guiaDaIA, motionDela, planoDeMotions, quantosMotions, soImpactos, useDaAba, useMotion, type Quanto } from './motionEstado'
import { Passo } from './PecasMeio'

/** O template em uso, vivo: um clique abre todos. */
function Visual({ parada }: { parada: boolean }) {
  const kit = resolverKit(useKits((s) => s.atual))
  useKits((s) => s.ajustes)
  return (
    <section className="miavisual" aria-label="Template dos motions">
      <Passo n={1}>Template</Passo>
      <button type="button" className="miavis" disabled={parada} title="Trocar o template" onClick={() => verTemplates({ atual: kit.id, escolher: escolherKit, criar: irCriar })}>
        <CapaKit kit={kit} viva />
        <span>
          <b>{kit.n}</b>
          <small>{motionDela(kit.id) ? 'O motion que você fez também entra no vídeo' : kit.desc}</small>
          <em>Trocar</em>
        </span>
      </button>
      {!parada && <UsarEmTodos id={kit.id} />}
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
/** Os motions espalhados no vídeo; os momentos de impacto são os pontos maiores. */
function Espalhados({ total, fortes }: { total: number; fortes: number }) {
  const n = Math.min(60, total)
  const quais = new Set(Array.from({ length: Math.min(fortes, n) }, (_, i) => Math.floor(((i + 0.5) * n) / Math.min(fortes, n))))
  return (
    <div className="mialinha" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <i key={i} className={quais.has(i) ? 'forte' : undefined} style={{ left: ((i + 0.5) / n) * 100 + '%' }} />
      ))}
    </div>
  )
}

export function MotionComIA() {
  const { items, ranges, edDur } = useTrechos()
  const { onde: pedido, motions, moPeds: peds } = useDaAba()
  const { ocupado, fazendo, barra, quanto, impacto } = useMotion()
  const sobre = useGerar((s) => s.sobre)
  const pedsIA = useMemo(() => moPedidosIA(items, peds, ranges, edDur), [items, peds, ranges, edDur])
  const falas = useMemo(() => moFalasIA(items).length, [items])
  const n = pedsIA.length
  // o vídeo todo ou, com algo marcado no roteiro, as falas marcadas
  const [qual, setQual] = useState<'plano' | 'marcadas' | null>(null)
  const onde = pedido ?? qual ?? (n && !(impacto.on && impacto.so) ? 'marcadas' : 'plano')
  const marcadas = onde === 'marcadas'
  const emPe = useVertical()
  // o que entra no vídeo todo (com falas marcadas, só os momentos de impacto)
  const { im, alvo } = useMemo(() => planoDeMotions(marcadas ? soImpactos() : undefined, motions), [items, edDur, motions, quanto, impacto, emPe, marcadas]) // eslint-disable-line react-hooks/exhaustive-deps
  const cenas = im?.n ?? 0
  const outros = motions.length - motions.filter((m) => ehCena(m.tpl)).length
  const soImpacto = impacto.on && (impacto.so || marcadas)

  // a estimativa (em R$ para o admin, em créditos para os demais)
  const custo = useMemo(() => {
    const daMarcada = marcadas && n > 0 && { nome: 'Motions das falas marcadas (Claude)', usd: estimarMotion(guiaDaIA(null, cenasMarcadas(peds)).length + moTextoPedidos(items, pedsIA).length, n) }
    const doVideo = (marcadas ? cenas : falas && alvo) > 0 && { nome: im?.so ? 'Momentos de impacto (Claude)' : 'Motions do vídeo todo (Claude)', usd: estimarMotion(guiaDaIA(im, undefined, motionDela()).length + moTextoRoteiro(items, motions, ranges, edDur).length, alvo) }
    return [daMarcada, doVideo].filter((x) => !!x)
  }, [marcadas, n, falas, items, peds, pedsIA, motions, ranges, edDur, alvo, im, cenas, sobre]) // eslint-disable-line react-hooks/exhaustive-deps

  const temOnde = marcadas ? n + cenas > 0 : falas > 0 && alvo > 0
  const falta = marcadas ? 'Marque palavras ou falas no roteiro' : falas ? 'O vídeo já tem os ' + (soImpacto ? 'momentos de impacto' : 'motions') + ' que cabem nele' : 'O roteiro ainda não tem falas'
  // (a IA pode estar criando um template na aba ao lado: esta espera)
  const criandoKit = ocupado && fazendo === 'kit'
  const pct = ocupado && barra && !criandoKit ? barra.pct : null
  const rotulo = criandoKit
    ? 'Criando o seu template…'
    : pct != null
      ? (fazendo === 'marcadas' ? 'Criando os motions' : im ? 'Achando os melhores momentos' : 'Escolhendo os motions') + '… ' + Math.round(pct * 100) + '%'
      : marcadas && n
        ? 'Criar ' + n + (n === 1 ? ' motion' : ' motions') + (cenas ? ' e ' + cenas + (cenas === 1 ? ' cena' : ' cenas') : ' com Zivo IA')
        : soImpacto
          ? cenas
            ? 'Criar ' + (cenas === 1 ? '1 momento' : cenas + ' momentos') + ' de impacto'
            : 'Nenhum momento a mais'
          : marcadas
            ? 'Nada marcado ainda'
            : (motions.length ? 'Criar mais motions' : 'Criar os motions') + ' com Zivo IA'
  const lugar = (id: 'plano' | 'marcadas', nome: string, nota: string) => (
    <button type="button" role="radio" aria-checked={onde === id} disabled={ocupado} title={nota} onClick={() => setQual(id)}>
      {CENAS[id]}
      <span>
        <b>{nome}</b>
        <small>{nota}</small>
      </span>
    </button>
  )

  return (
    <>
      <div className={'merol mia mi pr-api' + (marcadas ? ' mk' : '')}>
        <Visual parada={ocupado} />
        <section aria-label="Onde entram os motions">
          <Passo n={2}>Onde</Passo>
          <div className="miaonde" role="radiogroup" aria-label="Onde entram os motions">
            {lugar('plano', 'No vídeo todo', 'A Zivo IA escolhe os momentos')}
            {lugar('marcadas', 'Nas falas marcadas', n ? (n === 1 ? '1 marcada' : n + ' marcadas') : 'Você marca no roteiro')}
          </div>
        </section>
        {!marcadas && !soImpacto && (
          <section aria-label="Quantos motions">
            <Passo n={3} nota={falas > 0 && alvo > 0 && 'Um a cada ' + aCada(edDur / alvo)}>
              Quantos
            </Passo>
            <div className="miaqtd" role="radiogroup" aria-label="Quantos motions" title={alvo ? 'Um a cada ' + aCada(edDur / alvo) : undefined}>
              {QUANTO.map((q) => (
                <button key={q.id} type="button" role="radio" aria-checked={quanto === q.id} disabled={ocupado} onClick={() => definirQuanto(q.id)}>
                  {falas > 0 && <b>{quantosMotions(edDur, falas, q.id, emPe, outros)}</b>}
                  <span>{q.n}</span>
                </button>
              ))}
            </div>
            <Espalhados total={alvo} fortes={cenas} />
          </section>
        )}
        {marcadas && !n && <p className="miadica">No roteiro, clique no + ao lado da fala e passe o marca-texto nas palavras.</p>}
        <CartaoImpacto parado={ocupado} marcadas={marcadas && n > 0} />
        {(!marcadas || n > 0) && <BotaoSobreVideo valor={sobre} mudar={(v) => useGerar.setState({ sobre: v })} />}
      </div>
      <footer className="miape pr-api">
        <div className="vzacao" title={temOnde ? 'Vai para a Zivo IA só o texto do roteiro. O vídeo não é enviado.' : falta}>
          <BotaoIA pct={pct} off={!temOnde || ocupado} aoClicar={() => void (marcadas ? gerarComIA() : gerarPlanoIA())}>
            {rotulo}
          </BotaoIA>
          {pct == null && <CustoEstimado est={custo.length ? somar(...custo) : null} rotulo="Custo estimado" />}
        </div>
      </footer>
    </>
  )
}
