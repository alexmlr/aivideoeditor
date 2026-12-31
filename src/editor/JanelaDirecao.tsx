// "Crie o template" → a direção: o que a pessoa escolhe sobre o template que a Zivo IA vai criar. Cada opção aparece desenhada pelo motor dos
// motions, com o que ela já escolheu, e à direita a prévia junta tudo. Nada é obrigatório: o que fica vazio a IA decide pela referência.
import { Questao } from './Questao'
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  ANIMACOES_DIR, CANTOS_DIR, ELEMENTOS_DIR, ENERGIAS_DIR, ENFASES_DIR, escolhidoEm, ESTILOS_DIR, FUNDOS_DIR, kitDaDirecao, LETRAS_DIR, PARTES_REF, quantasEscolhas, SECOES_DIR, SEM_DIRECAO, semEscolha, SONS_DIR, TEXTURAS_DIR,
  type DirecaoKit, type ParteRef, type SecaoDir,
} from '../core/direcaoKit'
import { emTres, KITS, tresVivas, type Esquema, type FichaKit } from '../core/kits'
import { MO_TPL, type Campos, type TplId } from '../core/motion'
import { aoCancelar } from './aoCancelar'
import { BotaoFechar } from './BotaoFechar'
import { Traco } from './ControleVoz'
import { coresDasRefs, dirigir, limparDirecao, useCriacao } from './criacaoKit'
import { Paletas } from './EscolhasEdicao'
import { carregarFonte, fonteMo, pesoPerto } from './fontesMo'
import { IconeIA } from './IconeIA'
import { IC_CERTO } from './iconesEdicao'
import { IconeVidro, type IdVidro } from './IconesVidro'
import { CapaKit, MiniTipo, useKitPronto, useVitrine } from './MiniMotion'
import { IC_TOCAR } from './MeusProjetos'
import { carregarKit } from './motionDesenho'
import { quadroAgora } from './motionEstado'
import { moSomOnda, moSomParar, moSomTocar } from './motionSom'
import { Campo, Selo } from './PecasEscolha'
import { Escolha } from './PecasMeio'
import { SeletorCores } from './SeletorCores'
import './escolhasEdicao.css'
import './criarTemplate.css'

export type ParteDir = SecaoDir | 'referencia'
const PERGUNTA: Record<ParteDir, string> = {
  referencia: 'O que a Zivo IA tira da sua referência?',
  estilo: 'Com que cara ele fica?',
  animacao: 'Como as coisas entram na tela?',
  letras: 'Que letra combina com você?',
  cores: 'Quais são as suas cores?',
  fundo: 'O que vai atrás dos textos?',
  detalhes: 'Como uma palavra se destaca?',
  sons: 'Que sons os motions fazem?',
}
/** O que cada parte muda no template. */
const EXPLICA: Record<ParteDir, string> = {
  referencia: 'Marque o que ela deve copiar da sua arte. O resto ela cria combinando.',
  estilo: 'É a personalidade do template: a mesma informação fica séria, divertida ou elegante.',
  animacao: 'O movimento com que cada texto e cada placa aparecem e vão embora.',
  letras: 'A fonte de todos os textos: títulos, nomes e números.',
  cores: 'As três vestem todos os motions do template. Clique em cada uma para ver o que ela pinta.',
  fundo: 'A placa que separa o texto da imagem, para ele ser lido em qualquer cena.',
  detalhes: 'O jeito de a palavra mais importante chamar a atenção.',
  sons: 'O som curto que acompanha cada entrada e cada saída.',
}
const LIVRE = { id: '' as const, n: 'A Zivo IA decide', ia: true, peso: 1.4 }

/** As cores da referência, sempre a mesma lista enquanto ela não muda. */
function useCoresRef(): string[] {
  const refs = useCriacao((s) => s.refs)
  return useMemo(() => coresDasRefs(refs), [refs])
}
/** O template de cada opção de um campo, com o resto das escolhas dela. Só refaz quando o resto muda. */
function useKitsDe(campo: keyof DirecaoKit, ids: readonly string[], base?: (d: DirecaoKit) => DirecaoKit): Map<string, FichaKit> {
  const dir = useCriacao((s) => s.dir)
  const cores = useCoresRef()
  const resto = JSON.stringify({ ...(base ? base(dir) : dir), [campo]: '' })
  return useMemo(() => new Map(ids.map((id) => [id, { ...kitDaDirecao({ ...(JSON.parse(resto) as DirecaoKit), [campo]: id }, cores), id: 'previa-' + id }])), [resto, cores, campo, ids])
}

