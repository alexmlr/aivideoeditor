// Alças da linha do tempo, em todas as etapas:
// - a borda de cima do bloco (em Mídias, Trilha Sonora, Efeitos e Motion): arrastar para cima aumenta a altura (até o dobro), e para baixo
//   diminui. As faixas crescem ou encolhem juntas, e os blocos de cima ficam com o resto;
// - a borda esquerda do medidor de pico: arrastar para a esquerda alarga o medidor (até o dobro).
// As duas medidas ficam guardadas, valem em todas as etapas e grudam no tamanho de sempre ao passar perto dele.
import { useLayoutEffect, useRef } from 'react'

/** Quanto a pessoa aumentou (ou diminuiu, com o sinal de menos) a linha do tempo (px). */
const CHAVE_ALTURA = 'edv-altura-faixas'
const CHAVE_MEDIDOR = 'edv-largura-medidor'
/** Largura de sempre do medidor de pico (px); a alça vai até o dobro. */
export const MEDIDOR_BASE = 125
/** Altura que sobra para os blocos de cima, no mínimo (px); no Motion horizontal, para a prévia do mesmo cartão. */
const CIMA_MIN = 300
const PREVIA_MIN = 200
/** A menor altura do bloco da linha do tempo (px): a que ele tem numa janela baixa. */
const LINHA_MIN = 238
/** Perto disto (px) do tamanho de sempre, a alça gruda nele. */
const IMA = 14

const lerPx = (k: string, menor = false) => {
  try {
    const n = Number(localStorage.getItem(k))
    return n > 0 || (menor && n < 0) ? n : 0
  } catch {
    return 0
  }
}
const guardarPx = (k: string, n: number) => {
  try {
    if (n) localStorage.setItem(k, String(Math.round(n)))
    else localStorage.removeItem(k)
  } catch {
    /* sem localStorage: vale só até recarregar */
  }
}
/** As medidas ficam em variáveis do CSS na raiz: todas as linhas do tempo (e medidores) acompanham sem redesenhar. */
const naRaiz = (nome: string, px: number) => {
  if (px) document.documentElement.style.setProperty(nome, Math.round(px) + 'px')
  else document.documentElement.style.removeProperty(nome)
}

const porAltura = (px: number) => naRaiz('--tlalt', px)

/** A altura escolhida (guardada) e a que está na tela: numa janela com menos espaço, a da tela fica entre o mínimo e o que cabe. */
let alturaEscolhida = lerPx(CHAVE_ALTURA, true)
let altura = alturaEscolhida
let medidor = lerPx(CHAVE_MEDIDOR)
porAltura(altura)
naRaiz('--mdl', medidor)

// a prévia e as colunas recalculam o tamanho (no mesmo quadro, no máximo uma vez)
let avisoQ = 0
const avisarTamanho = () => {
  cancelAnimationFrame(avisoQ)
  avisoQ = requestAnimationFrame(() => dispatchEvent(new Event('resize')))
}

interface Medida {
  v0: number
  min: number
  max: number
  padrao: number
  /** Só na altura: até onde cabe sem apertar demais os blocos de cima. */
  cabe?: number
}

/** Uma alça: arrastar para cima (eixo y) ou para a esquerda (eixo x) aumenta; dois cliques voltam ao padrão. */
function Alca({ classe, eixo, rotulo, medir, aplicar, fim, montou }: { classe: string; eixo: 'x' | 'y'; rotulo: string; medir: (el: HTMLElement) => Medida; aplicar: (v: number) => void; fim: (v: number) => void; montou?: (el: HTMLElement) => () => void }) {
  const ini = useRef<{ p: number; m: Medida; v: number; mexeu: boolean; el: HTMLElement } | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => (montou && ref.current ? montou(ref.current) : undefined), [montou])
  const corpo = eixo === 'y' ? 'ajustandoalt' : 'ajustandorot'
  const soltar = () => {
    const i = ini.current
    ini.current = null
    document.body.classList.remove(corpo)
    i?.el.classList.remove('arr', 'ima')
    if (i?.mexeu) fim(i.v)
  }
  const pos = (e: React.PointerEvent) => (eixo === 'y' ? e.clientY : e.clientX)
  return (
    <div
      ref={ref}
      className={classe}
      role="separator"
      aria-orientation={eixo === 'y' ? 'horizontal' : 'vertical'}
      aria-label={rotulo}
      tabIndex={0}
      title={rotulo + ' (arraste; dois cliques voltam ao padrão)'}
      onPointerDown={(e) => {
        if (e.button) return
        e.preventDefault()
        e.stopPropagation()
        e.currentTarget.setPointerCapture(e.pointerId)
        const m = medir(e.currentTarget)
        ini.current = { p: pos(e), m, v: m.v0, mexeu: false, el: e.currentTarget }
      }}
      onPointerMove={(e) => {
        const i = ini.current
        if (!i || (!i.mexeu && Math.abs(pos(e) - i.p) < 3)) return
        if (!i.mexeu) {
          i.mexeu = true
          document.body.classList.add(corpo)
          i.el.classList.add('arr')
        }
        let v = Math.max(i.m.min, Math.min(i.m.max, i.m.v0 + i.p - pos(e)))
        const ima = Math.abs(v - i.m.padrao) <= IMA
        if (ima) v = i.m.padrao
        i.el.classList.toggle('ima', ima)
        i.v = v
        aplicar(v)
      }}
      onPointerUp={soltar}
      onLostPointerCapture={soltar}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => {
        e.stopPropagation()
        const m = medir(e.currentTarget)
        aplicar(m.padrao)
        fim(m.padrao)
      }}
    />
  )
}

