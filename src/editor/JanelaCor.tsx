// As cores da abertura (e do encerramento) à mão: todas à vista nos controles, com o nome do que cada uma pinta, e a janelinha que troca uma delas.
// Ela se abre num clique na cor, num elemento da prévia (vinhetaNaTela.ts) ou no botão de cor do texto que está sendo escrito (TextoNaPrevia.tsx).
import { emTres } from '../core/kits'
import { useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import type { LadoVinheta, Vinheta } from '../core/vinheta'
import { BotaoFechar } from './BotaoFechar'
import { Traco } from './ControleVoz'
import { abrirCor, apontarCor, asCores, fecharCor, nomeDaVaga, useCorDela, vagasDe, type Ancora, type Vaga } from './coresVinheta'
import { useCoresDe } from './coresVivas'
import { IC_CERTO } from './iconesEdicao'
import { variadas } from './mapaCores'
import { useMarca } from './marca'
import { IC_DESFAZ } from './OutrosTextos'
import { IC_PALETA, usePainelCores } from './PainelCores'
import { Quadro, Uma } from './SeletorCores'
import { useEditor } from './store'
import { useTelaCheia } from './telaCheia'
import { modeloDe } from './vinhetaDesenho'
import { coresDoModeloDe, deixarNaTela, mudarModelo, useVinheta } from './vinhetas'
import './janelaCor.css'

export const ancoraDe = (el: HTMLElement): Ancora => {
  const r = el.getBoundingClientRect()
  return { x0: r.left, y0: r.top, x1: r.right, y1: r.bottom }
}
const abrirPaletas = (lado: LadoVinheta, de: HTMLElement) => {
  fecharCor()
  usePainelCores.setState({ lado, de }, true)
}

/** Todas num cartão só. O mouse em cima de uma mostra, na prévia, o que ela pinta; o clique a troca. */
export function CoresDaVinheta({ lado, v }: { lado: LadoVinheta; v: Vinheta }) {
  const aberta = useCorDela((s) => (s.aberta?.lado === lado ? s.aberta.vaga : null))
  const paletas = usePainelCores((s) => s?.lado === lado)
  const q = asCores(v)
  useEffect(() => () => apontarCor(lado, null), [lado])
  return (
    <div className="corlin" role="group" aria-label="Cores">
      {vagasDe(v).map(([k, n, nome]) => (
        <button
          key={k}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={aberta === k}
          aria-label={nome + ': trocar'}
          title={'Trocar a ' + nome.toLowerCase()}
          style={{ '--c': q[k] } as CSSProperties}
          onPointerEnter={() => apontarCor(lado, k)}
          onPointerLeave={() => apontarCor(lado, null)}
          onClick={(e) => (aberta === k ? fecharCor() : abrirCor(lado, k, ancoraDe(e.currentTarget)))}
        >
          <i />
          <span>{n}</span>
        </button>
      ))}
      <button
        type="button"
        className="corpal"
        aria-haspopup="dialog"
        aria-expanded={paletas}
        title="Paletas prontas e as cores do seu logo"
        onClick={(e) => (paletas ? usePainelCores.setState(null, true) : abrirPaletas(lado, e.currentTarget))}
      >
        <i>
          <Traco d={IC_PALETA} />
        </i>
        <span>Paletas</span>
      </button>
    </div>
  )
}

export function JanelaCor() {
  const a = useCorDela((s) => s.aberta)
  // (saiu da etapa: fecha)
  useEffect(() => () => void fecharCor(), [])
  return a && createPortal(<Janela {...a} />, document.body)
}

const BEIRA = 8
/** Ao lado do que foi clicado, inteira na tela: um botão a quer em cima dele; a prévia, do lado de fora. */
export function lugarDaCor({ x0, y0, x1, y1, x }: Ancora, w: number, h: number): { left: number; top: number } {
  const [L, A] = [innerWidth - w - BEIRA, innerHeight - h - BEIRA]
  const dentro = (n: number, max: number) => Math.max(BEIRA, Math.min(max, n))
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2]
  const lados = [
    { left: x1 + 12, top: dentro(cy - h * 0.4, A) },
    { left: x0 - 12 - w, top: dentro(cy - h * 0.4, A) },
  ]
  const altos = [
    { left: dentro(cx - w / 2, L), top: y0 - 10 - h },
    { left: dentro(cx - w / 2, L), top: y1 + 10 },
  ]
  const cabe = (p: { left: number; top: number }) => p.left >= BEIRA && p.left <= L && p.top >= BEIRA && p.top <= A
  const achado = (x == null ? [...altos, ...lados] : lados).find(cabe)
  if (achado) return achado
  // (com a prévia na tela toda: do lado do clique em que há espaço)
  const p = x ?? cx
  return { left: p + 34 <= L ? p + 34 : dentro(p - 34 - w, L), top: dentro(cy - h * 0.4, A) }
}

