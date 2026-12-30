// A logo da pessoa na arte dela: o retângulo em volta da logo, que ela ajusta arrastando, e, do lado, a logo recortada, como entra na abertura. É tudo no
// computador dela, sem gastar nada. Abre em "Minha arte" (a logo do pedido) e, com uma abertura que já existe, na janela das criadas e no Controle de
// Efeitos: ali ela também pode enviar outra imagem.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent, type KeyboardEvent, type PointerEvent } from 'react'
import { createPortal } from 'react-dom'
import type { ArteAbertura, LogoArte } from '../core/arteAbertura'
import { arrastarArea, type Area, type Puxar } from '../core/logo'
import { ACCEPT_MIDIAS, converterMidia } from '../media/converter'
import { aoCancelar } from './aoCancelar'
import { BotaoFechar } from './BotaoFechar'
import { Traco } from './ControleVoz'
import { imagemDaRef, porLogoNaRef, useCriacao, type Ref } from './criacaoKit'
import { IC_CERTO } from './iconesEdicao'
import { IconeVidro } from './IconesVidro'
import { lerLogo, srcDaLogo, type LogoLida } from './logoArte'
import { achada } from './logosDasRefs'
import { Chave } from './PecasMeio'
import { porLogoNaArte } from './vinhetas'
import './logoDaArte.css'

/** Uma imagem em que a logo pode estar. */
interface Folha {
  id: string
  nome: string
  capa: string
  arquivo: () => Blob
  /** Uma das artes do pedido. */
  ref?: Ref
}
const daRef = (r: Ref): Folha => ({ id: 'r' + r.id, nome: r.nome, capa: r.capa, arquivo: () => imagemDaRef(r), ref: r })
/** A logo que está do lado: a que já havia ou a que acabou de ser recortada. */
interface Vista {
  src: string
  fundo: string
  solta: boolean
  lida?: LogoLida
}
const vistaDe = (l: LogoArte | undefined, solta = true): Vista | null => {
  const src = l ? srcDaLogo(l) : ''
  return src ? { src, fundo: l!.fundo, solta } : null
}
let seq = 0

interface Props {
  /** A abertura já criada que recebe a logo. Sem ela, a logo é a do pedido. */
  arte?: ArteAbertura
  /** A arte do pedido em que a janela começa. */
  de?: number
  fechar: () => void
}
export function JanelaLogo({ arte, de, fechar }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const refs = useCriacao((s) => s.refs)
  const [enviadas, setEnviadas] = useState<Folha[]>([])
  const [lendo, setLendo] = useState(false)
  const [erro, setErro] = useState('')
  const folhas = useMemo(() => [...enviadas, ...refs.map(daRef)], [enviadas, refs])
  // (numa que já tem logo, sem a arte de onde ela saiu, a janela começa mostrando só a de agora)
  const [qual, setQual] = useState<string>(() => {
    const r = de != null ? refs.find((x) => x.id === de) : (refs.find((x) => arte?.logo && x.logo?.logo.id === arte.logo.id) ?? (arte?.logo ? undefined : refs[0]))
    return r ? 'r' + r.id : ''
  })
  const enviar = useCallback(async (f: File | undefined) => {
    if (!f) return
    setLendo(true)
    setErro('')
    try {
      const { arquivo } = await converterMidia(f)
      if (!arquivo.type.startsWith('image/')) throw new Error('Envie uma imagem.')
      const id = 'e' + ++seq
      setEnviadas((l) => [{ id, nome: f.name, capa: URL.createObjectURL(arquivo), arquivo: () => arquivo }, ...l])
      setQual(id)
    } catch (e) {
      setErro((e as Error).message || 'Não deu para ler este arquivo.')
    } finally {
      setLendo(false)
    }
  }, [])
  useLayoutEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal()
  }, [])
  // Ctrl+V com uma imagem copiada
  useEffect(() => {
    if (!arte) return
    const colar = (e: ClipboardEvent) => {
      const f = e.clipboardData?.files[0]
      if (!f) return
      e.preventDefault()
      void enviar(f)
    }
    document.addEventListener('paste', colar)
    return () => document.removeEventListener('paste', colar)
  }, [arte, enviar])
  const solta = arte && {
    onDragOver: (e: DragEvent) => e.preventDefault(),
    onDrop: (e: DragEvent) => {
      e.preventDefault()
      void enviar(e.dataTransfer.files[0])
    },
  }
  const folha = folhas.find((f) => f.id === qual)
  return createPortal(
    <dialog
      ref={ref}
      className="trfoco rotfoco"
      aria-label="A sua logo"
      onCancel={aoCancelar(fechar)}
      // (os atalhos do editor ficam quietos enquanto ela está aberta)
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => e.target === e.currentTarget && fechar()}
      {...solta}
    >
      <div className="trjan rotjan jljan pr-local">
        <header className="trtopo">
          <span className="blic" aria-hidden="true">
            <Traco d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16M12 8.2l1.2 2.6 2.6 1.2-2.6 1.2L12 15.8l-1.2-2.6L8.2 12l2.6-1.2z" />
          </span>
          <div>
            <b>A sua logo</b>
            <span>Marque só a logo. Ela entra na abertura exatamente como é.</span>
          </div>
          <BotaoFechar aoClicar={fechar} />
        </header>
        <Corpo key={folha?.id ?? ''} folha={folha} folhas={folhas} escolher={setQual} arte={arte} enviar={arte && enviar} lendoArquivo={lendo} aviso={erro} fechar={fechar} />
      </div>
    </dialog>,
    document.body,
  )
}

