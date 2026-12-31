// As cores da abertura (e do encerramento): o botão que mostra as de agora e o painel em que a pessoa escolhe uma paleta, pega as do logo dela
// ou muda cor por cor. O fundo e o texto começam automáticos: cada modelo tira os dele das outras duas. Tudo aparece na amostra, nos cartões e na prévia
// enquanto ela mexe.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { create } from 'zustand'
import { contraste, terceiraCor, type Esquema } from '../core/kits'
import type { LadoVinheta, ModeloVinheta, Vinheta } from '../core/vinheta'
import { BotaoFechar } from './BotaoFechar'
import { Traco } from './ControleVoz'
import { apontarCor, asCores, daPaleta, vagasDe, type Cores, type Vaga } from './coresVinheta'
import { useCoresDe } from './coresVivas'
import { Imagem, Quadro, Uma } from './SeletorCores'
import { useEditor } from './store'
import { coresDoFundo, modeloDe } from './vinhetaDesenho'
import { coresDoModelo, coresDoModeloDe, mostrarVinheta, mudarModelo, useVinheta } from './vinhetas'
import './painelCores.css'

export const IC_PALETA = 'M12 3.5a8.5 8.5 0 0 0 0 17c1.3 0 2-.9 2-1.9 0-1.3-1-1.6-1-2.7 0-.9.7-1.6 1.7-1.6h2.1a3.7 3.7 0 0 0 3.7-3.7C20.5 6.5 16.7 3.5 12 3.5zM7.8 12.5h.01M8.8 8.5h.01M12.7 6.9h.01M16.5 8.7h.01'
const IC_SETA = 'M9.5 6l6 6-6 6'
const IC_X = 'M7 7l10 10M17 7L7 17'

interface PaletaPronta extends Cores {
  n: string
}
/** As prontas: primeiro as que deixam o fundo com o modelo, depois as que já trazem o fundo e o texto. */
export const PALETAS: PaletaPronta[] = [
  { n: 'Violeta e azul', c1: '#7a5cff', c2: '#19b4ff', c3: '#ff7ac6' },
  { n: 'Rosa e laranja', c1: '#ff4f8b', c2: '#ff9a3d', c3: '#ffd84d' },
  { n: 'Verde e limão', c1: '#0fb58a', c2: '#c6f23c', c3: '#1f7ae0' },
  { n: 'Vermelho e amarelo', c1: '#ff3b3b', c2: '#ffd23f', c3: '#ff8ab5' },
  { n: 'Grafite e branco', c1: '#3b4054', c2: '#eef0f7', c3: '#5b8cff' },
  { n: 'Noite neon', c1: '#ff2d95', c2: '#00e5ff', c3: '#ffe14a', cf: '#0b0718', ct: '#ffffff' },
  { n: 'Oceano', c1: '#0a84ff', c2: '#5ce1e6', c3: '#a58bff', cf: '#04142e', ct: '#eaf6ff' },
  { n: 'Floresta', c1: '#3fa56b', c2: '#e3b448', c3: '#d9674a', cf: '#10201a', ct: '#f4f1e4' },
  { n: 'Pôr do sol', c1: '#ff6b35', c2: '#ffc45c', c3: '#e0457b', cf: '#2a1130', ct: '#fff4ea' },
  { n: 'Preto e dourado', c1: '#d4af37', c2: '#f4e3a1', c3: '#9c6b2f', cf: '#0c0a07', ct: '#fff8e1' },
  { n: 'Lima no escuro', c1: '#c8f135', c2: '#ffffff', c3: '#5ee0c1', cf: '#15171a', ct: '#f5f7f2' },
  { n: 'Aurora boreal', c1: '#00c2a8', c2: '#8a7bff', c3: '#f58bd1', cf: '#071a1f', ct: '#e9fffb' },
  { n: 'Creme e terracota', c1: '#c8553d', c2: '#f2a65a', c3: '#5f7f63', cf: '#f7efe2', ct: '#2b1d14' },
  { n: 'Lilás e menta', c1: '#7c66f5', c2: '#5fd6b1', c3: '#ff9ec4', cf: '#f4f1ff', ct: '#211a3c' },
  { n: 'Cereja', c1: '#d7263d', c2: '#ff8fa3', c3: '#f2b134', cf: '#fff1f3', ct: '#3a0a14' },
  { n: 'Pêssego', c1: '#ff7a59', c2: '#ffb59e', c3: '#6fae9a', cf: '#fff3ec', ct: '#3b1a12' },
  { n: 'Azul de empresa', c1: '#1d4ed8', c2: '#38bdf8', c3: '#f5a623', cf: '#f3f7ff', ct: '#0b1b3b' },
  { n: 'Concreto', c1: '#ff5a1f', c2: '#8d93a3', c3: '#2b3a67', cf: '#e8e9ee', ct: '#15171c' },
]
/** Quantas o painel mostra, contando as da pessoa (do logo e do vídeo) e a do modelo. */
const VISTAS = 20
/** Abaixo disto o texto quase some no fundo (o contraste, de 1 a 21). */
const MIN_CONTRASTE = 2.4

