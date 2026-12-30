// As peças da lateral das etapas: a logo (inteira ou só a primeira letra), o botão que recolhe e abre, e o nome que aparece ao lado de
// cada miniatura quando ela está recolhida.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Logo } from '../components/Logo'
import { urlMarca, useSite } from '../lib/site'
import { alternarLateral, letraDaLogo, letraPronta, useLateral } from './lateral'
import './lateral.css'

/** A largura recolhida (--lado em lateral.css): o nome sai ao lado dela, também enquanto ela ainda está encolhendo. */
const MINI = 76

/** undefined = ainda recortando. */
function useLetra(url: string | null) {
  const [, mudou] = useState(0)
  useEffect(() => {
    let vale = true
    if (url && letraPronta(url) === undefined) void letraDaLogo(url).then(() => vale && mudou((n) => n + 1))
    return () => void (vale = false)
  }, [url])
  return letraPronta(url)
}

/** Só a primeira letra da logo do site; `senao` é o que aparece quando não dá para recortar. */
export function LetraLogo({ senao }: { senao: ReactNode }) {
  const { titulo, logo, logo_escuro } = useSite()
  const claro = useLetra(urlMarca(logo))
  const escuro = useLetra(urlMarca(logo_escuro))
  if (!logo || claro === null) return senao
  return (
    <div className="logo letra">
      {claro && <img className={escuro ? 'so-claro' : ''} src={claro} alt={titulo} />}
      {claro && escuro && <img className="so-escuro" src={escuro} alt={titulo} />}
    </div>
  )
}

export function LogoLateral() {
  const mini = useLateral((s) => s.recolhida)
  const { logo, logo_escuro } = useSite()
  // (recortada já com a lateral aberta: ao recolher, a letra está pronta)
  useLetra(urlMarca(logo))
  useLetra(urlMarca(logo_escuro))
  return mini ? <LetraLogo senao={<Logo />} /> : <Logo />
}

/** Fica na borda, no canto de cima da lateral, no mesmo lugar nos dois tamanhos. */
export function BotaoLateral() {
  const mini = useLateral((s) => s.recolhida)
  const txt = mini ? 'Abrir as etapas' : 'Recolher as etapas'
  return (
    <button type="button" className="ladobt" aria-expanded={!mini} aria-controls="etapas" aria-label={txt} title={txt + (mini ? '' : ': ficam só as miniaturas, e o editor ganha espaço')} onClick={alternarLateral}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M14.4 6.4L8.8 12l5.6 5.6" />
      </svg>
    </button>
  )
}

interface Dica {
  nome: string
  sub: string
  x: number
  y: number
}
/** O nome da miniatura embaixo do mouse (ou do teclado), ao lado da lateral. Vai no fim da <aside>: é dela que ele ouve. */
export function DicaLateral() {
  const mini = useLateral((s) => s.recolhida)
  const ref = useRef<HTMLElement>(null)
  const [d, setD] = useState<Dica | null>(null)
  useEffect(() => {
    const lado = ref.current?.parentElement
    if (!mini || !lado) return
    const ver = (e: Event) => {
      const a = (e.target as Element).closest<HTMLElement>('[data-dica]')
      if (!a || (e.type === 'focusin' && !a.matches(':focus-visible'))) return setD(null)
      const r = a.getBoundingClientRect()
      setD({ nome: a.dataset.dica!, sub: a.dataset.sub ?? '', x: lado.getBoundingClientRect().left + MINI, y: r.top + r.height / 2 })
    }
    const fim = () => setD(null)
    const liga = (f: typeof lado.addEventListener) => {
      f.call(lado, 'pointerover', ver)
      f.call(lado, 'focusin', ver)
      for (const t of ['pointerleave', 'focusout', 'scroll', 'pointerdown']) f.call(lado, t, fim)
    }
    liga(lado.addEventListener)
    return () => {
      liga(lado.removeEventListener)
      setD(null)
    }
  }, [mini])
  return (
    <>
      <i ref={ref} hidden />
      {d &&
        createPortal(
          <div className="ladodica" role="presentation" style={{ left: d.x, top: d.y }}>
            <b>{d.nome}</b>
            {d.sub && <small>{d.sub}</small>}
          </div>,
          document.body,
        )}
    </>
  )
}
