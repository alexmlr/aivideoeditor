// "Editar o vídeo todo com Zivo IA": as galerias em que a pessoa escolhe a cara do vídeo (o tipo, as cores, a trilha, o template dos motions, as
// legendas e as mídias). Antes do plano, o que ficar vazio a IA decide ou copia do modelo; depois dele, os mesmos cartões trocam uma parte
// (daIA = o que ela escolheu). O catálogo e o que cada escolha quer dizer estão no escolhasIA.ts.
import { useEffect, useMemo, useRef, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { create } from 'zustand'
import { MAX_MIDIAS, MODELO, NAO, origemDe, type Escolhas } from '../core/edicaoIA'
import { KIT_PADRAO, tresVivas, type TresCores } from '../core/kits'
import { Traco } from './ControleVoz'
import { ABAS, abaDe, caraClima, escolhido, legendaDoVideo, LUGARES, marcado, marcar, PALETAS, RITMOS, SEM_MIDIAS, tipoVideo, TIPOS_VIDEO, type AbaEscolha } from './escolhasIA'
import { exemploDe } from './exemplos'
import { Cartoes as CartoesKits, FiltroKits } from './GaleriaTemplates'
import { IconeIA } from './IconeIA'
import { IC_CERTO } from './iconesEdicao'
import { coresVidro, IconeVidro, type IdVidro } from './IconesVidro'
import { resolverKit, useFiltroKits, useKits, useKitsFiltrados } from './kits'
import { ESTILOS_LEG, LEG_PADRAO, type CfgLeg } from './legendas'
import { DemoLeg, useRelogioLeg } from './LegendasAnimadas'
import { BarraMinhas, MidiasEdicao, useParteMidias } from './MidiasEdicao'
import { useVertical } from './MiniMotion'
import { OndaClima } from './OndaClima'
import { Campo, Selo, type Cartoes } from './PecasEscolha'
import { Escolha } from './PecasMeio'
import { QuestaoExemplo } from './Questao'
import { SeletorCores } from './SeletorCores'
import { CLIMAS } from './sonsIA'
import { useEditor } from './store'
import { IC_VIDEO, useCoresModelo } from './VideosEdicao'
import { useVideoModelo } from './videoModelo'
import './escolhasEdicao.css'

const IC_VOLTA = 'M14.5 6L8.5 12l6 6'
const IC_NOTA = 'M9 17.5V6.2l10-2v11.3M9 17.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 15.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z'

// ---------- ver antes de clicar ----------

/** O cartão com o mouse em cima: a demonstração mostra como ele ficaria. */
export const useEspia = create<{ x: Partial<Escolhas> | null }>(() => ({ x: null }))
let espera = 0
/** (só depois de parar um instante em cima dele: passar por vários não pisca a demonstração) */
export function espiar(x: Partial<Escolhas> | null) {
  clearTimeout(espera)
  espera = window.setTimeout(() => useEspia.setState({ x }), x ? 150 : 200)
}
const largarEspia = () => {
  clearTimeout(espera)
  useEspia.setState({ x: null })
}

// ---------- as abas ----------

export function AbasEscolha({ e, aba, abrir }: { e: Escolhas; aba: AbaEscolha; abrir: (a: AbaEscolha) => void }) {
  return (
    <div className="esabas" role="tablist" aria-label="O que escolher" style={{ '--n': ABAS.length, '--i': ABAS.findIndex((a) => a.id === aba) } as CSSProperties}>
      {ABAS.map((a) => {
        const v = escolhido(a.id, e)
        return (
          <button key={a.id} type="button" role="tab" aria-selected={a.id === aba} className={v ? 'tem' : ''} title={a.pergunta} onClick={() => abrir(a.id)}>
            <i>
              <IconeVidro k={a.id as IdVidro} />
              {v && <Traco d={IC_CERTO} />}
            </i>
            <span>
              <b>{a.n}</b>
              {v ? <small>{v}</small> : <small className="livre"><IconeIA />Zivo IA</small>}
            </span>
          </button>
        )
      })}
    </div>
  )
}

// ---------- uma galeria ----------

/** No passo do modelo, o que não está definido é copiado dele ou fica com a IA. */
export interface DoModelo {
  copia: boolean
  /** Copiar dele (true) ou deixar com a IA. so = é a última parte que ainda vem dele. */
  copiar: (on: boolean) => void
  so: boolean
  capa: string
  /** As cores dele, quando são elas que valem. */
  cores: Escolhas['cores']
}
interface Props {
  aba: AbaEscolha
  e: Escolhas
  mudar: (x: Partial<Escolhas>) => void
  /** O caminho de volta: para o plano ou para o passo do modelo. */
  voltar?: () => void
  modelo?: DoModelo
  /** Com o plano pronto: o que a IA tinha escolhido e quantas mídias ele pede. */
  daIA?: Escolhas
  quantas?: { n: number; mudar: (n: number) => void }
  /** No fim da barra de baixo. */
  children?: ReactNode
}
export function Galeria({ aba, e, mudar, voltar, modelo, daIA, quantas, children }: Props) {
  const { campo, pergunta, explica, sem } = abaDe(aba)
  const atual = marcado(campo, e)
  const temModelo = useVideoModelo((s) => !!s.arq)
  const [m1, m2, m3] = useCoresModelo()
  // (antes do plano, clicar no que já está marcado devolve a escolha à IA ou ao modelo)
  const escolher = (v: string) => mudar(marcar(campo, v === atual && !daIA ? '' : v))
  // (as mídias têm mais de um campo: nenhum deles pode estar escolhido)
  const livre = aba === 'midias' ? !origemDe(e) : !atual
  const soltar = () => mudar(aba === 'midias' ? SEM_MIDIAS : marcar(campo, ''))
  const volta = modelo ? 'Voltar ao modelo' : 'Voltar ao plano'
  // o exemplo é o do cartão com o mouse em cima, ou o do escolhido
  const espia = useEspia((s) => s.x)
  const tipo = espia?.tipo ?? e.tipo
  const cores = espia?.cores ?? e.cores
  const exemplo = useMemo(() => exemploDe(aba, tipo, cores), [aba, tipo, cores])
  const doTipo = aba === 'estilo' ? tipoVideo(tipo)?.n : ''
  const rol = useRef<HTMLDivElement>(null)
  // o escolhido, à vista
  useEffect(() => {
    const r = rol.current
    const on = r?.querySelector<HTMLElement>('[data-v][aria-pressed=true]')
    if (r && on) r.scrollTop += on.getBoundingClientRect().top - r.getBoundingClientRect().top - (r.clientHeight - on.offsetHeight) / 2
    return largarEspia
  }, [])
  const emCima = useRef('')
  const ver = (ev: PointerEvent) => {
    if (ev.pointerType === 'touch') return
    // (campo = o cartão é de outro campo da mesma aba)
    const cartao = (ev.target as Element).closest<HTMLElement>('[data-v]')
    const { v = '', campo: outro = '' } = cartao?.dataset ?? {}
    // (o cartão de deixar com a IA tem o valor vazio)
    const qual = cartao ? outro + ':' + v : ''
    if (qual === emCima.current) return
    emCima.current = qual
    espiar(cartao ? (outro ? { [outro]: v } : marcar(campo, v)) : null)
  }
  const pilula = (v: string, txt: string) => (
    <button type="button" className="espil" aria-pressed={atual === v} onClick={() => mudar({ [campo]: v })}>
      {txt}
    </button>
  )
  // (dois cliques: escolhe e volta)
  const dois = modelo && {
    onClickCapture: (ev: MouseEvent) => ev.detail > 1 && ev.stopPropagation(),
    onDoubleClick: (ev: MouseEvent) => {
      const v = (ev.target as Element).closest<HTMLElement>('[data-v]')?.dataset.v
      if (!v) return
      mudar(marcar(campo, v))
      voltar?.()
    },
  }
  return (
    <div className={'esgal ' + aba}>
      <QuestaoExemplo
        exemplo={exemplo}
        qual={doTipo || aba}
        abaixo={aba === 'estilo'}
        acima={modelo ? 'Escolha você ou copie do modelo' : daIA ? 'Trocar no plano' : 'Pergunta ' + (ABAS.findIndex((a) => a.id === aba) + 1) + ' de ' + ABAS.length + ' · opcional'}
        pergunta={pergunta}
        explica={explica}
        antes={
          voltar && (
            <button type="button" className="mekvolta" aria-label={volta} title={volta} onClick={voltar}>
              <Traco d={IC_VOLTA} />
            </button>
          )
        }
      >
        {modelo ? (
          <>
            <button type="button" className={'espil ia' + (modelo.capa ? ' capa' : '')} aria-pressed={!atual && modelo.copia} onClick={() => (mudar(marcar(campo, '')), modelo.copiar(true))}>
              {modelo.capa ? <img alt="" src={modelo.capa} draggable={false} /> : <Traco d={IC_VIDEO} />}
              Copiar do modelo
            </button>
            <button type="button" className="espil ia" aria-pressed={!atual && !modelo.copia} disabled={modelo.so} title={modelo.so ? 'Pelo menos uma parte vem do modelo' : undefined} onClick={() => (mudar(marcar(campo, '')), modelo.copiar(false))}>
              <IconeIA />A Zivo IA escolhe
            </button>
          </>
        ) : (
          <>
            {/* (no tipo de vídeo, é um dos cartões) */}
            {aba !== 'estilo' && (!daIA || aba === 'cores') && (
              <button type="button" className="espil ia" aria-pressed={livre} onClick={soltar}>
                {!daIA && <IconeIA />}
                {daIA ? 'As do template' : 'A Zivo IA escolhe'}
              </button>
            )}
            {aba === 'motions' && temModelo && pilula(MODELO, 'Com a cara do modelo')}
          </>
        )}
        {sem && pilula(NAO, sem)}
      </QuestaoExemplo>
      {aba === 'motions' && <FiltroKits />}
      <div className="esrol" ref={rol} onPointerOver={ver} onPointerLeave={() => ((emCima.current = ''), espiar(null))} {...dois}>
        {aba === 'cores' && (
          <div className="escoresgal">
            <SeletorCores cores={e.cores} base={modelo?.cores ?? (e.template === MODELO && m2 ? [m1, m2, m3] : coresDoTemplate(e.template))} mudar={(cores) => mudar({ cores })} />
            <Paletas atual={atual} escolher={escolher} />
          </div>
        )}
        {aba === 'estilo' && <Tipos atual={atual} escolher={escolher} />}
        {aba === 'trilha' && <Climas atual={atual} escolher={escolher} daIA={daIA?.trilha} />}
        {aba === 'motions' && <Templates atual={atual} escolher={escolher} daIA={daIA?.template} />}
        {aba === 'legendas' && <Legendas template={e.template} cores={e.cores ?? modelo?.cores ?? null} atual={atual} escolher={escolher} daIA={daIA?.legendas} />}
        {aba === 'midias' && <MidiasEdicao e={e} mudar={mudar} escolher={escolher} daIA={daIA} />}
      </div>
      <Barra aba={aba} e={e} mudar={mudar} modelo={modelo} plano={!!daIA} quantas={quantas}>
        {children}
      </Barra>
    </div>
  )
}

/** De onde as cores partem enquanto a pessoa não escolhe as dela: as do template que ela marcou. */
function coresDoTemplate(template: string): TresCores {
  if (!template || template === NAO || template === MODELO) return PALETAS[0].c
  return tresVivas(resolverKit(template).cores)
}

/** Cada esquema: os três tons chapados por cima da mistura deles. */
export const Paletas = ({ atual, escolher }: Cartoes) => (
  <div className="esgrade cores">
    {PALETAS.map(({ n, c }) => {
      const v = c.join(' ')
      return (
        <button key={n} type="button" className="esc" data-v={v} aria-pressed={atual === v} style={{ '--c1': c[0], '--c2': c[1], '--c3': c[2] } as CSSProperties} onClick={() => escolher(v)}>
          <span aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <b>{n}</b>
          <Selo v={v} />
        </button>
      )
    })}
  </div>
)

const Tipos = ({ atual, escolher }: Cartoes) => (
  <div className="esgrade tipos">
    {TIPOS_VIDEO.map((t) => {
      const [c1, c2] = coresVidro(t.k)
      return (
        <button key={t.id} type="button" className="esc" data-v={t.id} aria-pressed={atual === t.id} style={{ '--c1': c1, '--c2': c2 } as CSSProperties} onClick={() => escolher(t.id)}>
          <span className="estipo">
            <i>
              <IconeVidro k={t.k} />
            </i>
            <span>
              <b>{t.n}</b>
              <small>{t.d}</small>
            </span>
          </span>
          <Selo v={t.id} />
        </button>
      )
    })}
    <button type="button" className="esc daia" data-v="" aria-pressed={!atual} onClick={() => atual && escolher('')}>
      <span className="estipo">
        <i>
          <IconeVidro k="ia" />
        </i>
        <b>Quero que a Zivo IA escolha por mim</b>
      </span>
      <Selo v="" />
    </button>
  </div>
)

const Climas = ({ atual, escolher, daIA }: Cartoes) => (
  <div className="esgrade climas">
    {Object.entries(CLIMAS).map(([id, { n, d }]) => {
      const cara = caraClima(id)!
      return (
        <button key={id} type="button" className={'esc' + (atual === id ? ' toca' : '')} data-v={id} aria-pressed={atual === id} style={{ '--c1': cara.cores[0], '--c2': cara.cores[1] } as CSSProperties} onClick={() => escolher(id)}>
          <span className="estopo">
            <i>
              <Traco d={cara.d} />
            </i>
            <OndaClima clima={id} />
          </span>
          <span>
            <b>{n}</b>
            <small>{d}</small>
          </span>
          <Selo v={id} daIA={daIA} />
        </button>
      )
    })}
  </div>
)

function Templates({ atual, escolher, daIA }: Cartoes) {
  // (outro estilo ou outra busca: a lista começa de cima)
  const { grupo } = useKitsFiltrados()
  const busca = useFiltroKits((s) => s.busca.trim())
  const ref = useRef<HTMLDivElement>(null)
  const antes = useRef(grupo + busca)
  useEffect(() => {
    if (antes.current !== grupo + busca) ref.current?.parentElement?.scrollTo(0, 0)
    antes.current = grupo + busca
  }, [grupo, busca])
  return (
    <div ref={ref}>
      <CartoesKits atual={atual} escolher={escolher} selo="Escolhido" daIA={daIA} />
    </div>
  )
}

function Legendas({ template, cores, atual, escolher, daIA }: Cartoes & Pick<Escolhas, 'template' | 'cores'>) {
  const k = useRelogioLeg()
  const pe = useVertical()
  const thumb = useEditor((s) => s.fontes[0]?.thumb || null)
  const { ajustes, meus } = useKits()
  // cada estilo com a fonte e as cores que ele teria no vídeo
  const jeitos = useMemo(() => {
    const kit = resolverKit(template && template !== NAO && template !== MODELO ? template : KIT_PADRAO)
    return new Map(ESTILOS_LEG.map(({ id }): [string, CfgLeg] => [id, { ...LEG_PADRAO, ...legendaDoVideo({ estilo: id, tam: 'media', lugar: 'meio' }, cores, kit, pe) }]))
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [template, cores, pe, ajustes, meus])
  return (
    <div className="esgrade legendas">
      {ESTILOS_LEG.map((x) => (
        <button key={x.id} type="button" className="esc" data-v={x.id} aria-pressed={atual === x.id} title={x.d} onClick={() => escolher(x.id)}>
          <span className={'legdemow' + (thumb ? ' quadro' : '')} style={{ backgroundImage: thumb ? `linear-gradient(rgba(8,8,22,.1) 30%,rgba(8,8,22,.74)),url("${thumb}")` : undefined }}>
            <DemoLeg estilo={x.id} k={k} jeito={jeitos.get(x.id)} />
          </span>
          <b>{x.n}</b>
          <Selo v={x.id} daIA={daIA} />
        </button>
      ))}
    </div>
  )
}

// ---------- a barra de baixo: o que mais dá para dizer ----------

const LIVRE = { id: '' as const, n: 'A Zivo IA escolhe', ia: true, peso: 1.4 }
function Barra({ aba, e, mudar, modelo, plano, quantas, children }: Pick<Props, 'aba' | 'e' | 'mudar' | 'modelo' | 'quantas' | 'children'> & { plano: boolean }) {
  // (com o plano, tudo já tem um valor)
  const livre = plano ? [] : [modelo?.copia ? { ...LIVRE, n: 'Do modelo', peso: undefined } : LIVRE]
  const parte = useParteMidias(e)
  return (
    <footer className="esbarra">
      {aba === 'estilo' && (
        <Campo nome="Ritmo">
          <Escolha rotulo="Ritmo do vídeo" atual={e.ritmo} escolher={(ritmo) => mudar({ ritmo })} opcoes={[...livre, ...RITMOS]} />
        </Campo>
      )}
      {aba === 'trilha' && (
        <label className="espede">
          <Traco d={IC_NOTA} />
          <input type="text" maxLength={160} aria-label="Algo específico na música" placeholder="Quer algo específico? Ex.: só piano, sem bateria" disabled={e.trilha === NAO} value={e.pedido} onChange={(ev) => mudar({ pedido: ev.target.value })} />
        </label>
      )}
      {aba === 'motions' && plano && (
        <Campo nome="Quantidade">
          <Escolha
            rotulo="Quantos motions"
            atual={e.ritmo}
            escolher={(ritmo) => mudar({ ritmo })}
            opcoes={[
              { id: 'poucos', n: 'Poucos' },
              { id: 'medida', n: 'Na medida' },
              { id: 'muitos', n: 'Muitos' },
            ]}
          />
        </Campo>
      )}
      {aba === 'motions' && e.template !== NAO && (
        <Campo nome="Momentos de impacto">
          <Escolha
            rotulo="Momentos de impacto"
            atual={e.impacto}
            escolher={(impacto) => mudar({ impacto })}
            opcoes={[
              ...livre,
              { id: 'sim', n: 'Sim', dica: 'A Zivo IA acha os pontos altos do vídeo e monta uma cena em cada um' },
              { id: 'nao', n: 'Não', dica: 'Só os outros motions' },
            ]}
          />
        </Campo>
      )}
      {aba === 'legendas' && e.legendas !== NAO && (
        <Campo nome="Posição">
          <Escolha rotulo="Posição das legendas" atual={e.lugar} escolher={(lugar) => mudar({ lugar })} opcoes={[...livre, ...LUGARES]} />
        </Campo>
      )}
      {aba === 'midias' && parte === 'minhas' && <BarraMinhas e={e} mudar={mudar} />}
      {aba === 'midias' && parte === 'ia' && quantas && (
        <Campo nome="Quantas">
          <span className="esconta">
            <button type="button" aria-label="Uma a menos" disabled={quantas.n <= 1} onClick={() => quantas.mudar(quantas.n - 1)}>
              <Traco d="M6 12h12" />
            </button>
            <output>{quantas.n}</output>
            <button type="button" aria-label="Uma a mais" disabled={quantas.n >= MAX_MIDIAS} onClick={() => quantas.mudar(quantas.n + 1)}>
              <Traco d="M12 6v12M6 12h12" />
            </button>
          </span>
        </Campo>
      )}
      {children}
    </footer>
  )
}