interface PropsCorpo {
  folha?: Folha
  folhas: Folha[]
  escolher: (id: string) => void
  arte?: ArteAbertura
  enviar?: (f: File | undefined) => Promise<void>
  lendoArquivo: boolean
  aviso: string
  fechar: () => void
}
function Corpo({ folha, folhas, escolher, arte, enviar, lendoArquivo, aviso, fechar }: PropsCorpo) {
  const ja = folha?.ref?.logo
  const [arquivo] = useState(() => folha?.arquivo())
  const [area, setArea] = useState<Area | null>(ja?.area ?? null)
  const [vista, setVista] = useState<Vista | null>(() => (folha ? vistaDe(ja?.logo, ja?.solta) : vistaDe(arte?.logo)))
  const [comFundo, setComFundo] = useState(!!ja && !ja.solta)
  const [lendo, setLendo] = useState(false)
  const [erro, setErro] = useState('')
  const vez = useRef(0)
  const recortar = useCallback(
    async (onde: Area | null, comFundo: boolean) => {
      if (!arquivo) return
      const n = ++vez.current
      setLendo(true)
      setErro('')
      try {
        const l = await lerLogo(arquivo, { ...(onde && { area: onde }), comFundo })
        if (n !== vez.current) return
        setVista(l && { lida: l, src: URL.createObjectURL(l.img), fundo: l.fundo, solta: l.solta })
        if (l) setArea(l.area)
        else if (onde) setErro('Não há uma logo aí dentro. Marque de novo.')
      } catch {
        if (n === vez.current) setErro('Não deu para ler esta parte da imagem.')
      } finally {
        if (n === vez.current) setLendo(false)
      }
    },
    [arquivo],
  )
  // uma imagem ainda não olhada: o editor procura
  const olhar = !!folha && (folha.ref ? folha.ref.logo === undefined : true)
  useEffect(() => {
    if (olhar) void recortar(null, false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => () => (vista?.lida ? URL.revokeObjectURL(vista.src) : undefined), [vista])
  const entrada = useRef<HTMLInputElement>(null)
  const mandar = () => entrada.current?.click()
  const usar = async () => {
    const a = vista?.lida ? await achada(vista.lida, 'mao') : ja
    if (!a) return
    if (arte) porLogoNaArte(arte.id, a.logo)
    else if (folha?.ref) porLogoNaRef(folha.ref.id, { ...a, usar: true })
    fechar()
  }
  const emUso = arte ? !!arte.logo : folhas.find((f) => f.ref?.logo?.usar)?.ref
  const tirar = () => {
    if (arte) porLogoNaArte(arte.id, null)
    else if (typeof emUso === 'object') porLogoNaRef(emUso.id, { ...emUso.logo!, usar: false })
    fechar()
  }
  const nova = !!vista && (!!vista.lida || (!!folha && ja?.logo.id !== arte?.logo?.id))
  const buscando = lendo && !area
  return (
    <div className="jlcorpo">
      <div className="jlesq">
        {folha && arquivo ? (
          <Palco arquivo={arquivo} nome={folha.nome} area={area} buscando={buscando} mudar={setArea} soltar={(a) => void recortar(a, comFundo)} />
        ) : (
          <button type="button" className="ctenvia jlenvia" disabled={lendoArquivo} onClick={mandar}>
            <IconeVidro k="referencia" />
            <span>
              <b>{lendoArquivo ? 'Lendo a imagem…' : arte?.logo ? 'Trocar por outra logo' : 'Envie a sua logo'}</b>
              <small>Um PNG, um print ou uma arte com ela: o editor recorta. Arraste, cole ou clique</small>
            </span>
          </button>
        )}
        {(folhas.length > 1 || (enviar && folhas.length > 0)) && (
          <div className="jlfolhas" role="group" aria-label="Em qual imagem ela está">
            {folhas.map((f) => (
              <button key={f.id} type="button" aria-pressed={f.id === folha?.id} title={f.nome} onClick={() => escolher(f.id)}>
                <img src={f.capa} alt={f.nome} draggable={false} />
              </button>
            ))}
            {enviar && folha && (
              <button type="button" className="ctmais" disabled={lendoArquivo} title="Enviar outra imagem" aria-label="Enviar outra imagem" onClick={mandar}>
                <Traco d="M12 5.5v13M5.5 12h13" />
              </button>
            )}
          </div>
        )}
        {enviar && (
          <input
            ref={entrada}
            type="file"
            accept={ACCEPT_MIDIAS}
            hidden
            onChange={(e) => {
              void enviar(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        )}
      </div>
      <aside className="jldir" aria-label="Como ela fica">
        <h3>Como ela fica</h3>
        <div className={'jlver' + (lendo && !buscando ? ' lendo' : '') + (vista ? '' : ' vazio')} style={(vista?.fundo ? { '--f': vista.fundo } : {}) as CSSProperties}>
          {vista ? <img src={vista.src} alt="A logo recortada" draggable={false} /> : <span>{buscando ? 'Procurando a logo…' : 'Ela aparece aqui'}</span>}
        </div>
        <div className="jlpares" aria-hidden="true">
          {['#ffffff', '#12101c'].map((f) => (
            <div key={f} style={{ '--f': f } as CSSProperties}>
              {vista && <img src={vista.src} alt="" draggable={false} />}
            </div>
          ))}
        </div>
        {folha && (
          <Chave
            on={vista ? vista.solta : !comFundo}
            rotulo="Tirar o fundo da arte de trás da logo"
            mudar={(tirarFundo) => {
              setComFundo(!tirarFundo)
              if (area) void recortar(area, !tirarFundo)
            }}
          >
            Tirar o fundo
          </Chave>
        )}
        {(erro || aviso) && (
          <p className="vzerro" role="alert">
            {erro || aviso}
          </p>
        )}
        {vista && !vista.solta && !comFundo && !erro && <p className="jlnota">O fundo desta arte não sai sem estragar a logo. Ela entra com ele, de cantos arredondados.</p>}
        <footer>
          {emUso && (
            <button type="button" className="mebt" onClick={tirar}>
              {arte ? 'Tirar a logo' : 'Fazer sem ela'}
            </button>
          )}
          <button type="button" className="vzgrad local" disabled={!vista || lendo || (!!arte && !nova)} onClick={() => void usar()}>
            <Traco d={IC_CERTO} />
            <span>Usar esta logo</span>
          </button>
        </footer>
      </aside>
    </div>
  )
}

// ---------- a imagem, com o retângulo por cima ----------
const ALCAS: Exclude<Puxar, string>[] = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]]
const TECLAS: Record<string, [number, number]> = { ArrowLeft: [-0.01, 0], ArrowRight: [0.01, 0], ArrowUp: [0, -0.01], ArrowDown: [0, 0.01] }
const INTEIRA: Area = { x: 0, y: 0, w: 1, h: 1 }
const lugar = (a: Area): CSSProperties => ({ left: a.x * 100 + '%', top: a.y * 100 + '%', width: a.w * 100 + '%', height: a.h * 100 + '%' })
interface PropsPalco {
  arquivo: Blob
  nome: string
  area: Area | null
  buscando: boolean
  /** Enquanto arrasta. */
  mudar: (a: Area | null) => void
  /** Ao soltar: recorta de novo. */
  soltar: (a: Area) => void
}
function Palco({ arquivo, nome, area, buscando, mudar, soltar }: PropsPalco) {
  const folha = useRef<HTMLDivElement>(null)
  const [url, setUrl] = useState('')
  const [razao, setRazao] = useState(0)
  useEffect(() => {
    const u = URL.createObjectURL(arquivo)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [arquivo])
  const arrasto = useRef<{ como: Puxar; de: [number, number]; antes: Area | null; area: Area; andou: boolean } | null>(null)
  const ponto = (e: PointerEvent): [number, number] => {
    const r = folha.current!.getBoundingClientRect()
    return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))]
  }
  const pega = (e: PointerEvent) => {
    if (e.button || buscando) return
    const alvo = e.target as HTMLElement
    if (alvo.closest('button')) return
    const alca = alvo.closest<HTMLElement>('[data-alca]')
    const como: Puxar = alca ? ALCAS[+alca.dataset.alca!] : area && alvo.closest('.jlmarca') ? 'inteiro' : 'novo'
    arrasto.current = { como, de: ponto(e), antes: area, area: area ?? INTEIRA, andou: false }
    folha.current!.setPointerCapture(e.pointerId)
  }
  const anda = (e: PointerEvent) => {
    const g = arrasto.current
    if (!g) return
    const p = ponto(e)
    const { width, height } = folha.current!.getBoundingClientRect()
    if (!g.andou && Math.hypot((p[0] - g.de[0]) * width, (p[1] - g.de[1]) * height) < 4) return
    g.andou = true
    g.area = arrastarArea(g.antes ?? INTEIRA, g.como, g.de, p)
    mudar(g.area)
  }
  const larga = () => {
    const g = arrasto.current
    arrasto.current = null
    if (!g?.andou) return
    const { width, height } = folha.current!.getBoundingClientRect()
    // (um risquinho sem querer não é um retângulo)
    if (g.area.w * width < 8 || g.area.h * height < 8) return mudar(g.antes)
    soltar(g.area)
  }
  const espera = useRef(0)
  useEffect(() => () => clearTimeout(espera.current), [])
  const tecla = (e: KeyboardEvent) => {
    const d = TECLAS[e.key]
    if (!d || !area) return
    e.preventDefault()
    const n = arrastarArea(area, e.shiftKey ? [1, 1] : 'inteiro', [0, 0], d)
    if (n.w < 0.01 || n.h < 0.01) return
    mudar(n)
    clearTimeout(espera.current)
    espera.current = window.setTimeout(() => soltar(n), 350)
  }
  return (
    <div className="jlpalco">
      <div
        ref={folha}
        className={'jlfolha' + (buscando ? ' busca' : '') + (razao ? '' : ' vem')}
        style={{ '--r': razao || 1.6 } as CSSProperties}
        onPointerDown={pega}
        onPointerMove={anda}
        onPointerUp={larga}
        onPointerCancel={larga}
      >
        <div className="jlimg">
          {url && <img src={url} alt={nome} draggable={false} onLoad={(e) => setRazao(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight || 1)} />}
          {area && <i style={lugar(area)} aria-hidden="true" />}
        </div>
        {area && (
          <div className="jlmarca" style={lugar(area)} tabIndex={0} role="group" aria-label="Onde está a logo. As setas movem; com Shift, mudam o tamanho" onKeyDown={tecla}>
            {ALCAS.map(([x, y], i) => (
              <i key={i} data-alca={i} style={{ '--x': x, '--y': y } as CSSProperties} className={x && y ? 'canto' : x ? 'lado' : 'topo'} />
            ))}
          </div>
        )}
        {!area && !buscando && razao > 0 && (
          <p className="jldica">
            Arraste em volta da sua logo
            <button type="button" onClick={() => soltar(INTEIRA)}>
              É a imagem inteira
            </button>
          </p>
        )}
      </div>
    </div>
  )
}