/** Quanto a linha do tempo pode crescer (até o dobro do bloco, sem deixar os blocos de cima menores que o mínimo) e diminuir. */
function medirAltura(el: HTMLElement): Medida {
  const bloco = el.parentElement!
  const faixa = bloco.classList.contains('vstrip')
  const h = (s: string) => bloco.querySelector<HTMLElement>(s)?.offsetHeight ?? 0
  // a altura de sempre do bloco: sem o que a pessoa mudou
  if (altura) porAltura(0)
  const base = faixa ? bloco.offsetHeight : h('.tlhead') + h('.tscroll')
  if (altura) porAltura(altura)
  let cima: number
  if (faixa) {
    // o que está em cima da faixa, na mesma grade (a linha de cima encolhe)
    const grade = bloco.closest<HTMLElement>('.main, .ugrid') ?? bloco.parentElement!
    const cs = getComputedStyle(grade)
    cima = bloco.getBoundingClientRect().top - grade.getBoundingClientRect().top - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.rowGap) || 0)
  } else {
    // Motion horizontal: a prévia é medida por código (TelaEdicao) depois de cada mudança; aqui conta o tamanho que ela vai
    // ter, pela mesma conta (a altura dela + o que sobra na coluna), sem esperar ela mudar
    const col = bloco.closest<HTMLElement>('.left')
    let livre = 0
    if (col) {
      const filhos = [...col.children].filter((c) => (c as HTMLElement).offsetParent !== null) as HTMLElement[]
      const gap = parseFloat(getComputedStyle(col).rowGap) || 12
      livre = col.clientHeight - filhos.reduce((a, c) => a + c.offsetHeight, 0) - gap * Math.max(0, filhos.length - 1) - 2
    }
    cima = h('.prev') + livre
  }
  const max = Math.max(0, Math.min(base, altura + cima - (faixa ? CIMA_MIN : PREVIA_MIN)))
  return { v0: altura, min: faixa ? Math.min(0, LINHA_MIN - base) : 0, max: Math.max(max, Math.min(altura, base)), padrao: 0, cabe: max }
}

/**
 * Ao abrir a etapa (e quando a janela muda de tamanho): a altura escolhida, até o que cabe aqui. Primeiro põe a escolhida e
 * mede; se não couber, fica no máximo daqui (a escolhida continua guardada para as etapas com mais espaço).
 */
function ajustarAoEspaco(el: HTMLElement) {
  const caber = () => {
    if (document.body.classList.contains('ajustandoalt')) return
    if (altura !== alturaEscolhida) {
      altura = alturaEscolhida
      porAltura(altura)
    }
    // a prévia pode ter parado num tamanho mínimo do CSS: mede de novo depois de ajustar (poucas voltas)
    let troquei = false
    for (let k = 0; k < 3; k++) {
      const { min, cabe = Infinity } = medirAltura(el)
      const v = Math.round(Math.max(min, Math.min(cabe, altura)))
      if (v === Math.round(altura)) break
      altura = v
      porAltura(altura)
      troquei = true
    }
    if (troquei) avisarTamanho()
  }
  caber()
  let q = 0
  const mudou = () => {
    cancelAnimationFrame(q)
    q = requestAnimationFrame(caber)
  }
  addEventListener('resize', mudou)
  return () => {
    cancelAnimationFrame(q)
    removeEventListener('resize', mudou)
  }
}

/** A linha do tempo e o medidor de volta ao tamanho de sempre (Configurações). */
export function alturaPadrao() {
  altura = alturaEscolhida = medidor = 0
  guardarPx(CHAVE_ALTURA, 0)
  guardarPx(CHAVE_MEDIDOR, 0)
  porAltura(0)
  naRaiz('--mdl', 0)
  avisarTamanho()
}

/** Borda de cima da linha do tempo: arrastar para cima aumenta a altura do bloco (e das faixas), e para baixo diminui. */
export function AlcaLinha() {
  return (
    <Alca
      classe="tlalca"
      eixo="y"
      rotulo="Altura da linha do tempo"
      medir={medirAltura}
      aplicar={(v) => {
        altura = v
        porAltura(v)
        avisarTamanho()
      }}
      fim={(v) => {
        altura = v
        alturaEscolhida = v
        guardarPx(CHAVE_ALTURA, v)
        avisarTamanho()
      }}
      montou={ajustarAoEspaco}
    />
  )
}

/** Borda esquerda do medidor de pico: arrastar para a esquerda alarga o medidor (até o dobro). */
export function AlcaMedidor() {
  const larg = (v: number) => (v <= MEDIDOR_BASE ? 0 : v)
  return (
    <Alca
      classe="mdalca"
      eixo="x"
      rotulo="Largura do medidor"
      medir={(el) => ({ v0: el.parentElement?.offsetWidth || MEDIDOR_BASE, min: MEDIDOR_BASE, max: MEDIDOR_BASE * 2, padrao: MEDIDOR_BASE })}
      aplicar={(v) => {
        medidor = larg(v)
        naRaiz('--mdl', medidor)
        avisarTamanho()
      }}
      fim={(v) => {
        medidor = larg(v)
        guardarPx(CHAVE_MEDIDOR, medidor)
      }}
    />
  )
}
