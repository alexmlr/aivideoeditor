// As três cores do vídeo (primária, secundária e terciária) como a pessoa quiser: tiradas do logo (ou de qualquer imagem), escritas em HEX ou escolhidas no quadro de cores.
// A imagem é lida no computador (coresLogo.ts).
import { useEffect, useId, useRef, useState, type CSSProperties, type DragEvent, type KeyboardEvent, type PointerEvent } from 'react'
import { create } from 'zustand'
import { emTres, NOMES_COR, PAPEL_COR, type Esquema, type TresCores } from '../core/kits'
import { Traco } from './ControleVoz'
import { hexDe, hsvDe, lerHex, type Hsv } from './corHex'
import { coresDaImagem } from './coresLogo'
import { IC_CERTO } from './iconesEdicao'
import { useMarca } from './marca'
import './seletorCores.css'

const IC_IMAGEM = 'M5.5 5h13A2.5 2.5 0 0 1 21 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5v-9A2.5 2.5 0 0 1 5.5 5zM10 10a1.6 1.6 0 1 1-3.2 0A1.6 1.6 0 0 1 10 10zM21 15l-5-5-7.5 7.5'
const IC_TROCA = 'M7 8.5h11.5M15 5l3.5 3.5L15 12M17 15.5H5.5M9 12l-3.5 3.5L9 19'
const IC_GOTAS = 'M13.5 6.5l4 4M15.8 4.2a2.4 2.4 0 0 1 3.4 0l.6.6a2.4 2.4 0 0 1 0 3.4L17.2 10.8l-4-4zM14.6 9.4L7 17c-.7.7-1.6 1-2.5 1.1L4 20l1.9-.5c.1-.9.4-1.8 1.1-2.5l7.6-7.6'

/** A última imagem lida: continua ali quando a pessoa troca de aba. */
const useLogo = create<{ foto: string; nome: string; cores: string[]; lendo: boolean; erro: string }>(() => ({ foto: '', nome: '', cores: [], lendo: false, erro: '' }))

/** cores = as dela (null = nenhuma ainda); base = de onde elas partem. */
export function SeletorCores({ cores, base, mudar }: { cores: Esquema | null; base: Esquema; mudar: (c: TresCores) => void }) {
  const tres = emTres(cores ?? base)
  const [qual, setQual] = useState(0)
  const por = (c: string, k = qual) => mudar(tres.map((x, i) => (i === k ? c : x)) as TresCores)
  return (
    <section className={'sccor pr-local' + (cores ? ' on' : '')} aria-label="As suas cores">
      <Imagem atual={tres[qual]} aoLer={([a, b, c]) => (setQual(0), mudar(emTres([a, b ?? '#ffffff', c])))} usar={por} />
      <div className="sctres">
        {NOMES_COR.map((nome, i) => (
          <Uma key={nome} nome={nome} cor={tres[i]} on={qual === i} abrir={() => setQual(i)} mudar={(c) => por(c, i)} />
        ))}
      </div>
      <div className="scpapel">
        <p aria-live="polite">
          <b>{NOMES_COR[qual]}:</b> {PAPEL_COR[qual]}.
        </p>
        <button type="button" className="sctroca" aria-label="Trocar as cores de lugar" title="Trocar as cores de lugar" onClick={() => mudar([tres[1], tres[2], tres[0]])}>
          <Traco d={IC_TROCA} />
        </button>
      </div>
      <Quadro key={qual} cor={tres[qual]} mudar={por} />
    </section>
  )
}

// ---------- do logo ----------

/** O logo, uma arte, uma foto: as cores que mais marcam nela. Sem nenhuma lida, valem as da marca da pessoa (Configurações). */
export function Imagem({ atual, aoLer, usar }: { atual: string; aoLer: (cores: string[]) => void; usar: (c: string) => void }) {
  const lido = useLogo()
  const marca = useMarca()
  const { lendo, erro } = lido
  const daMarca = !lido.cores.length && marca.cores.length > 0
  const { foto, cores } = daMarca ? { foto: marca.logo, cores: marca.cores } : lido
  const arquivo = useRef<HTMLInputElement>(null)
  const [solta, setSolta] = useState(false)
  const ler = async (f?: File) => {
    if (!f) return
    useLogo.setState({ lendo: true, erro: '' })
    try {
      const x = await coresDaImagem(f)
      useLogo.setState({ ...x, nome: f.name })
      aoLer(x.cores)
    } catch (e) {
      useLogo.setState({ erro: (e as Error).message })
    } finally {
      useLogo.setState({ lendo: false })
    }
  }
  // Ctrl+V com uma imagem copiada, em qualquer lugar da janela
  const colar = useRef(ler)
  useEffect(() => {
    colar.current = ler
  })
  useEffect(() => {
    const ouvir = (e: globalThis.ClipboardEvent) => {
      const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/'))
      if (f) (e.preventDefault(), void colar.current(f))
    }
    document.addEventListener('paste', ouvir)
    return () => document.removeEventListener('paste', ouvir)
  }, [])
  const arrasta = (on: boolean) => (e: DragEvent) => {
    if (![...e.dataTransfer.types].includes('Files')) return
    e.preventDefault()
    setSolta(on)
  }
  return (
    <div
      className={'sclogo' + (cores.length ? ' lido' : '') + (solta ? ' solta' : '') + (lendo ? ' lendo' : '')}
      onDragOver={arrasta(true)}
      onDragLeave={(e) => e.currentTarget.contains(e.relatedTarget as Node) || setSolta(false)}
      onDrop={(e) => {
        arrasta(false)(e)
        void ler(e.dataTransfer.files[0])
      }}
    >
      <button type="button" className="scpega" title={cores.length ? 'Trocar a imagem' : 'Escolher o logo ou uma imagem com as cores que você quer'} onClick={() => arquivo.current?.click()}>
        <i>{foto ? <img src={foto} alt="" draggable={false} /> : <Traco d={IC_IMAGEM} />}</i>
        <span>
          <b>{lendo ? 'Lendo as cores…' : daMarca ? 'Cores da sua marca' : cores.length ? 'Cores de ' + lido.nome : 'Pegar do meu logo'}</b>
          <small className={erro ? 'erro' : ''}>{erro || (cores.length ? 'Clique para trocar a imagem' : 'ou de uma referência visual: arraste, cole ou clique')}</small>
        </span>
      </button>
      {cores.length > 0 && (
        <div className="scachadas" role="group" aria-label="Cores da imagem">
          {cores.map((c) => (
            <button key={c} type="button" style={{ '--c': c } as CSSProperties} aria-pressed={c === atual} aria-label={'Usar ' + c.toUpperCase()} title={c.toUpperCase()} onClick={() => usar(c)}>
              {c === atual && <Traco d={IC_CERTO} />}
            </button>
          ))}
        </div>
      )}
      <input
        ref={arquivo}
        type="file"
        accept="image/*,.svg,.psd,.ai,.pdf"
        hidden
        onChange={(e) => {
          void ler(e.target.files?.[0])
          e.target.value = ''
        }}
      />
    </div>
  )
}