/** A altura dos desenhos, para 320 de largura: eles ocupam todo o espaço que o cartão dá. */
const Alto = createContext(200)
function Desenho({ kit, tpl, campos, noMeio }: { kit: FichaKit; tpl: TplId; campos?: Campos; noMeio?: number }) {
  return <MiniTipo kit={kit} tpl={tpl} campos={campos} pronto={useKitPronto(kit)} larg={320} alto={useContext(Alto)} noMeio={noMeio} direto />
}
interface PropsOpcao {
  id: string
  n: string
  d?: string
  atual: string
  escolher: (id: string) => void
  children: ReactNode
}
/** Um cartão: o desenho dela e o nome. */
const Opcao = ({ id, n, d, atual, escolher, children }: PropsOpcao) => (
  <button type="button" className="esc" aria-pressed={atual === id} title={d} onClick={() => escolher(id)}>
    <span className="djc">
      <span className="djv">{children}</span>
      <span className="djn">
        <b>{n}</b>
        {d && <small>{d}</small>}
      </span>
    </span>
    <Selo v={id} />
  </button>
)
/** Uma grade em que as miniaturas se apresentam uma de cada vez. Os cartões são todos iguais: o espaço do primeiro vale para os outros. */
function Grade({ classe, children }: { classe: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [alto, setAlto] = useState(200)
  useVitrine(ref, 2600)
  useLayoutEffect(() => {
    const el = ref.current?.querySelector('.djv')
    if (!el) return
    // (de 10 em 10: mudando o tamanho da janela, os desenhos não são refeitos a cada ponto)
    const medir = () => void (el.clientWidth && el.clientHeight && setAlto(Math.round((32 * el.clientHeight) / el.clientWidth) * 10))
    medir()
    const v = new ResizeObserver(medir)
    v.observe(el)
    return () => v.disconnect()
  }, [])
  return (
    <Alto value={alto}>
      <div ref={ref} className={'esgrade dj-' + classe}>
        {children}
      </div>
    </Alto>
  )
}

// ---------- as partes ----------

interface PropsParte {
  dir: DirecaoKit
  /** Marca ou, se já estava marcada, devolve à IA. */
  por: <K extends keyof DirecaoKit>(campo: K, v: DirecaoKit[K]) => void
}

const ICONE_PARTE: Record<ParteRef, IdVidro> = { cores: 'cores', letras: 'letras', formas: 'detalhes', texturas: 'fundo', clima: 'estilo' }
const NOTA_PARTE: Record<ParteRef, string> = { cores: 'A paleta', letras: 'O jeito delas', formas: 'Os elementos gráficos', texturas: 'Papel, grão, trama', clima: 'A sensação' }
function Referencia({ dir }: PropsParte) {
  const refs = useCriacao((s) => s.refs)
  const cores = useCoresRef()
  // (nada marcado = tudo; tirar uma de "tudo" deixa as outras)
  const vale = (p: ParteRef) => !dir.copiar.length || dir.copiar.includes(p)
  const virar = (p: ParteRef) => {
    const n = PARTES_REF.map((x) => x.id).filter((x) => (x === p ? !vale(p) : vale(x)))
    if (n.length) dirigir({ copiar: n.length === PARTES_REF.length ? [] : n })
  }
  return (
    <div className="djref">
      <div className="djfotos" style={{ '--n': refs.length } as CSSProperties}>
        {refs.map((r) => (
          <img key={r.id} src={r.capa} alt={r.nome} title={r.nome} draggable={false} />
        ))}
      </div>
      <div className="esgrade dj-partes" role="group" aria-label="O que copiar">
        {PARTES_REF.map((p) => (
          <button key={p.id} type="button" className="esc" aria-pressed={vale(p.id)} title={vale(p.id) ? 'Clique para não copiar' : 'Clique para copiar'} onClick={() => virar(p.id)}>
            <IconeVidro k={ICONE_PARTE[p.id]} />
            <b>{p.n}</b>
            {p.id === 'cores' && cores.length > 0 ? (
              <span className="ctcores" aria-hidden="true">
                {cores.slice(0, 5).map((c) => (
                  <i key={c} style={{ '--c': c } as CSSProperties} />
                ))}
              </span>
            ) : (
              <small>{NOTA_PARTE[p.id]}</small>
            )}
            <Selo v={p.id} />
          </button>
        ))}
      </div>
    </div>
  )
}

const IDS_ESTILO = ESTILOS_DIR.map((e) => e.id)
/** Traz as fontes dos estilos quando o mouse chega perto do botão: a janela já abre desenhada. */
let aquecida = false
export function aquecerEstilos() {
  if (aquecida) return
  aquecida = true
  for (const id of IDS_ESTILO) void carregarKit(kitDaDirecao({ ...SEM_DIRECAO, estilo: id }, []))
}
function Estilo({ dir, por }: PropsParte) {
  // (cada estilo como ele é, só com as cores dela)
  const kits = useKitsDe('estilo', IDS_ESTILO, (d) => ({ ...SEM_DIRECAO, copiar: d.copiar, cores: d.cores, luz: d.luz }))
  return (
    <Grade classe="estilo">
      {ESTILOS_DIR.map((e) => (
        <Opcao key={e.id} id={e.id} n={e.n} d={e.d} atual={dir.estilo} escolher={(id) => por('estilo', id)}>
          <Desenho kit={kits.get(e.id)!} tpl="tt" />
        </Opcao>
      ))}
    </Grade>
  )
}

const IDS_ANIM = ANIMACOES_DIR.map((a) => a.id)
/** O nome de cada uma, parado no meio da chegada dela. */
const TEXTO_ANIM = new Map(ANIMACOES_DIR.map((a): [string, Campos] => [a.id, { rotulo: '', titulo: a.n }]))
function Animacao({ dir, por }: PropsParte) {
  const kits = useKitsDe('anim', IDS_ANIM)
  return (
    <Grade classe="anim">
      {ANIMACOES_DIR.map((a) => (
        <Opcao key={a.id} id={a.id} n={a.n} d={a.d} atual={dir.anim} escolher={(id) => por('anim', id)}>
          <Desenho kit={kits.get(a.id)!} tpl="tt" campos={TEXTO_ANIM.get(a.id)} noMeio={0.42} />
        </Opcao>
      ))}
    </Grade>
  )
}

/** A palavra só aparece quando a fonte dela chega: não troca de letra na frente da pessoa. */
function Letra({ fonte, peso }: { fonte: string; peso: number }) {
  const [veio, setVeio] = useState(false)
  const f = fonteMo(fonte)
  const p = pesoPerto(f, peso)
  useEffect(() => {
    let vivo = true
    void carregarFonte(f, p).then(() => vivo && setVeio(true))
    return () => {
      vivo = false
    }
  }, [f, p])
  return (
    <i className={veio ? undefined : 'vem'} style={{ fontFamily: '"' + f.fam + '",sans-serif', fontWeight: p }}>
      Título
    </i>
  )
}
/** A mesma palavra em três fontes de cada jeito. */
function Letras({ dir, por }: PropsParte) {
  return (
    <div className="esgrade dj-letras">
      {LETRAS_DIR.map((l) => (
        <button key={l.id} type="button" className="esc" aria-pressed={dir.letra === l.id} onClick={() => por('letra', l.id)}>
          <span className="djabc" aria-hidden="true">
            {l.fontes.slice(0, 3).map((f) => (
              <Letra key={f} fonte={f} peso={l.peso ? (l.peso[0] < 400 ? l.peso[0] + 100 : l.peso[1] - 100) : 500} />
            ))}
          </span>
          <span className="djn">
            <b>{l.n}</b>
            <small>{l.d}</small>
          </span>
          <Selo v={l.id} />
        </button>
      ))}
    </div>
  )
}

function CoresDir({ dir, por, previa }: PropsParte & { previa: FichaKit }) {
  const ref = useCoresRef()
  const base = ref.length > 1 ? emTres([ref[0], ref[1], ref[2]]) : tresVivas(previa.cores)
  const atual = dir.cores?.join(' ') ?? ''
  return (
    <div className="escoresgal">
      <SeletorCores cores={dir.cores} base={base} mudar={(cores) => dirigir({ cores })} />
      <Paletas atual={atual} escolher={(v) => por('cores', v === atual ? null : (v.split(' ') as Esquema))} />
    </div>
  )
}

const IDS_FUNDO = FUNDOS_DIR.map((f) => f.id)
function Fundo({ dir, por }: PropsParte) {
  const kits = useKitsDe('fundo', IDS_FUNDO)
  return (
    <Grade classe="fundo">
      {FUNDOS_DIR.map((f) => (
        <Opcao key={f.id} id={f.id} n={f.n} d={f.d} atual={dir.fundo} escolher={(id) => por('fundo', id)}>
          <Desenho kit={kits.get(f.id)!} tpl="cx" />
        </Opcao>
      ))}
    </Grade>
  )
}

const IDS_ENFASE = ENFASES_DIR.map((e) => e.id)
const FRASE: Campos = { texto: 'É isso que importa', destaque: 'importa' }
function Detalhes({ dir, por }: PropsParte) {
  const kits = useKitsDe('enfase', IDS_ENFASE)
  return (
    <Grade classe="enfase">
      {ENFASES_DIR.map((e) => (
        <Opcao key={e.id} id={e.id} n={e.n} atual={dir.enfase} escolher={(id) => por('enfase', id)}>
          <Desenho kit={kits.get(e.id)!} tpl="hl" campos={FRASE} />
        </Opcao>
      ))}
    </Grade>
  )
}

/** O motion que apresenta um conjunto de sons: uma lista, que tem a entrada, os itens e a batida. */
const motionDoSom = (kit: FichaKit, som: FichaKit['som']) => ({ tpl: 'ls' as const, campos: MO_TPL.ls.demo, dur: MO_TPL.ls.dur, kit: { ...kit, som } })
/** O que a onda mostra (s) e em quantos traços. */
const TEMPO_ONDA = 1.6
const TRACOS_ONDA = 30
const ondas = new Map<string, string>()
/** A onda de verdade de cada conjunto: o som que o clique toca, desenhado uma vez só. */
function useOndas(): ReadonlyMap<string, string> {
  const [, refazer] = useState(0)
  useEffect(() => {
    let vivo = true
    void (async () => {
      for (const { id } of SONS_DIR) {
        if (!vivo) return
        if (ondas.has(id)) continue
        const hs = await moSomOnda(motionDoSom(KITS[0], id), quadroAgora(), TRACOS_ONDA, TEMPO_ONDA).catch(() => [])
        ondas.set(id, hs.map((h, i) => 'M' + (3 + i * 6) + ' ' + (18.8 - h * 16).toFixed(1) + 'V' + (21.2 + h * 16).toFixed(1)).join(''))
        if (vivo) refazer((n) => n + 1)
      }
    })()
    return () => {
      vivo = false
    }
  }, [])
  return ondas
}
/** Um clique toca e marca; na marcada, o clique toca de novo. */
function Sons({ dir, previa }: PropsParte & { previa: FichaKit }) {
  const desenho = useOndas()
  const [toca, setToca] = useState('')
  useEffect(() => {
    if (!toca) return
    const t = setTimeout(() => setToca(''), TEMPO_ONDA * 1000)
    return () => clearTimeout(t)
  }, [toca])
  useEffect(() => () => moSomParar('direcao'), [])
  return (
    <div className="esgrade dj-sons">
      {SONS_DIR.map((s) => (
        <button
          key={s.id}
          type="button"
          className={'esc' + (toca === s.id ? ' toca' : '')}
          aria-pressed={dir.som === s.id}
          title="Ouvir e escolher"
          onClick={() => {
            dirigir({ som: s.id })
            setToca(s.id)
            moSomTocar('direcao', motionDoSom(previa, s.id), 0, true, quadroAgora())
          }}
        >
          <span className="djonda" aria-hidden="true">
            {desenho.has(s.id) &&
              [0, 1].map((k) => (
                <svg key={k} viewBox="0 0 180 40" preserveAspectRatio="none">
                  <path d={desenho.get(s.id)} vectorEffect="non-scaling-stroke" />
                </svg>
              ))}
          </span>
          <span className="djsom">
            <i aria-hidden="true">
              <Traco d={IC_TOCAR} />
            </i>
            <b>{s.n}</b>
          </span>
          <Selo v={s.id} />
        </button>
      ))}
    </div>
  )
}

/** O que mais dá para dizer em cada parte. */
function Barra({ parte, dir }: { parte: ParteDir; dir: DirecaoKit }) {
  if (parte === 'referencia')
    return (
      <Campo nome="Quão parecido">
        <Escolha
          rotulo="Quão parecido com a referência"
          atual={dir.fiel}
          escolher={(fiel) => dirigir({ fiel })}
          opcoes={[LIVRE, { id: 'igual', n: 'Bem parecido', dica: 'Quem conhece a peça reconhece na hora' }, { id: 'livre', n: 'Só a ideia', dica: 'A Zivo IA se inspira nela e cria o resto' }]}
        />
      </Campo>
    )
  if (parte === 'animacao')
    return (
      <>
        <Campo nome="Energia">
          <Escolha rotulo="Energia" atual={dir.energia} escolher={(energia) => dirigir({ energia })} opcoes={[LIVRE, ...ENERGIAS_DIR.map(({ id, n }) => ({ id: id as string, n }))]} />
        </Campo>
        <Campo nome="Movimento">
          <Escolha
            rotulo="Movimento"
            atual={dir.quadros}
            escolher={(quadros) => dirigir({ quadros })}
            opcoes={[LIVRE, { id: 'liso', n: 'Liso' }, { id: 'mao', n: 'À mão', dica: 'Quadro a quadro, como animação feita à mão' }]}
          />
        </Campo>
      </>
    )
  if (parte === 'letras')
    return (
      <Campo nome="Títulos">
        <Escolha rotulo="Títulos em maiúsculas" atual={dir.caixa} escolher={(caixa) => dirigir({ caixa })} opcoes={[LIVRE, { id: 'alta', n: 'MAIÚSCULAS' }, { id: 'normal', n: 'Normais' }]} />
      </Campo>
    )
  if (parte === 'cores')
    return (
      <Campo nome="Fundo dos textos">
        <Escolha
          rotulo="Fundo dos textos"
          atual={dir.luz}
          escolher={(luz) => dirigir({ luz })}
          opcoes={[LIVRE, { id: 'claro', n: 'Claro' }, { id: 'escuro', n: 'Escuro' }, { id: 'cor', n: 'Colorido' }]}
        />
      </Campo>
    )
  if (parte === 'fundo')
    return (
      <>
        <Campo nome="Cantos">
          <Escolha rotulo="Cantos" atual={dir.cantos} escolher={(cantos) => dirigir({ cantos })} opcoes={[LIVRE, ...CANTOS_DIR.map(({ id, n }) => ({ id: id as string, n }))]} />
        </Campo>
        <Campo nome="Textura">
          <span className="djtex" role="radiogroup" aria-label="Textura">
            {[{ id: '', n: 'A Zivo IA decide' }, ...TEXTURAS_DIR].map((t) => (
              <button key={t.id} type="button" role="radio" aria-checked={dir.textura === t.id} onClick={() => dirigir({ textura: t.id })}>
                {t.n}
              </button>
            ))}
          </span>
        </Campo>
      </>
    )
  if (parte === 'detalhes')
    return (
      <Campo nome="Elementos">
        <Escolha
          rotulo="Elementos gráficos"
          atual={dir.elementos}
          escolher={(elementos) => dirigir({ elementos })}
          opcoes={[LIVRE, ...ELEMENTOS_DIR.map(({ id, n }) => ({ id: id as string, n: id === 'nao' ? 'Nenhum' : n }))]}
        />
      </Campo>
    )
  return null
}

// ---------- a janela ----------

/** Os tipos que ficam embaixo da prévia (os últimos, só quando há altura: criarTemplate.css). */
const JUNTO: TplId[] = ['nb', 'ls', 'let', 'nc', 'gb', 'qt', 'cx', 'en']

export function JanelaDirecao({ abrirEm, fechar }: { abrirEm: ParteDir; fechar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const dir = useCriacao((s) => s.dir)
  const temRef = useCriacao((s) => s.refs.length > 0)
  const cores = useCoresRef()
  const [aberta, setAberta] = useState<ParteDir>(abrirEm)
  const parte = aberta === 'referencia' && !temRef ? 'estilo' : aberta
  // (um id novo a cada mudança: a prévia se apresenta de novo)
  const vez = useRef(0)
  const previa = useMemo(() => ({ ...kitDaDirecao(dir, cores), id: 'previa-' + ++vez.current }), [dir, cores])
  const pronto = useKitPronto(previa)
  useLayoutEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal()
  }, [])
  const abas: { id: ParteDir; n: string; v: string }[] = [
    ...(temRef ? [{ id: 'referencia' as const, n: 'Referência', v: [escolhaCopiar(dir), dir.fiel && (dir.fiel === 'igual' ? 'Bem parecido' : 'Só a ideia')].filter(Boolean).join(' · ') }] : []),
    ...SECOES_DIR.map((s) => ({ id: s.id, n: s.n, v: escolhidoEm(s.id, dir) })),
  ]
  const v = abas.find((a) => a.id === parte)!.v
  const por: PropsParte['por'] = (campo, x) => dirigir({ [campo]: dir[campo] === x ? SEM_DIRECAO[campo] : x })
  const soltar = () => dirigir(parte === 'referencia' ? { copiar: [], fiel: '' } : semEscolha(parte))
  const p = { dir, por }
  const n = quantasEscolhas(dir) + (temRef && (dir.copiar.length || dir.fiel) ? 1 : 0)
  return createPortal(
    <dialog
      ref={ref}
      className="trfoco rotfoco"
      aria-label="Direção do template"
      onCancel={aoCancelar(fechar)}
      // (os atalhos do editor ficam quietos enquanto ela está aberta)
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => e.target === e.currentTarget && fechar()}
    >
      <div className="trjan rotjan djjan pr-api">
        <header className="trtopo">
          <span className="blic" aria-hidden="true">
            <IconeIA />
          </span>
          <div>
            <b>Direção do template</b>
            <span>Escolha só o que faz diferença para você. O resto a Zivo IA decide{temRef ? ' pela sua referência' : ''}.</span>
          </div>
          <BotaoFechar aoClicar={fechar} />
        </header>
        <div className="djcorpo">
          <div className="esabas djabas" role="tablist" aria-label="Partes da direção" style={{ '--n': abas.length, '--i': abas.findIndex((a) => a.id === parte) } as CSSProperties}>
            {abas.map((a) => (
              <button key={a.id} type="button" role="tab" aria-selected={a.id === parte} className={a.v ? 'tem' : ''} title={a.v || semNada(a.id)} onClick={() => setAberta(a.id)}>
                <i>
                  <IconeVidro k={a.id} />
                  {a.v && <Traco d={IC_CERTO} />}
                </i>
                <span>
                  <b>{a.n}</b>
                  {a.v || a.id === 'referencia' ? <small>{a.v || semNada(a.id)}</small> : <small className="livre"><IconeIA />Zivo IA</small>}
                </span>
              </button>
            ))}
          </div>
          <div className={'esgal djgal ' + parte}>
            <Questao ico={parte} acima={'Pergunta ' + (abas.findIndex((a) => a.id === parte) + 1) + ' de ' + abas.length + ' · opcional'} pergunta={PERGUNTA[parte]} explica={EXPLICA[parte]}>
              <button type="button" className="espil ia" aria-pressed={!v} onClick={soltar}>
                <IconeIA />
                {parte === 'referencia' ? 'Tirar tudo dela' : 'A Zivo IA decide'}
              </button>
            </Questao>
            <div className="esrol" key={parte}>
              {parte === 'referencia' && <Referencia {...p} />}
              {parte === 'estilo' && <Estilo {...p} />}
              {parte === 'animacao' && <Animacao {...p} />}
              {parte === 'letras' && <Letras {...p} />}
              {parte === 'cores' && <CoresDir {...p} previa={previa} />}
              {parte === 'fundo' && <Fundo {...p} />}
              {parte === 'detalhes' && <Detalhes {...p} />}
              {parte === 'sons' && <Sons {...p} previa={previa} />}
            </div>
            <footer className="esbarra">
              <Barra parte={parte} dir={dir} />
            </footer>
          </div>
          <aside className="djlado" aria-label="Prévia das escolhas">
            <div className="djpalco">
              <CapaKit kit={previa} viva />
              <em>Exemplo</em>
            </div>
            <div className="djmini">
              {JUNTO.map((t) => (
                <MiniTipo key={t} kit={previa} tpl={t} pronto={pronto} larg={240} alto={150} direto />
              ))}
            </div>
            <p>Uma amostra das suas escolhas. O seu template nasce {temRef ? 'da sua referência' : 'do que você contar'} e pode ficar bem diferente.</p>
            <footer>
              <button type="button" className="mebt" disabled={!n} onClick={() => (limparDirecao(), setAberta(temRef ? parte : parte === 'referencia' ? 'estilo' : parte))}>
                Limpar tudo
              </button>
              <button type="button" className="vzgrad" onClick={fechar}>
                <Traco d={IC_CERTO} />
                <span>Pronto</span>
              </button>
            </footer>
          </aside>
        </div>
      </div>
    </dialog>,
    document.body,
  )
}
const semNada = (p: ParteDir) => (p === 'referencia' ? 'Copia tudo' : 'A Zivo IA decide')
const escolhaCopiar = (d: DirecaoKit) => (d.copiar.length ? PARTES_REF.filter((p) => d.copiar.includes(p.id)).map((p) => p.n).join(', ') : '')
