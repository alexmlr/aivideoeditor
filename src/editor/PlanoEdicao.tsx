// "Editar o vídeo todo com Zivo IA", com o plano: o que a IA escolheu para cada etapa e quanto custa. A pessoa troca uma parte pelos mesmos cartões
// da primeira tela, tira o que não quer, diz quanto a IA pode gastar e manda editar. Ao lado, a conversa.
import { useEffect, useMemo, useRef, useState, type ReactNode, type Ref } from 'react'
import { Link } from 'react-router-dom'
import { escolhasDoPlano, ligar, origemDe, type Escolhas, type ParteEdicao, type PlanoEdicao } from '../core/edicaoIA'
import { recarregarCreditosIA } from '../lib/creditosIA'
import { BotaoIA, BotaoLocal } from './BotaoIA'
import { contaDoVideo, linhasDoPlano, NOMES, type ItemPlano, type LinhaPlano } from './catalogoIA'
import { Traco } from './ControleVoz'
import { Conversa } from './ConversaEdicao'
import { aplicar, comTroca, editar, escolhasDaIA, fecharConversa, trocarNoPlano, useConversa } from './conversaIA'
import { custoDe, custoTotal, encaixar, niveis, nomeMidias, SEM_CUSTO, somaCustos, type ContaVideo, type Custo, type Encaixe, type Nivel } from './custoEdicao'
import { CustoEstimado } from './CustoEstimado'
import { ajustesDe, assistirVideo, NOME_PASSO, useEdicao } from './editarTudo'
import { Galeria, useEspia } from './EscolhasEdicao'
import { coresDoVideo, escolhido, tipoVideo, usaAsDela, visualDasEscolhas, visualDoPlano, type AbaEscolha, type Visual } from './escolhasIA'
import { somar } from './estimativaIA'
import { useCaixa } from './gastoEdicao'
import { useGerar } from './geracaoIA'
import { IC_CERTO } from './iconesEdicao'
import { verParte } from './MidiasEdicao'
import { MiniEscolha } from './MiniEscolha'
import { useVertical } from './MiniMotion'
import { useMoeda, type Moeda } from './moeda'
import { Completar } from './PainelEdicao'
import { carregarPool, usePool } from './pool'
import { PreviaEstilo } from './PreviaEstilo'
import { useEditor } from './store'
import { useCoresModelo, useCoresSeguidas } from './VideosEdicao'

const IC_TOCA = 'M8.5 6v12l9.5-6z'

/** A conta do vídeo aberto, refeita quando algo dele muda. */
function useContaVideo(): ContaVideo {
  const fontes = useEditor((s) => s.fontes)
  const pronto = useEditor((s) => s.pronto)
  const items = useEditor((s) => s.items)
  const audio = useEditor((s) => s.audio)
  const sons = useEditor((s) => s.sons)
  const vinhetas = useEditor((s) => s.vinhetas)
  const motions = useEditor((s) => s.motions)
  const motores = useGerar((s) => s.motores)
  const pool = usePool((s) => s.midias)
  useEffect(() => void carregarPool(), [])
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => contaDoVideo(), [fontes, pronto, items, audio, sons, vinhetas, motions, motores, pool])
}
/** A conta do plano na tela e, com o vídeo já editado, o que mudou nele desde então. */
function useContaPlano(plano: PlanoEdicao) {
  const conta = useContaVideo()
  const { feito, dela } = useEdicao()
  const mudou = feito ? ajustesDe(plano) : []
  // (editado: o que está nele foi a IA que pôs, menos o que já era da pessoa e continua igual)
  const v = feito ? { ...conta, motions: 0, cenas: 0, feito: dela.filter((k) => !mudou.some((a) => a.k === k)) } : conta
  return { v, mudou, feito: !!feito }
}
/** A cara do plano, para a demonstração (a mesma enquanto nada dela muda). */
function useVisual(p: PlanoEdicao): Visual {
  const pe = useVertical()
  const tipo = useConversa((s) => s.escolhas.tipo)
  const doModelo = useCoresModelo()
  const chave = JSON.stringify([p.motions, p.legendas, p.midias, p.minhas, p.trilha.usar && p.trilha.clima, p.cores])
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => visualDoPlano(p, pe, tipo, doModelo), [chave, pe, tipo, doModelo])
}

