// Passar o mouse numa etapa, numa aba ou num botão que tenha data-zivo abre ao lado um cartão em que o Zivo mostra como aquilo funciona e fala o
// que fazer ali (dicas.ts). Não atrapalha o clique: ele some ao clicar, rolar, digitar ou sair de cima. Desliga na chave "Dicas", ao lado de
// "Como funciona", ou em Configurações, Aparência.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { CenaViva } from './Cena'
import { AcaoSem } from './AcoesSem'
import { FALAS_SEM, semMascote } from './cenasSem'
import { DICAS, temDica, type IdDica } from './dicas'
import { useLateral } from './lateral'
import { usePref } from './preferencias'
import './dicaZivo.css'

/** (só o bastante para não piscar quando o mouse está de passagem) */
const ESPERA = 140
/** Nos botões de cada fala do roteiro o mouse passa o tempo todo: a dica só abre se ele parar ali. */
const ESPERA_FALA = 480
/** Com uma aberta, a do lado abre ainda mais rápido. */
const SEGUIDA = 60
/** Entre o cartão e o que ele explica, e entre ele e a borda da tela. */
const VAO = 14
const BORDA = 12

interface Aberta {
  id: IdDica
  alvo: HTMLElement
}

export function DicaZivo() {
  const ligada = usePref((s) => s.dicas)
  const [d, setD] = useState<Aberta | null>(null)
  useEffect(() => {
    if (!ligada) return
    let t = 0
    let alvo: HTMLElement | null = null
    let aberta = false
    // (clicou: aquela dica só volta depois de o mouse sair dali. Vale pelo nome e pelo lugar do mouse: ao clicar, o botão pode ser refeito na tela)
    let calada: string | undefined
    let ali = [0, 0]
    let fechou = 0
    // (pelo teclado, só para quem chega andando: o foco que volta a um botão, ao fechar uma janela ou a pesquisa com Esc, não abre nada)
    let andou = false
    const abre = (el: HTMLElement, ms: number) => {
      clearTimeout(t)
      t = window.setTimeout(() => {
        const id = el.dataset.zivo
        if (!el.isConnected || !temDica(id)) return
        aberta = true
        setD({ id, alvo: el })
      }, ms)
    }
    const fecha = () => {
      clearTimeout(t)
      alvo = null
      if (!aberta) return
      aberta = false
      fechou = performance.now()
      setD(null)
    }
    const sobre = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || e.buttons) return
      const el = (e.target as Element).closest?.<HTMLElement>('[data-zivo]') ?? null
      const id = el?.dataset.zivo
      if (id !== calada && Math.hypot(e.clientX - ali[0], e.clientY - ali[1]) > 3) calada = undefined
      if (el === alvo) return
      const seguida = aberta || performance.now() - fechou < 400
      fecha()
      if (!el || calada !== undefined) return
      alvo = el
      abre(el, el.closest('.row') ? ESPERA_FALA : seguida ? SEGUIDA : ESPERA)
    }
    const saiu = (e: PointerEvent) => !e.relatedTarget && fecha()
    const usou = (e: Event) => {
      andou = e instanceof KeyboardEvent && /^(Tab|Arrow|Home|End)/.test(e.key)
      const id = (e.target as Element).closest?.<HTMLElement>('[data-zivo]')?.dataset.zivo
      if (id && e instanceof MouseEvent) {
        calada = id
        ali = [e.clientX, e.clientY]
      }
      fecha()
    }
    const foco = (e: FocusEvent) => {
      const el = (e.target as Element).closest?.<HTMLElement>('[data-zivo]')
      if (!el || !andou || !el.matches(':focus-visible')) return
      fecha()
      alvo = el
      abre(el, ESPERA)
    }
    const o = { capture: true, passive: true } as const
    addEventListener('pointerover', sobre, o)
    addEventListener('pointerout', saiu, o)
    addEventListener('focusin', foco, o)
    addEventListener('focusout', fecha, o)
    addEventListener('blur', fecha)
    for (const n of ['pointerdown', 'keydown', 'wheel', 'dragstart'] as const) addEventListener(n, usou, o)
    return () => {
      clearTimeout(t)
      removeEventListener('pointerover', sobre, o)
      removeEventListener('pointerout', saiu, o)
      removeEventListener('focusin', foco, o)
      removeEventListener('focusout', fecha, o)
      removeEventListener('blur', fecha)
      for (const n of ['pointerdown', 'keydown', 'wheel', 'dragstart'] as const) removeEventListener(n, usou, o)
      setD(null)
    }
  }, [ligada])
  return d && <Cartao key={d.id} {...d} />
}

