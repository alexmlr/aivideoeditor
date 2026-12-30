// A escolha dos efeitos, na aba Controle de Efeitos: a mesma para uma mídia e para o vídeo gravado. Cada cartão mostra o efeito na própria imagem
// da pessoa, com o desenho da prévia e da exportação, e anda com o ponteiro em cima ou depois de escolhido. Dá para juntar mais de um, e cada um
// tem a força dele.
import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { CENTRO_FX, EFEITOS_VIDEO, efeitoVideo, FAMILIAS_FX, forcaFx, type FamiliaFx } from '../core/efeitosVideo'
import type { EfeitoFala } from '../core/tipos'
import { useControle } from './controle'
import { Traco } from './ControleVoz'
import { PintorFx } from './efeitosDesenho'
import { cobrir } from './enquadramento'
import { Escolha, Regua } from './PecasMeio'
import { semMovimento } from './preferencias'
import type { Enquadramento } from './store'
import './escolherEfeitos.css'

/** Quanto dura cada volta do cartão, e em que ponto dela ele fica parado sem o ponteiro (s): onde o efeito mais aparece. */
const VOLTA = 2.6
const PARADO: Record<string, number> = { zoomin: 2.5, zoomout: 0.1, chegada: 0.1, pulso: 0.06, panoramica: 0.3, flash: 0.16, foco: 0.22, pixel: 0.28, glitch: 0.08 }
/** O começo que toca na prévia quando um efeito é escolhido (s). */
const MOSTRA = 4

interface Props {
  fx: EfeitoFala[]
  /** Muda os efeitos do que está escolhido, a partir dos que ele já tem. */
  mudar: (f: (l: EfeitoFala[]) => EfeitoFala[]) => void
  /** O efeito novo, com o ponto do quadro de que a câmera se aproxima. */
  novo: (id: string) => EfeitoFala
  /** Toca na prévia os primeiros s segundos. */
  tocar: (s: number) => void
  /** A imagem dos cartões, o enquadramento dela e o ponto de que a câmera se aproxima. */
  src: string
  enq?: Enquadramento
  centro?: RefObject<[number, number] | null>
  /** Cartões quase quadrados (o vídeo em pé), num recorte em volta do ponto. */
  emPe: boolean
  /** Onde os efeitos entram (no vídeo gravado). */
  children?: ReactNode
}

export function EscolherEfeitos({ fx, mudar, novo, tocar, src, enq, centro, emPe, children }: Props) {
  const escolhida = useControle((s) => s.familia)
  // (numa coluna alta cabem todos; numa baixa, um tipo por vez)
  const familia = escolhida ?? (innerHeight >= 1000 ? 'todos' : (efeitoVideo(fx[0]?.id)?.familia ?? 'camera'))
  const setFamilia = (familia: FamiliaFx | 'todos') => useControle.setState({ familia })
  const [foco, setFoco] = useState('')
  const deAgora = fx.find((e) => e.id === foco) ?? fx.at(-1)
  const nAtual = deAgora && efeitoVideo(deAgora.id)

  const alternar = (id: string) => {
    if (fx.some((e) => e.id === id)) return mudar((l) => l.filter((e) => e.id !== id))
    const e = novo(id)
    mudar((l) => [...l.filter((x) => x.id !== id), e])
    setFoco(id)
    tocar(MOSTRA)
  }
  const forca = (v: number) => mudar((l) => l.map((e) => (e.id === deAgora!.id ? { ...e, f: v } : e)))

  return (
    <>
      <div className="cefam">
        {children}
        <Escolha
          rotulo="Tipos de efeito"
          atual={familia}
          escolher={setFamilia}
          opcoes={[{ id: 'todos', n: 'Todos', peso: 0.8 }, ...FAMILIAS_FX.map(({ id, nome }) => ({ id, n: nome, peso: id === 'camera' ? 1.2 : 1.1, acesa: fx.some((e) => efeitoVideo(e.id)?.familia === id) }))]}
        />
      </div>
      <Grade src={src} enq={enq} familia={familia} fx={fx} emPe={emPe} centro={centro} alternar={alternar} />
      <div className="fxforca">
        {deAgora && nAtual ? (
          <>
            <div className="fxfichas" role="radiogroup" aria-label="Efeitos escolhidos">
              {fx.map((e) => (
                <span key={e.id} className={e.id === deAgora.id ? 'on' : undefined}>
                  <button type="button" role="radio" aria-checked={e.id === deAgora.id} onClick={() => setFoco(e.id)}>
                    {efeitoVideo(e.id)?.nome}
                  </button>
                  <button type="button" aria-label={'Tirar ' + efeitoVideo(e.id)?.nome} title="Tirar este efeito" onClick={() => alternar(e.id)}>
                    <Traco d="M7 7l10 10M17 7L7 17" />
                  </button>
                </span>
              ))}
              {fx.length > 1 && (
                <button type="button" className="vzlink" onClick={() => mudar(() => [])}>
                  Tirar todos
                </button>
              )}
            </div>
            <Regua
              d="M4 14.5h3.5l3-8 4 12 2.5-7H20"
              nome="Força"
              nota={fx.length > 1 ? nAtual.nome : undefined}
              txt={Math.round(forcaFx(deAgora) * 100) + '%'}
              v={Math.round(forcaFx(deAgora) * 100)}
              min={1}
              max={100}
              step={1}
              mudar={(v) => forca(v / 100)}
              onPointerUp={() => nAtual.entrada && tocar(MOSTRA)}
            />
          </>
        ) : (
          <p>
            <Traco d="M12 4.5l1.7 5 5 1.7-5 1.7-1.7 5-1.7-5-5-1.7 5-1.7zM18.5 15.5v4M16.5 17.5h4" />
            Escolha um ou mais: eles se somam.
          </p>
        )}
      </div>
    </>
  )
}