export function PlanoEdicao() {
  const plano = useConversa((s) => s.plano)
  const galeria = useConversa((s) => s.galeria)
  if (plano && galeria) return <Troca plano={plano} aba={galeria} />
  return (
    <>
      <section className="chesq" aria-label="O plano da edição">
        {plano ? <OPlano plano={plano} /> : <Montando />}
      </section>
      <aside className="chdir falando" aria-label="Conversa com a IA">
        <Conversa />
      </aside>
    </>
  )
}

// ---------- o plano ----------

/** As partes que têm cartões para trocar. */
const ABA_DE: Partial<Record<ItemPlano, AbaEscolha>> = { trilha: 'trilha', minhas: 'midias', midias: 'midias', motions: 'motions', legendas: 'legendas' }
const abrir = (aba: AbaEscolha | '') => useConversa.setState({ galeria: aba })
/** O "Trocar" de uma linha do plano. */
function trocarParte(k: ItemPlano, p: PlanoEdicao) {
  if (k === 'minhas' || k === 'midias') verParte(k === 'minhas' ? k : 'ia')
  // (nenhuma dela escolhida ainda: já abre para escolher)
  if (k === 'minhas' && !p.minhas.ids.length) trocarNoPlano({ origem: p.midias.usar ? 'duas' : 'minhas' })
  abrir(ABA_DE[k]!)
}
const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
/** (o template é uma parte dos motions) */
const ajusteDe = (k: ItemPlano) => (a: { k: ItemPlano | 'template' }) => a.k === k || (k === 'motions' && a.k === 'template')
const textoCusto = ({ usd, max }: Custo, moeda: Moeda) => (usd > 0 ? '~' + moeda.txt(usd) : max > 0 ? 'até ' + moeda.txt(max) : '')