/** Ao lado, na lateral das etapas; nos outros lugares, embaixo (ou em cima, se não couber). */
function Cartao({ id, alvo }: Aberta) {
  const ref = useRef<HTMLDivElement>(null)
  const { n, fala, cena, ele = 46 } = DICAS[id]
  const zivo = usePref((s) => s.guia) === 'zivo'
  // (no Upload, com a área de soltar na tela: uma seta sai do canto do cartão e mostra o caminho até ela)
  const seta = id === 'up' && !!document.querySelector('.usolta')
  // (com a lateral recolhida só há o ícone: o nome precisa aparecer)
  const soIcone = useLateral((s) => s.recolhida) && !!alvo.closest('aside.side')
  useLayoutEffect(() => {
    const el = ref.current!
    // (na camada de cima da página: aparece também por cima de uma janela aberta)
    el.showPopover?.()
    const r = alvo.getBoundingClientRect()
    const { offsetWidth: w, offsetHeight: h } = el
    const cabe = (v: number, tam: number, tela: number) => Math.max(BORDA, Math.min(v, tela - tam - BORDA))
    const lado = !!alvo.closest('aside.side')
    let x = lado ? r.right + VAO : cabe(r.left + r.width / 2 - w / 2, w, innerWidth)
    let y = lado ? cabe(r.top + r.height / 2 - h / 2, h, innerHeight) : r.bottom + VAO
    let de = lado ? 'esq' : 'cima'
    // (nos botões da IA, em cima: embaixo deles fica o próximo passo ou o aviso de que os créditos não chegam)
    const daIA = alvo.classList.contains('vzgrad') && r.top - VAO - h >= BORDA
    if (!lado && (daIA || y + h > innerHeight - BORDA)) {
      if (r.top - VAO - h >= BORDA) [y, de] = [r.top - VAO - h, 'baixo']
      // (nem embaixo nem em cima: ao lado, onde houver mais espaço)
      else {
        y = cabe(r.top + r.height / 2 - h / 2, h, innerHeight)
        const direita = innerWidth - r.right > r.left
        x = cabe(direita ? r.right + VAO : r.left - VAO - w, w, innerWidth)
        de = direita ? 'esq' : 'dir'
      }
    }
    el.style.left = x + 'px'
    el.style.top = y + 'px'
    el.dataset.de = de
    // o bico aponta para o meio do que está sendo explicado
    const meio = de === 'esq' || de === 'dir' ? r.top + r.height / 2 - y : r.left + r.width / 2 - x
    el.style.setProperty('--bico', Math.max(26, Math.min(meio, (de === 'esq' || de === 'dir' ? h : w) - 26)) + 'px')
  }, [alvo])
  return (
    <div ref={ref} popover="manual" className="dzivo pr-api" role="tooltip">
      {zivo ? <CenaViva c={cena} ms={1500} /> : <div className="cncena"><AcaoSem k={id} /></div>}
      <strong className={zivo ? undefined : 'solto'} style={{ '--ele': (zivo ? ele : 50) + '%' } as CSSProperties}>
        {zivo ? fala : (FALAS_SEM[id] ?? semMascote(fala))}
      </strong>
      {soIcone && <b>{n}</b>}
      {seta && (
        <svg className="dzseta" viewBox="0 0 64 64" aria-hidden="true">
          <path d="M10 10l40 40M50 22v28H22" />
        </svg>
      )}
    </div>
  )
}
