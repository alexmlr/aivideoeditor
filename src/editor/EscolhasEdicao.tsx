// "Editar o vídeo todo com IA": as galerias em que a pessoa escolhe a cara do vídeo (o tipo, a trilha, o template dos motions, as legendas, as
// imagens e as cores). Antes do plano, o que ficar vazio a IA decide ou copia do modelo; depois dele, os mesmos cartões trocam uma parte
// (daIA = o que ela escolheu). O catálogo e o que cada escolha quer dizer estão no escolhasIA.ts.
import { useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { create } from 'zustand'
import { MAX_MIDIAS, MODELO, NAO, type Escolhas } from '../core/edicaoIA'
import { coresVivas, KIT_PADRAO } from '../core/kits'
import { AmostraEstilo, ESTILOS_MIDIA } from './AmostraEstilo'
import { Traco } from './ControleVoz'
import { coresDoLogo } from './coresLogo'
import { ABAS, abaDe, caraClima, escolhido, legendaDoVideo, LUGARES, marcado, marcar, nomePaleta, PALETAS, RITMOS, TIPOS_VIDEO, type AbaEscolha } from './escolhasIA'
import { Cartoes, FiltroKits } from './GaleriaTemplates'
import { IconeIA } from './IconeIA'
import { coresVidro, IconeVidro, type IdVidro } from './IconesVidro'
import { resolverKit, useFiltroKits, useKits, useKitsFiltrados } from './kits'
import { ESTILOS_LEG, LEG_PADRAO, type CfgLeg } from './legendas'
import { DemoLeg, useRelogioLeg } from './LegendasAnimadas'
import { useVertical } from './MiniMotion'
import { OndaClima } from './OndaClima'
import { Chave, Escolha } from './PecasMeio'
import { CLIMAS } from './sonsIA'
import { useEditor } from './store'
import { IC_VIDEO } from './VideosEdicao'
import { useVideoModelo } from './videoModelo'
import './escolhasEdicao.css'

const IC_CERTO = 'M5.5 12.6l4.3 4.2L18.6 7.6'
const IC_TOCA = 'M8.5 6v12l9.5-6z'
const IC_VOLTA = 'M14.5 6L8.5 12l6 6'
const IC_IMAGEM = 'M5.5 5h13A2.5 2.5 0 0 1 21 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5v-9A2.5 2.5 0 0 1 5.5 5zM10 10a1.6 1.6 0 1 1-3.2 0A1.6 1.6 0 0 1 10 10zM21 15l-5-5-7.5 7.5'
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
              <small>{v || 'A IA escolhe'}</small>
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
  /** As duas cores dele, quando são elas que valem. */
  cores: Escolhas['cores']
}
interface Props {
  aba: AbaEscolha
  e: Escolhas
  mudar: (x: Partial<Escolhas>) => void
  /** O caminho de volta: para o plano ou para o passo do modelo. */
  voltar?: () => void
  modelo?: DoModelo
  /** Com o plano pronto: o que a IA tinha escolhido e quantas imagens ele pede. */
  daIA?: Escolhas
  quantas?: { n: number; mudar: (n: number) => void }
  /** No fim da barra de baixo. */
  children?: ReactNode
}
export function Galeria({ aba, e, mudar, voltar, modelo, daIA, quantas, children }: Props) {
  const { campo, pergunta, sem } = abaDe(aba)
  const atual = marcado(campo, e)
  const temModelo = useVideoModelo((s) => !!s.arq)
  // (antes do plano, clicar no que já está marcado devolve a escolha à IA ou ao modelo)
  const escolher = (v: string) => mudar(marcar(campo, v === atual && !daIA ? '' : v))
  const volta = modelo ? 'Voltar ao modelo' : 'Voltar ao plano'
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
    const v = (ev.target as Element).closest<HTMLElement>('[data-v]')?.dataset.v ?? ''
    if (v === emCima.current) return
    emCima.current = v
    espiar(v ? marcar(campo, v) : null)
  }
  const pilula = (v: string, txt: string, ia = false) => (
    <button type="button" className={'espil' + (ia ? ' ia' : '')} aria-pressed={atual === v} onClick={() => mudar({ [campo]: v })}>
      {ia && <IconeIA />}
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
      <header>
        {voltar && (
          <button type="button" className="mekvolta" aria-label={volta} title={volta} onClick={voltar}>
            <Traco d={IC_VOLTA} />
          </button>
        )}
        <h3>{pergunta}</h3>
        {modelo ? (
          <>
            <button type="button" className={'espil ia' + (modelo.capa ? ' capa' : '')} aria-pressed={!atual && modelo.copia} onClick={() => (mudar(marcar(campo, '')), modelo.copiar(true))}>
              {modelo.capa ? <img alt="" src={modelo.capa} draggable={false} /> : <Traco d={IC_VIDEO} />}
              Copiar do modelo
            </button>
            <button type="button" className="espil ia" aria-pressed={!atual && !modelo.copia} disabled={modelo.so} title={modelo.so ? 'Pelo menos uma parte vem do modelo' : undefined} onClick={() => (mudar(marcar(campo, '')), modelo.copiar(false))}>
              <IconeIA />A IA escolhe
            </button>
          </>
        ) : (
          <>
            {!daIA && pilula('', 'A IA escolhe', true)}
            {aba === 'motions' && temModelo && pilula(MODELO, 'Com a cara do modelo')}
          </>
        )}
        {sem && pilula(NAO, sem)}
      </header>
      {aba === 'motions' && <FiltroKits />}
      <div className="esrol" ref={rol} onPointerOver={ver} onPointerLeave={() => ((emCima.current = ''), espiar(null))} {...dois}>
        {aba === 'cores' && <Paletas atual={atual} escolher={escolher} />}
        {aba === 'estilo' && <Tipos atual={atual} escolher={escolher} />}
        {aba === 'trilha' && <Climas atual={atual} escolher={escolher} daIA={daIA?.trilha} />}
        {aba === 'motions' && <Templates atual={atual} escolher={escolher} daIA={daIA?.template} />}
        {aba === 'legendas' && <Legendas template={e.template} cores={e.cores ?? modelo?.cores ?? null} atual={atual} escolher={escolher} daIA={daIA?.legendas} />}
        {aba === 'midias' && <Imagens video={e.tipoMidia === 'video'} atual={atual} escolher={escolher} daIA={daIA?.midias} />}
      </div>
      <Barra aba={aba} e={e} mudar={mudar} modelo={modelo} plano={!!daIA} quantas={quantas}>
        {children}
      </Barra>
    </div>
  )
}