function OPlano({ plano }: { plano: PlanoEdicao }) {
  const { v, mudou, feito } = useContaPlano(plano)
  const moeda = useMoeda()
  const pe = useVertical()
  const pede = useConversa((s) => !!tipoVideo(s.escolhas.tipo)?.cobre)
  const { limite, gasto } = useCaixa()
  const encaixe = !feito && limite != null ? encaixar(plano, v, limite - gasto) : null
  // (a voz que não precisou da IA: ligar agora é querer mesmo assim)
  const mexer = (k: ParteEdicao, on: boolean) => (feito && k === 'voz' && on ? { ...plano, audio: { ...plano.audio, voz: 'sempre' as const } } : ligar(plano, k, on))
  const linhas = linhasDoPlano(encaixe?.plano ?? plano, v, pede).map((l) => (l.k === 'abertura' && encaixe?.escreveTitulo === false ? { ...l, custo: SEM_CUSTO } : l))
  // (as chaves mostram o que a pessoa quer, mesmo o que o valor deixou de fora)
  const quer = new Map(linhasDoPlano(plano, v, pede).map((l) => [l.k, l]))
  const visual = useVisual(encaixe?.plano ?? plano)
  // (o que está desligado continua com a cara do que voltaria a ser)
  const inteiro = useVisual({ ...plano, trilha: { ...plano.trilha, usar: true }, minhas: { ...plano.minhas, usar: true }, midias: { ...plano.midias, usar: true }, motions: { ...plano.motions, usar: true }, legendas: { ...plano.legendas, usar: true } })
  return (
    <div className={'esplano' + (pe ? ' pe' : '')}>
      <header className="esheroi">
        <PreviaEstilo visual={visual} exemplo={feito ? undefined : 'Demonstração'}>
          {feito && !mudou.length && (
            <button type="button" className="esassiste" aria-label="Assistir ao vídeo" title="Assistir ao vídeo" onClick={assistir}>
              <Traco d={IC_TOCA} />
            </button>
          )}
        </PreviaEstilo>
        <div>
          <small>{!feito ? 'O plano da Zivo IA' : mudou.length ? 'Como o vídeo vai ficar' : 'Como o vídeo está'}</small>
          <h3>{plano.resumo}</h3>
          <button type="button" className="mebt escorbt pr-local" onClick={() => abrir('cores')}>
            <MiniEscolha k="cores" visual={{ ...visual, cores: coresNaTela(visual) }} />
            {plano.cores ? escolhido('cores', escolhasDoPlano(plano)) : 'Escolher as cores'}
          </button>
        </div>
      </header>
      <ul className="espartes">
        {linhas.map((l) => {
          const { on, custo: total } = quer.get(l.k)!
          const fora = on && !l.on
          const aviso = encaixe?.ajustes.find(ajusteDe(l.k))
          // desligada: quanto custaria ligar; fora do valor: quanto ela custa
          const custo = fora ? total : on || !l.chave ? l.custo : custoDe(l.k as ParteEdicao, mexer(l.k as ParteEdicao, true), v)
          const muda = mudou.some(ajusteDe(l.k))
          const aba = l.chave ? ABA_DE[l.k] : undefined
          const vaga = l.k === 'minhas' && !plano.minhas.ids.length
          const txt = fora ? 'Não cabe em ' + moeda.txt(limite!) : aviso ? maiuscula(aviso.txt) : l.d
          return (
            <li key={l.k} className={(custo.max > 0 ? 'pr-api' : 'pr-local') + (l.on ? '' : ' off') + (muda ? ' muda' : '')}>
              <MiniEscolha k={l.k} visual={inteiro} />
              <div className="estx">
                <b>
                  <span>{l.n}</span>
                  {!(feito && on) && custo.max > 0 && <em>{textoCusto(custo, moeda)}</em>}
                </b>
                <small className={fora || aviso ? 'aviso' : ''} title={txt}>
                  {txt}
                </small>
              </div>
              {aba && (
                <button type="button" className="estroca" aria-label={(vaga ? 'Escolher: ' : 'Trocar: ') + l.n} onClick={() => trocarParte(l.k, plano)}>
                  {vaga ? 'Escolher' : 'Trocar'}
                </button>
              )}
              {l.chave ? (
                <button type="button" className={'chliga' + (on ? ' on' : '')} role="switch" aria-checked={on} aria-label={l.n} title={on ? 'Tirar do plano' : 'Pôr no plano'} onClick={() => useConversa.setState({ plano: mexer(l.k as ParteEdicao, !on) })}>
                  <i className="vzchave" aria-hidden="true" />
                </button>
              ) : (
                <Traco d={IC_CERTO} />
              )}
            </li>
          )
        })}
      </ul>
      {feito ? <PeEditado mudou={mudou} /> : <PeEditar plano={plano} v={v} linhas={linhas} encaixe={encaixe} />}
    </div>
  )
}
const assistir = () => (fecharConversa(), void assistirVideo())
/** As duas cores do vídeo: as escolhidas ou as do template. */
const coresNaTela = (v: Visual): [string, string] | null => {
  if (v.cores || !v.kit) return v.cores
  const [a, b] = coresDoVideo(null, v.kit)
  return [a, b]
}

// ---------- a troca de uma parte ----------