const iguais = (a: Cores, b: Cores) => a.c1 === b.c1 && a.c2 === b.c2 && a.c3 === b.c3 && a.cf === b.cf && a.ct === b.ct
const doModelo = (m: ModeloVinheta) => coresDoModelo(m) && !m.cf && !m.ct

/** O painel aberto: de que lado e o lugar do botão que o abriu. */
export const usePainelCores = create<{ lado: LadoVinheta; de: HTMLElement } | null>(() => null)
const fechar = () => usePainelCores.setState(null, true)

/** As cores de agora, num botão que abre o painel. */
export function BotaoCores({ lado, v }: { lado: LadoVinheta; v: Vinheta }) {
  const aberto = usePainelCores((s) => s?.lado === lado)
  const m = v.modelo
  const q = asCores(v)
  const nome = doModelo(m) ? 'Do modelo' : (PALETAS.find((p) => iguais(daPaleta(m, p), m))?.n ?? 'Do seu jeito')
  return (
    <button
      type="button"
      className={'intcor' + (aberto ? ' on' : '')}
      aria-haspopup="dialog"
      aria-expanded={aberto}
      title="Escolher as cores"
      onClick={(e) => (aberto ? fechar() : usePainelCores.setState({ lado, de: e.currentTarget }, true))}
    >
      <i aria-hidden="true">
        {vagasDe(v).map(([k]) => (
          <span key={k} style={{ '--c': q[k] } as CSSProperties} />
        ))}
      </i>
      <span>
        <b>Cores</b>
        <small>{nome}</small>
      </span>
      <Traco d={IC_SETA} />
    </button>
  )
}

export function PainelCores() {
  const p = usePainelCores()
  // (saiu da aba: fecha)
  useEffect(() => fechar, [])
  return p && createPortal(<Painel key={p.lado} lado={p.lado} de={p.de} />, document.body)
}

const LARG = 590
const LARG_MIN = 500
/** Ao lado da coluna em que a abertura está sendo montada, sem tapar a amostra; sem espaço ali, por cima da prévia (que ainda não mostra a abertura). */
function lugar(de: HTMLElement, dentro: boolean): { left: number; width: number } {
  const bloco = (de.closest('.intlado') ?? de.closest('.pool') ?? de).getBoundingClientRect()
  const pool = (de.closest('.pool') ?? de).getBoundingClientRect()
  const direita = innerWidth - 8 - (bloco.right + 10)
  if (direita >= LARG_MIN) return { left: bloco.right + 10, width: Math.min(LARG, direita) }
  const esquerda = pool.left - 18
  if (!dentro && esquerda >= LARG_MIN) return { left: Math.max(8, pool.left - 10 - Math.min(LARG, esquerda)), width: Math.min(LARG, esquerda) }
  const width = Math.min(LARG, innerWidth - 16)
  return { left: innerWidth - 8 - width, width }
}