// ---------- uma cor ----------

/** O nome, a amostra e o HEX: clicar em qualquer lugar passa a mudar esta. */
export function Uma({ nome, cor, on, abrir, mudar }: { nome: string; cor: string; on: boolean; abrir: () => void; mudar: (c: string) => void }) {
  const id = useId()
  // (o que está sendo escrito; null = a cor como ela é)
  const [txt, setTxt] = useState<string | null>(null)
  const fechar = () => {
    const c = txt != null && lerHex(txt, true)
    if (c) mudar(c)
    setTxt(null)
  }
  return (
    <div className={'scuma' + (on ? ' on' : '')} style={{ '--c': cor } as CSSProperties} onPointerDown={abrir}>
      <button type="button" aria-pressed={on} aria-label={'Mudar a cor: ' + nome} onClick={abrir} />
      <label htmlFor={id}>{nome}</label>
      <input
        id={id}
        type="text"
        spellCheck={false}
        autoComplete="off"
        maxLength={9}
        title="O código HEX da cor"
        value={txt ?? cor.toUpperCase()}
        aria-invalid={txt != null && txt.replace('#', '').length > 5 && !lerHex(txt)}
        onFocus={(e) => (abrir(), e.target.select())}
        onChange={(e) => {
          setTxt(e.target.value)
          const c = lerHex(e.target.value)
          if (c) mudar(c)
        }}
        onBlur={fechar}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      />
    </div>
  )
}

/** O conta-gotas do navegador (Chrome e Edge): pega uma cor de qualquer lugar da tela. */
type ContaGotas = new () => { open: () => Promise<{ sRGBHex: string }> }
const contaGotas = (globalThis as unknown as { EyeDropper?: ContaGotas }).EyeDropper

const limita = (x: number) => Math.min(1, Math.max(0, x))
/** O quadro (do cinza à cor viva, do preto ao claro) e o matiz. */
export function Quadro({ cor, mudar }: { cor: string; mudar: (c: string) => void }) {
  const [antes, setAntes] = useState<Hsv>(() => hsvDe(cor))
  const lido = hsvDe(cor)
  // (um cinza não tem matiz, e o arredondamento do HEX o faria tremer: vale o que ela deixou)
  const x = hexDe(antes) === cor ? antes : lido.s ? lido : { ...lido, h: antes.h }
  const por = (n: Partial<Hsv>) => {
    const novo = { ...x, ...n }
    setAntes(novo)
    mudar(hexDe(novo))
  }
  const arrastar = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    por({ s: limita((e.clientX - r.left) / r.width), v: 1 - limita((e.clientY - r.top) / r.height) })
  }
  const teclas = (e: KeyboardEvent) => {
    const d = e.shiftKey ? 0.1 : 0.02
    const [ds, dv] = ({ ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, d], ArrowDown: [0, -d] } as Record<string, number[]>)[e.key] ?? []
    if (ds === undefined) return
    e.preventDefault()
    por({ s: limita(x.s + ds), v: limita(x.v + dv) })
  }
  const pegar = async () => {
    try {
      const c = lerHex((await new contaGotas!().open()).sRGBHex)
      if (c) mudar(c)
    } catch {
      /* desistiu */
    }
  }
  return (
    <>
      <div
        className="scquadro"
        role="slider"
        tabIndex={0}
        aria-label="Tom da cor"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(x.s * 100)}
        aria-valuetext={'Saturação ' + Math.round(x.s * 100) + '%, brilho ' + Math.round(x.v * 100) + '%'}
        style={{ '--h': x.h, '--x': x.s, '--y': 1 - x.v, '--c': cor } as CSSProperties}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          arrastar(e)
        }}
        onPointerMove={(e) => e.buttons && e.currentTarget.hasPointerCapture(e.pointerId) && arrastar(e)}
        onKeyDown={teclas}
      >
        <i />
      </div>
      <div className="scpe">
        <input type="range" className="schue" min={0} max={360} aria-label="Matiz" title="Matiz" value={Math.round(x.h)} style={{ '--h': x.h } as CSSProperties} onChange={(e) => por({ h: +e.target.value })} />
        {contaGotas && (
          <button type="button" aria-label="Pegar uma cor da tela" title="Pegar uma cor de qualquer lugar da tela" onClick={() => void pegar()}>
            <Traco d={IC_GOTAS} />
          </button>
        )}
      </div>
    </>
  )
}