/** Uma parte ao lado dos cartões: as mídias dela e as da IA são uma só. */
interface ParteTroca {
  aba: AbaEscolha
  mini: ItemPlano | 'cores'
  n: string
  d: string
  on: boolean
  custo: Custo
}
function partesDaTroca(linhas: LinhaPlano[], e: Escolhas, custoDela: (l: LinhaPlano) => Custo): ParteTroca[] {
  const linha = (k: ItemPlano) => linhas.find((l) => l.k === k)
  const de = (k: 'trilha' | 'motions' | 'legendas' | 'midias'): ParteTroca[] => {
    const l = linha(k)!
    return l.chave ? [{ aba: ABA_DE[k]!, mini: k, n: l.n, d: l.d, on: l.on, custo: custoDela(l) }] : []
  }
  const minhas = linha('minhas')
  const midias = de('midias').map((x) => (minhas?.on ? { ...x, mini: 'minhas' as const, d: escolhido('midias', e), on: true, custo: somaCustos(x.custo, custoDela(minhas)) } : x))
  return [
    { aba: 'cores', mini: 'cores', n: 'Cores', d: escolhido('cores', e) || 'As do template', on: true, custo: SEM_CUSTO },
    ...de('trilha'),
    ...de('motions'),
    ...de('legendas'),
    ...midias.map((x) => ({ ...x, n: 'Mídias' })),
  ]
}
/** Os cartões no lugar do plano e, ao lado, a demonstração com o que está sendo escolhido e as outras partes que dá para trocar. */
function Troca({ plano, aba }: { plano: PlanoEdicao; aba: AbaEscolha }) {
  const planoIA = useConversa((s) => s.planoIA)
  const dela = useConversa((s) => s.escolhas)
  const espia = useEspia((s) => s.x)
  const moeda = useMoeda()
  const limite = useCaixa((s) => s.limite)
  const gasto = useCaixa((s) => s.gasto)
  const { v, mudou, feito } = useContaPlano(plano)
  // (o tipo não está no plano, e as mídias dependem dele)
  const e = useMemo(() => ({ ...escolhasDoPlano(plano), tipo: dela.tipo }), [plano, dela.tipo])
  const daIA = useMemo(() => escolhasDaIA(planoIA, dela), [planoIA, dela])
  const visual = useVisual(espia ? comTroca(plano, espia) : plano)
  const voltar = () => abrir('')
  const linhas = linhasDoPlano(plano, v)
  // (já editado, o que custa é a mudança)
  const custoDela = (l: LinhaPlano) => (feito ? somaCustos(...mudou.filter(ajusteDe(l.k)).map((a) => a.custo)) : l.on ? l.custo : SEM_CUSTO)
  const total = feito ? mudou.map((a) => ({ nome: NOME_PASSO[a.k], usd: a.custo.usd })) : linhas.map((l) => ({ nome: l.n, usd: custoDela(l).usd }))
  const passa = !feito && limite != null && total.reduce((a, x) => a + x.usd, 0) > limite - gasto + 1e-6
  return (
    <>
      <section className="chesq" aria-label="Trocar uma parte do plano">
        <Galeria key={aba} aba={aba} e={e} mudar={trocarNoPlano} voltar={voltar} daIA={daIA} quantas={{ n: plano.midias.n, nivel: plano.midias.nivel, mudar: (n) => useConversa.setState({ plano: { ...plano, midias: { ...plano.midias, n } } }) }} />
      </section>
      <aside className="chdir" aria-label="Como o vídeo vai ficar">
        <PreviaEstilo visual={visual} exemplo="Demonstração" />
        <nav className="especas" aria-label="As partes que você pode trocar">
          {partesDaTroca(linhas, e, custoDela).map((x) => {
            const custo = textoCusto(x.custo, moeda)
            return (
              <button key={x.aba} type="button" className={x.on ? '' : 'off'} aria-current={x.aba === aba} onClick={() => abrir(x.aba)}>
                <MiniEscolha k={x.mini} visual={x.mini === 'cores' ? { ...visual, cores: coresNaTela(visual) } : visual} />
                <span className="estx">
                  <b>
                    <span>{x.n}</span>
                  </b>
                  <small>{x.on ? x.d : 'Fora do vídeo'}</small>
                </span>
                {custo && <em>{custo}</em>}
              </button>
            )
          })}
        </nav>
        <footer className="vzacao">
          <button type="button" className="vzgrad espronto" onClick={voltar}>
            <Traco d={IC_CERTO} />
            <span>Pronto</span>
          </button>
          <CustoEstimado est={somar(...total)} rotulo={feito ? 'Custo da mudança' : 'Custo do vídeo'} />
          {passa && <small className="aviso">Passa dos {moeda.txt(limite!)} que você escolheu: parte do plano fica de fora.</small>}
        </footer>
      </aside>
    </>
  )
}