function Painel({ lado, de }: { lado: LadoVinheta; de: HTMLElement }) {
  const { v, dentro } = useVinheta(lado)
  const m = v.modelo
  const M = modeloDe(m)
  const q = asCores(v)
  const [qual, setQual] = useState<Vaga>('c1')
  const muda = (p: Partial<Cores>) => {
    mudarModelo(lado, p)
    mostrarVinheta(lado)
  }
  const doVideo = useCoresDe(useEditor((s) => s.fontes[0]?.thumb))
  const doLogo = useCoresDe(m.logo?.url)
  const dela = (n: string, [c1, c2, c3]: Esquema): PaletaPronta => ({ n, c1, c2, c3, cf: undefined, ct: undefined })
  // (numa arte da pessoa, os detalhes já são os da arte)
  const minhas = [m.arte ? dela('Do modelo', M.cores) : { n: 'Do modelo', ...coresDoModeloDe(M) }, ...(doLogo ? [dela('Do seu logo', doLogo)] : []), ...(doVideo ? [dela('Do seu vídeo', doVideo)] : [])]
  const paletas = [...minhas, ...PALETAS].slice(0, VISTAS).map((p, i) => ({ n: p.n, ...(i ? daPaleta(m, p) : p) }))
  const on = doModelo(m) ? 0 : paletas.findIndex((p, i) => i > 0 && iguais(p, m))

  const ref = useRef<HTMLDivElement>(null)
  const [onde] = useState(() => lugar(de, dentro))
  useLayoutEffect(() => {
    // na altura do botão, inteiro na tela
    const el = ref.current
    if (!el) return
    const r = de.getBoundingClientRect()
    el.style.top = Math.max(8, Math.min(innerHeight - el.offsetHeight - 8, r.top + r.height / 2 - el.offsetHeight * 0.62)) + 'px'
  }, [de])
  useEffect(() => {
    const fora = (e: globalThis.PointerEvent) => !(e.target as HTMLElement).closest('.corpainel, .corjan, .intcor, .prev, .prevbarra, .transport, .intcampos, .abajustes, .abamostra') && fechar()
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      fechar()
    }
    addEventListener('pointerdown', fora, true)
    addEventListener('keydown', esc, true)
    return () => {
      removeEventListener('pointerdown', fora, true)
      removeEventListener('keydown', esc, true)
    }
  }, [])

  const some = !!m.ct && (!m.foto || M.emoldura) && !v.midia && contraste(q.ct, q.cf) < MIN_CONTRASTE
  const nome = lado === 'abre' ? 'Cores da abertura' : 'Cores do encerramento'
  return (
    <div ref={ref} className="trpainel corpainel pr-local" role="dialog" aria-label={nome} style={{ left: onde.left, width: onde.width }}>
      <div className="trtopo">
        <span className="blic" aria-hidden="true">
          <Traco d={IC_PALETA} />
        </span>
        <div>
          <b>{nome}</b>
          <span>Uma paleta pronta, as do seu logo ou cor por cor</span>
        </div>
        <BotaoFechar aoClicar={fechar} />
      </div>
      <div className="cordois">
        <div>
          <div className="corpals" role="radiogroup" aria-label="Paletas">
            {paletas.map((p, i) => {
              const { cf, ct } = coresDoFundo(M, p)
              return (
                <button
                  key={p.n}
                  type="button"
                  role="radio"
                  aria-checked={i === on}
                  aria-label={p.n}
                  title={p.n}
                  style={{ '--f': cf, '--t': p.ct ?? ct, '--c': p.c1, '--d': p.c2, '--e': p.c3 ?? terceiraCor([p.c1, p.c2]) } as CSSProperties}
                  onClick={() => muda({ c1: p.c1, c2: p.c2, c3: p.c3, cf: p.cf, ct: p.ct })}
                >
                  <b>Aa</b>
                  <i />
                  <i />
                  <i />
                </button>
              )
            })}
          </div>
          <p className="corqual" aria-live="polite">
            {on >= 0 ? paletas[on].n : 'Do seu jeito'}
          </p>
          <Imagem atual={q[qual]} aoLer={([c1, c2 = '#ffffff', c3]) => (setQual('c1'), muda(daPaleta(m, { ...m, c1, c2, c3 })))} usar={(c) => muda({ [qual]: c })} />
        </div>
        <div>
          <div className="corvagas">
            {vagasDe(v).map(([k, n]) => {
              const auto = k === 'cf' || k === 'ct'
              return (
                <div key={k} className="corvaga" onPointerEnter={() => apontarCor(lado, k)} onPointerLeave={() => apontarCor(lado, null)}>
                  <Uma nome={n} cor={q[k]} on={qual === k} abrir={() => setQual(k)} mudar={(c) => muda({ [k]: c })} />
                  {(auto || (k === 'c3' && m.arte)) && m[k] && (
                    <button type="button" aria-label={n + ': voltar para a ' + (auto ? 'automática' : 'da arte')} title={'Voltar para a cor ' + (auto ? 'automática' : 'da arte')} onClick={() => muda({ [k]: undefined })}>
                      <Traco d={IC_X} />
                    </button>
                  )}
                  {auto && !m[k] && <em title="Automática: o modelo tira esta cor das outras">auto</em>}
                </div>
              )
            })}
          </div>
          <Quadro key={qual} cor={q[qual]} mudar={(c) => muda({ [qual]: c })} />
          {some && (
            <p className="coraviso" role="status">
              Este texto quase some neste fundo.
            </p>
          )}
        </div>
      </div>
      <footer className="trpe">
        <button type="button" className="trremover" disabled={doModelo(m)} onClick={() => muda({ ...coresDoModeloDe(m), cf: undefined, ct: undefined })}>
          Voltar às do modelo
        </button>
        <button type="button" className="trok" onClick={fechar}>
          Pronto
        </button>
      </footer>
    </div>
  )
}