interface Cartoes {
  atual: string
  escolher: (v: string) => void
  daIA?: string
}
/** O canto do cartão: marcado, ou o que a IA tinha escolhido. */
const Selo = ({ v, daIA }: { v: string; daIA?: string }) =>
  v === daIA ? (
    <em className="esselo ia" title="A escolha da IA">
      <IconeIA />
    </em>
  ) : (
    <em className="esselo">
      <Traco d={IC_CERTO} />
    </em>
  )

/** Cada par: os dois tons chapados por cima da mistura deles. */
const Paletas = ({ atual, escolher }: Cartoes) => (
  <div className="esgrade cores">
    {PALETAS.map(({ n, c }) => {
      const v = c.join(' ')
      return (
        <button key={n} type="button" className="esc" data-v={v} aria-pressed={atual === v} style={{ '--c1': c[0], '--c2': c[1] } as CSSProperties} onClick={() => escolher(v)}>
          <span aria-hidden="true">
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
          <i>
            <IconeVidro k={t.k} />
          </i>
          <span>
            <b>{t.n}</b>
            <small>{t.d}</small>
          </span>
          <Selo v={t.id} />
        </button>
      )
    })}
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
      <Cartoes atual={atual} escolher={escolher} selo="Escolhido" daIA={daIA} />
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

const Imagens = ({ video, atual, escolher, daIA }: Cartoes & { video: boolean }) => (
  <div className={'esgrade imagens' + (video ? ' video' : '')}>
    {ESTILOS_MIDIA.map((x) => (
      <button key={x.id} type="button" className="esc" data-v={x.id} aria-pressed={atual === x.id} onClick={() => escolher(x.id)}>
        <span>
          <AmostraEstilo id={x.id} />
          {video && <Traco d={IC_TOCA} />}
        </span>
        <b>{x.nome}</b>
        <Selo v={x.id} daIA={daIA} />
      </button>
    ))}
  </div>
)

// ---------- a barra de baixo: o que mais dá para dizer ----------

const LIVRE = { id: '' as const, n: 'A IA escolhe', ia: true }
function Barra({ aba, e, mudar, modelo, plano, quantas, children }: Pick<Props, 'aba' | 'e' | 'mudar' | 'modelo' | 'quantas' | 'children'> & { plano: boolean }) {
  // (com o plano, tudo já tem um valor)
  const livre = plano ? [] : [modelo?.copia ? { ...LIVRE, n: 'Do modelo' } : LIVRE]
  return (
    <footer className="esbarra">
      {aba === 'cores' && <CoresLivres cores={e.cores} mudar={(cores) => mudar({ cores })} base={modelo?.cores ?? PALETAS[0].c} />}
      {aba === 'estilo' && (
        <>
          <Campo nome="Ritmo">
            <Escolha rotulo="Ritmo do vídeo" atual={e.ritmo} escolher={(ritmo) => mudar({ ritmo })} opcoes={[...livre, ...RITMOS]} />
          </Campo>
          <CoresMarca cores={e.cores} mudar={(cores) => mudar({ cores })} padrao={e.template} />
        </>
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
      {aba === 'legendas' && e.legendas !== NAO && (
        <Campo nome="Posição">
          <Escolha rotulo="Posição das legendas" atual={e.lugar} escolher={(lugar) => mudar({ lugar })} opcoes={[...livre, ...LUGARES]} />
        </Campo>
      )}
      {aba === 'midias' && (
        <Campo nome="Tipo">
          <Escolha
            rotulo="Imagens ou vídeos"
            atual={e.tipoMidia}
            escolher={(tipoMidia) => mudar({ tipoMidia })}
            opcoes={[...livre, { id: 'imagem' as const, n: 'Imagens' }, { id: 'video' as const, n: 'Vídeos', dica: 'Vídeos criados com IA custam mais do que imagens' }]}
          />
        </Campo>
      )}
      {aba === 'midias' && quantas && (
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
const Campo = ({ nome, children }: { nome: string; children: ReactNode }) => (
  <div className="escampo">
    <span>{nome}</span>
    {children}
  </div>
)

/** As duas cores, cada uma com o seletor do navegador. */
const DuasCores = ({ cores, mudar, on }: { cores: [string, string]; mudar: (c: [string, string]) => void; on?: boolean }) => (
  <span className={'escores' + (on ? ' on' : '')}>
    {['Cor principal', 'Segunda cor'].map((nome, i) => (
      <label key={nome} style={{ '--c': cores[i] } as CSSProperties} title={nome}>
        <input type="color" aria-label={nome} value={cores[i]} onChange={(ev) => mudar(i ? [cores[0], ev.target.value] : [ev.target.value, cores[1]])} />
      </label>
    ))}
  </span>
)
/** Fora dos pares prontos: as cores da própria pessoa, uma a uma ou tiradas do logo dela. base = de onde elas partem. */
function CoresLivres({ cores, mudar, base }: { cores: Escolhas['cores']; mudar: (c: Escolhas['cores']) => void; base: [string, string] }) {
  const arquivo = useRef<HTMLInputElement>(null)
  const [erro, setErro] = useState('')
  const ler = (f?: File) => f && (setErro(''), coresDoLogo(f).then(mudar, (x: Error) => setErro(x.message)))
  return (
    <>
      <Campo nome="As suas cores">
        <DuasCores cores={cores ?? base} mudar={mudar} on={!!cores && !nomePaleta(cores)} />
      </Campo>
      <button type="button" className="mebt" onClick={() => arquivo.current?.click()}>
        <Traco d={IC_IMAGEM} />
        Pegar do meu logo
      </button>
      {erro && <small role="alert">{erro}</small>}
      <input
        ref={arquivo}
        type="file"
        accept="image/*,.svg,.psd,.ai,.pdf"
        hidden
        onChange={(ev) => {
          void ler(ev.target.files?.[0])
          ev.target.value = ''
        }}
      />
    </>
  )
}
/** As duas cores da pessoa no lugar das do template. padrao = o template de onde elas partem. */
export function CoresMarca({ cores, mudar, padrao = '' }: { cores: Escolhas['cores']; mudar: (c: Escolhas['cores']) => void; padrao?: string }) {
  const ligar = (on: boolean) => {
    if (!on) return mudar(null)
    const [a, b] = coresVivas(resolverKit(padrao && padrao !== NAO && padrao !== MODELO ? padrao : KIT_PADRAO).cores)
    mudar([a, b])
  }
  return (
    <div className="esmarca">
      <Chave on={!!cores} mudar={ligar} rotulo="Usar as cores da sua marca">
        Cores da marca
      </Chave>
      {cores && <DuasCores cores={cores} mudar={mudar} />}
    </div>
  )
}