// ---------- enquanto a IA monta ----------

/** O que ela faz em cada etapa de um vídeo. */
const COSTUMA: [ItemPlano, string][] = [
  ['cortes', 'Transcreve e tira erros, repetições e silêncios'],
  ['audio', 'Volume, ruído e clareza da sua voz'],
  ['voz', 'Se a gravação tiver muito barulho'],
  ['trilha', 'Uma música criada para o vídeo'],
  ['abertura', 'Animada, com título e som'],
  ['minhas', 'As suas fotos e gravações'],
  ['midias', 'Imagens ou vídeos do que você fala'],
  ['motions', 'Textos, números e gráficos animados'],
  ['legendas', 'No estilo certo para o formato'],
  ['encerramento', 'Com a chamada para o próximo passo'],
  ['miniatura', 'A capa, pronta para publicar'],
]
/** As etapas, na ordem do plano: o que a pessoa já escolheu aparece pronto e o resto brilha até a resposta chegar. */
function Montando() {
  const e = useConversa((s) => s.escolhas)
  const pensando = useConversa((s) => s.pensando)
  const pe = useVertical()
  const doModelo = useCoresSeguidas()
  const visual = useMemo(() => visualDasEscolhas(e, pe, 0, doModelo), [e, pe, doModelo])
  const n = e.minhas?.length ?? 0
  // (as dela têm linha própria: a outra fica só com as que a IA cria)
  const partes = COSTUMA.filter(([k]) => (k === 'minhas' ? usaAsDela(e) : k !== 'midias' || origemDe(e) !== 'minhas'))
  return (
    <div className={'esplano montando' + (pe ? ' pe' : '') + (pensando ? ' indo' : '')}>
      <header className="esheroi">
        <PreviaEstilo visual={visual} exemplo="Demonstração" />
        <div>
          <small>O plano da Zivo IA</small>
          <h3>{pensando ? 'Montando o seu plano…' : 'O plano ainda não saiu'}</h3>
        </div>
      </header>
      <ul className="espartes">
        {partes.map(([k, d]) => {
          const aba = ABA_DE[k]
          const v = k === 'minhas' ? (n > 1 ? n + ' escolhidas' : n ? '1 escolhida' : 'Falta escolher quais') : aba ? escolhido(aba, origemDe(e) === 'duas' ? { ...e, origem: 'ia' } : e) : ''
          return (
            <li key={k} className={v ? 'certa' : 'vaga'}>
              <MiniEscolha k={k} visual={v ? visual : NADA} />
              <div className="estx">
                <b>
                  <span>{NOMES[k]}</span>
                </b>
                <small>{v || d}</small>
              </div>
              {v && <Traco d={IC_CERTO} />}
            </li>
          )
        })}
      </ul>
      {/* (o lugar do valor e do botão: nada pula quando o plano chega) */}
      <footer className="espe sombra" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        <i />
      </footer>
    </div>
  )
}
const NADA: Visual = { kit: null, modelo: false, motions: [], impacto: false, legenda: null, clima: '', midia: '', video: false, minhas: [], cobre: false, cena: '', ritmo: 'medida', cores: null }

// ---------- quanto ela pode gastar ----------