type PropsGrade = Pick<Props, 'src' | 'enq' | 'fx' | 'emPe' | 'centro'> & { familia: FamiliaFx | 'todos'; alternar: (id: string) => void }
function Grade({ src, enq, familia, fx, emPe, centro, alternar }: PropsGrade) {
  const [img, setImg] = useState<HTMLCanvasElement | null>(null)
  useEffect(() => {
    if (!src) return
    const im = new Image()
    // (uma cópia pequena: uma foto de câmera inteira pesaria em 24 cartões. O que é transparente fica cinza)
    im.onload = () => {
      const k = Math.min(1, 420 / Math.min(im.naturalWidth, im.naturalHeight))
      const cv = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(im.naturalWidth * k)), height: Math.max(1, Math.round(im.naturalHeight * k)) })
      const g = cv.getContext('2d')!
      g.fillStyle = '#4a5266'
      g.fillRect(0, 0, cv.width, cv.height)
      g.imageSmoothingQuality = 'high'
      g.drawImage(im, 0, 0, cv.width, cv.height)
      setImg(cv)
    }
    im.src = src
    return () => {
      im.onload = null
    }
  }, [src])

  const caixa = useRef<HTMLDivElement>(null)
  const sobre = useRef('')
  const agora = useRef({ fx, img, enq })
  useEffect(() => {
    agora.current = { fx, img, enq }
  })
  const pintor = useMemo(() => new PintorFx(), [])
  useEffect(() => {
    const t0 = performance.now()
    const calmo = semMovimento()
    const feitos = new Map<string, string>()
    let deQual: HTMLCanvasElement | null = null
    let raf = 0
    let ult = 0
    const laco = (n: number) => {
      raf = requestAnimationFrame(laco)
      if (n - ult < 30) return
      ult = n
      const { fx, img, enq } = agora.current
      if (!img) return
      if (deQual !== img) feitos.clear()
      deQual = img
      for (const cv of caixa.current?.querySelectorAll('canvas') ?? []) {
        const id = cv.dataset.fx!
        const tem = fx.find((e) => e.id === id)
        const anda = !calmo && (!!tem || sobre.current === id)
        const s = anda ? (n - t0) / 1000 : (PARADO[id] ?? 1.3)
        const [W, H] = [Math.round(cv.clientWidth * devicePixelRatio), Math.round(cv.clientHeight * devicePixelRatio)]
        const chave = [W, H, anda ? s : 'parado', tem?.f].join()
        if (!W || feitos.get(id) === chave) continue
        feitos.set(id, chave)
        if (cv.width !== W || cv.height !== H) Object.assign(cv, { width: W, height: H })
        // (em pé, o cartão é um recorte da imagem em volta do ponto)
        const [cx, cy] = centro ? (centro.current ?? CENTRO_FX) : [0.5, 0.5]
        const inteira = (W * img.height) / img.width
        const sobra = Math.max(0, (inteira / H - 1) / 2)
        const e = emPe ? { z: 1, ox: 0, oy: Math.max(-sobra, Math.min(sobra, ((0.5 - cy) * inteira) / H)) } : enq
        const c: [number, number] = emPe ? [cx, Math.max(0.2, Math.min(0.8, 0.5 + e!.oy + ((cy - 0.5) * inteira) / H))] : [cx, cy]
        pintor.pintar(cv.getContext('2d', { alpha: false }) as CanvasRenderingContext2D, W, H, { fx: [{ id, f: tem?.f, c }], t: s % VOLTA, dur: VOLTA, x: s }, (g, p) => {
          g.save()
          if (p) g.transform(p.s, 0, 0, p.s, (W / 2) * (1 - p.s) + p.x * W, (H / 2) * (1 - p.s) + p.y * H)
          cobrir(W, H, img.width, img.height, (x, y, w, h) => g.drawImage(img, x, y, w, h), e, g)
          g.restore()
        })
      }
    }
    raf = requestAnimationFrame(laco)
    return () => cancelAnimationFrame(raf)
  }, [familia, emPe, src, centro, pintor])

  return (
    <div ref={caixa} className={'fxgrade' + (emPe ? ' pe' : '')} key={familia}>
      {EFEITOS_VIDEO.filter((e) => familia === 'todos' || e.familia === familia).map((e) => {
        const on = fx.some((y) => y.id === e.id)
        return (
          <button
            key={e.id} type="button" className={'fxcartao' + (on ? ' on' : '')} aria-pressed={on} title={e.dica} onClick={() => alternar(e.id)}
            onPointerEnter={() => (sobre.current = e.id)} onPointerLeave={() => (sobre.current = '')} onFocus={() => (sobre.current = e.id)} onBlur={() => (sobre.current = '')}
          >
            <canvas data-fx={e.id} aria-hidden="true" />
            <b>{e.nome}</b>
          </button>
        )
      })}
    </div>
  )
}