function Janela({ lado, vaga, de }: { lado: LadoVinheta; vaga: Vaga; de: Ancora }) {
  const { v } = useVinheta(lado)
  const m = v.modelo
  const M = modeloDe(m)
  const q = asCores(v)
  const auto = vaga === 'cf' || vaga === 'ct'
  const dele = vaga === 'cf' || vaga === 'ct' ? undefined : coresDoModeloDe(m)[vaga]
  const mudou = m[vaga] !== dele
  const muda = (c?: string) => {
    mudarModelo(lado, { [vaga]: c })
    deixarNaTela(lado)
  }
  const marca = useMarca((s) => s.cores)
  const doLogo = useCoresDe(m.logo?.url)
  const doVideo = useCoresDe(useEditor((s) => s.fontes[0]?.thumb))
  const prontas = variadas([...marca, ...(doLogo ?? []), ...emTres(M.cores), ...(m.arte ? [m.arte.kit.cores.extra] : []), ...(doVideo ?? []), '#ffffff', '#101014', '#ffd23f', '#ff3b5c', '#2f6bff', '#0fb58a'], 10)

  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const { left, top } = lugarDaCor(de, el.offsetWidth, el.offsetHeight)
    el.style.left = left + 'px'
    el.style.top = top + 'px'
  }, [de])
  // (entrar na tela cheia ou sair dela muda tudo de lugar)
  useEffect(() => useTelaCheia.subscribe(() => void fecharCor()), [])
  // ao abrir, a prévia mostra por um instante o que esta cor pinta
  useEffect(() => {
    apontarCor(lado, vaga)
    const h = setTimeout(() => apontarCor(lado, null), 750)
    return () => clearTimeout(h)
  }, [lado, vaga])
  useEffect(() => {
    // (na prévia, quem decide é o clique: noutro elemento, ela só troca de cor)
    const fora = (e: globalThis.PointerEvent) => !(e.target as HTMLElement).closest('.corjan, .corlin, .prev .vinov') && fecharCor()
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      fecharCor()
    }
    addEventListener('pointerdown', fora, true)
    addEventListener('keydown', esc, true)
    return () => {
      removeEventListener('pointerdown', fora, true)
      removeEventListener('keydown', esc, true)
    }
  }, [])

  return (
    // (os atalhos do editor não valem enquanto ela escreve o código da cor)
    <div ref={ref} className="trpainel corjan pr-local" role="dialog" aria-label={nomeDaVaga(vaga)} onKeyDown={(e) => e.stopPropagation()}>
      <div className="trtopo">
        <div className="corjvagas" role="group" aria-label="Qual cor">
          {vagasDe(v).map(([k, n]) => (
            <button key={k} type="button" aria-pressed={k === vaga} style={{ '--c': q[k] } as CSSProperties} onPointerEnter={() => apontarCor(lado, k)} onPointerLeave={() => apontarCor(lado, null)} onClick={() => abrirCor(lado, k, de)}>
              <i />
              <span>{n}</span>
            </button>
          ))}
        </div>
        <BotaoFechar aoClicar={fecharCor} />
      </div>
      <Quadro key={vaga} cor={q[vaga]} mudar={muda} />
      <div className="corjuma">
        <Uma key={vaga} nome={nomeDaVaga(vaga)} cor={q[vaga]} on={false} abrir={() => undefined} mudar={muda} />
        {mudou && (
          <button type="button" title={auto ? 'Voltar para a cor automática' : 'Voltar à cor do modelo'} aria-label={auto ? 'Voltar para a cor automática' : 'Voltar à cor do modelo'} onClick={() => muda(dele)}>
            <Traco d={IC_DESFAZ} />
          </button>
        )}
      </div>
      <div className="corjprontas" role="group" aria-label="Cores prontas">
        {prontas.map((c) => (
          <button key={c} type="button" style={{ '--c': c } as CSSProperties} aria-pressed={c === q[vaga].toLowerCase()} aria-label={'Usar ' + c.toUpperCase()} title={c.toUpperCase()} onClick={() => muda(c)}>
            {c === q[vaga].toLowerCase() && <Traco d={IC_CERTO} />}
          </button>
        ))}
      </div>
      <button type="button" className="vzlink corjpal" onClick={() => abrirPaletas(lado, document.querySelector<HTMLElement>('.corpal') ?? document.querySelector<HTMLElement>('.pool') ?? document.body)}>
        Ver as paletas prontas
      </button>
    </div>
  )
}