const NIVEL: Record<Nivel['id'], string> = { essencial: 'Essencial', equilibrado: 'Equilibrado', completo: 'Completo' }
const emLista = (xs: string[]) => (xs.length > 1 ? xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1] : (xs[0] ?? ''))
/** O que entra por este valor, do que custa. (as mídias podem cair para um motor mais barato: é a diferença entre dois valores) */
function oQueEntra({ plano: p }: Encaixe, v: ContaVideo): string {
  const tem = (k: Parameters<typeof custoDe>[0]) => custoDe(k, p, v).max > 0
  const economicas = p.midias.nivel === 'economico' ? (p.midias.tipo === 'video' ? ' econômicos' : ' econômicas') : ''
  return emLista([
    ...(tem('cortes') ? ['cortes'] : []),
    ...(tem('motions') ? ['motions'] : []),
    ...(tem('minhas') ? ['as suas mídias'] : []),
    ...(p.midias.usar ? [nomeMidias(p.midias) + (p.midias.n > 1 ? economicas : economicas.slice(0, -1))] : []),
    ...(tem('trilha') ? ['trilha'] : []),
    ...(tem('miniatura') ? ['miniatura'] : []),
    ...(tem('voz') && p.audio.voz === 'sempre' ? ['voz limpa'] : []),
  ])
}
const igual = (a: number | null, b: number) => a != null && Math.abs(a - b) < 1e-6
const autorizar = (limite: number | null) => useCaixa.setState({ limite })

/** A pergunta que não é da IA: quanto ela pode gastar neste vídeo (a conversa já entra na conta). */
function Valor({ plano, v, ref }: { plano: PlanoEdicao; v: ContaVideo; ref: Ref<HTMLDivElement> }) {
  const { limite, gasto } = useCaixa()
  const moeda = useMoeda()
  const lista = useMemo(() => niveis(plano, v, (usd) => moeda.redondo(usd + gasto)), [plano, v, moeda, gasto])
  const livre = limite != null && !lista.some((n) => igual(limite, n.usd))
  const [outro, setOutro] = useState(() => (livre ? (limite * moeda.porDolar).toFixed(moeda.admin ? 2 : 0).replace('.', ',') : ''))
  /** O que a pessoa ainda tem, com o que a conversa já usou. */
  const teto = moeda.saldo + gasto
  const escrever = (x: string) => {
    setOutro(x)
    const n = Number(x.replace(',', '.'))
    autorizar(n > 0 ? Math.min(n / moeda.porDolar, teto) : null)
  }
  if (!(moeda.porDolar > 0))
    return (
      <Pergunta titulo="Não deu para ler o seu saldo de créditos">
        <button type="button" className="mebt" onClick={() => void recarregarCreditosIA()}>
          Tentar de novo
        </button>
      </Pergunta>
    )
  if (!lista.length) return null
  const falta = !moeda.admin && lista.some((n) => n.usd > teto)
  return (
    <Pergunta titulo={moeda.admin ? 'Quanto a IA pode gastar neste vídeo?' : 'Quantos créditos a IA pode gastar neste vídeo?'} sub={gasto > 0 ? 'Já com ' + moeda.txt(gasto) + ' da conversa' : ''}>
      <div ref={ref} className={'chniveis' + (limite == null ? ' pede' : '')} role="radiogroup" aria-label="Valor autorizado">
        {lista.map((n) => (
          <button key={n.id} type="button" role="radio" aria-checked={igual(limite, n.usd)} disabled={n.usd > teto + 1e-9} title={maiuscula(oQueEntra(encaixar(plano, v, n.usd - gasto), v))} onClick={() => (setOutro(''), autorizar(n.usd))}>
            <small>{NIVEL[n.id]}</small>
            <b>{moeda.num(n.usd)}</b>
          </button>
        ))}
        <label className={livre ? 'on' : ''}>
          <small>Outro valor</small>
          <span>
            {moeda.admin && 'R$'}
            <input type="text" inputMode="decimal" size={5} maxLength={7} aria-label={'Outro valor, em ' + (moeda.admin ? 'reais' : 'créditos')} placeholder={moeda.admin ? '0,00' : '0'} value={outro} onChange={(e) => escrever(e.target.value.replace(/[^\d,.]/g, ''))} />
          </span>
        </label>
      </div>
      {falta && (
        <p>
          Você tem {moeda.txt(moeda.saldo)}. <Link to="/assinatura">Ver planos</Link>
        </p>
      )}
    </Pergunta>
  )
}
const Pergunta = ({ titulo, sub, children }: { titulo: string; sub?: string; children: ReactNode }) => (
  <div className="esvalor">
    <header>
      <b>{titulo}</b>
      {sub && <small>{sub}</small>}
    </header>
    {children}
  </div>
)

function PeEditar({ plano, v, linhas, encaixe }: { plano: PlanoEdicao; v: ContaVideo; linhas: LinhaPlano[]; encaixe: Encaixe | null }) {
  const pensando = useConversa((s) => s.pensando)
  const limite = useCaixa((s) => s.limite)
  const total = custoTotal(plano, v)
  // (tudo o que falta neste vídeo é feito no computador)
  const gratis = !total.max
  const pode = gratis || limite == null || !!encaixe?.cabe
  const valor = useRef<HTMLDivElement>(null)
  /** Ainda sem o valor: o botão mostra onde escolher. */
  const pedirValor = () => {
    const el = valor.current
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) el?.animate({ transform: [0, -6, 5, -3, 0].map((x) => 'translateX(' + x + 'px)') }, { duration: 380, easing: 'ease-out' })
    el?.querySelector<HTMLElement>('button:not(:disabled), input')?.focus({ focusVisible: true } as FocusOptions)
  }
  return (
    <footer className="espe">
      {!gratis && <Valor plano={plano} v={v} ref={valor} />}
      <div className="vzacao">
        <BotaoIA
          pct={null}
          off={!pode || pensando}
          aoClicar={() => {
            if (limite == null) {
              if (!gratis) return pedirValor()
              autorizar(useCaixa.getState().gasto)
            }
            void editar()
          }}
        >
          Editar meu vídeo
        </BotaoIA>
        {encaixe && !encaixe.cabe ? <small className="aviso">Este valor não cobre nem a transcrição</small> : <CustoEstimado est={somar(...linhas.map((l) => ({ nome: l.n, usd: l.custo.usd })))} rotulo="Custo estimado" />}
      </div>
    </footer>
  )
}

function PeEditado({ mudou }: { mudou: ReturnType<typeof ajustesDe> }) {
  const pensando = useConversa((s) => s.pensando)
  const custo = somaCustos(...mudou.map((a) => a.custo))
  if (!mudou.length)
    return (
      <footer className="espe feito">
        <Completar />
        <BotaoLocal d={IC_TOCA} pct={null} aoClicar={assistir}>
          Assistir ao vídeo
        </BotaoLocal>
      </footer>
    )
  const txt = mudou.length > 1 ? 'Aplicar ' + mudou.length + ' mudanças' : 'Aplicar a mudança'
  const ir = () => void aplicar()
  return (
    <footer className="espe feito">
      <div className="vzacao">
        {custo.max > 0 ? (
          <BotaoIA pct={null} off={pensando} aoClicar={ir}>
            {txt}
          </BotaoIA>
        ) : (
          <BotaoLocal d={IC_CERTO} pct={null} off={pensando} aoClicar={ir}>
            {txt}
          </BotaoLocal>
        )}
        <CustoEstimado est={somar(...mudou.map((a) => ({ nome: NOME_PASSO[a.k], usd: a.custo.usd })))} rotulo="Custo estimado" />
      </div>
    </footer>
  )
}
