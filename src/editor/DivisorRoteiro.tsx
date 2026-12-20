// Borda esquerda do roteiro (todas as etapas; no vídeo vertical, só onde há a coluna do meio): arrastar muda a largura dele e
// a coluna do meio (ou, no horizontal, a prévia) fica com a sobra. A largura guardada é a do texto, sem a coluna das caixinhas: assim ela vale igual nas duas etapas.
// O roteiro nunca fica mais estreito que o de sempre da etapa (a borda para e gruda nele); numa etapa em que a largura
// guardada é menor que a de sempre, vale a de sempre (TelaEdicao).
import { useRef } from 'react'
import { create } from 'zustand'

const CHAVE = 'edv-largura-roteiro'
/** Menor largura do texto (px). */
const TEXTO_MIN = 340
/** Menor largura dos blocos do lado: acompanha a janela (os mesmos valores das colunas, em cortes.css). */
const entre = (min: number, vw: number, max: number) => Math.max(min, Math.min(max, innerWidth * vw))
const meioMin = () => entre(260, 0.14, 340)
const previaMin = () => entre(300, 0.22, 420)

function ler(): number | null {
  try {
    const n = Number(localStorage.getItem(CHAVE))
    return n >= TEXTO_MIN ? n : null
  } catch {
    return null
  }
}

/** Largura do texto escolhida pelo usuário (null = a de sempre). */
export const useLargura = create<{ px: number | null }>(() => ({ px: ler() }))

function guardar(px: number | null) {
  useLargura.setState({ px })
  try {
    if (px == null) localStorage.removeItem(CHAVE)
    else localStorage.setItem(CHAVE, String(px))
  } catch {
    /* sem localStorage: vale só até recarregar */
  }
}

/** Perto disto (px) da largura de sempre, a borda gruda nela. */
const IMA = 16

const larguraTexto = (tela: HTMLElement) => {
  const caixas = tela.classList.contains('compool') ? parseFloat(getComputedStyle(tela).getPropertyValue('--vcol')) || 0 : 0
  return (tela.querySelector<HTMLElement>('.right')?.offsetWidth ?? 0) - caixas
}

/** A largura de sempre do texto nesta etapa: mede a tela sem a largura escolhida (e devolve na mesma hora, antes de desenhar). */
export function larguraPadrao(tela: HTMLElement) {
  if (!tela.classList.contains('comlarg')) return larguraTexto(tela)
  const v = tela.style.getPropertyValue('--larg')
  tela.classList.remove('comlarg')
  tela.style.removeProperty('--larg')
  const padrao = larguraTexto(tela)
  tela.classList.add('comlarg')
  if (v) tela.style.setProperty('--larg', v)
  return padrao
}

/** Largura do texto agora, a de sempre (sem a escolhida) e até onde ela pode ir, pelo que está na tela. */
function medidas(tela: HTMLElement) {
  const l = (s: string) => tela.querySelector<HTMLElement>(s)?.offsetWidth ?? 0
  const texto = larguraTexto(tela)
  const padrao = larguraPadrao(tela)
  const vertical = tela.classList.contains('vertical')
  // o roteiro não fica mais estreito que o de sempre (a prévia ou o meio é que cedem);
  // horizontal de duas colunas: a prévia também só cresce enquanto o vídeo cabe na altura (sem barra de rolagem)
  const cresce = tela.querySelector<HTMLElement>('.left')?.dataset.cresce
  const min = Math.max(TEXTO_MIN, padrao, !vertical && cresce != null ? texto - Number(cresce) : 0)
  // vídeo vertical: a prévia não muda, só o meio cede; no horizontal a prévia também cede um pouco
  const folga = Math.max(0, l('.meio,.pool') - meioMin()) + (vertical ? 0 : Math.max(0, l('.left') - previaMin()))
  return { texto, padrao, min, max: Math.max(min, texto + folga) }
}

/** Gruda na largura de sempre ao passar perto dela (null = a de sempre). */
const comIma = (n: number, padrao: number, min: number, max: number): number | null => (Math.abs(n - padrao) <= IMA && padrao >= min - 1 && padrao <= max + 1 ? null : n)

export function DivisorRoteiro() {
  const ini = useRef<{ x: number; texto: number; padrao: number; min: number; max: number; tela: HTMLElement; px: number | null; mexeu: boolean } | null>(null)
  const px = useLargura((s) => s.px)

  const soltar = () => {
    const i = ini.current
    ini.current = null
    document.body.classList.remove('ajustandorot')
    i?.tela.classList.remove('ima')
    if (i?.mexeu) guardar(i.px)
  }
  return (
    <div
      className="divrot"
      role="separator"
      aria-orientation="vertical"
      aria-label="Largura do roteiro"
      aria-valuenow={px ?? undefined}
      tabIndex={0}
      title="Arraste para ajustar a largura do roteiro (dois cliques voltam ao padrão)"
      onPointerDown={(e) => {
        const tela = e.currentTarget.closest<HTMLElement>('.edv')
        if (e.button || !tela) return
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
        ini.current = { x: e.clientX, ...medidas(tela), tela, px: useLargura.getState().px, mexeu: false }
      }}
      onPointerMove={(e) => {
        const i = ini.current
        if (!i || (!i.mexeu && Math.abs(e.clientX - i.x) < 3)) return
        const n = Math.round(Math.max(i.min, Math.min(i.max, i.texto + i.x - e.clientX)))
        const px = comIma(n, i.padrao, i.min, i.max)
        if (!i.mexeu) {
          i.mexeu = true
          document.body.classList.add('ajustandorot')
          // a tela passa a usar a largura escolhida (no ímã, a de sempre, medida em px)
          useLargura.setState({ px: px ?? Math.round(i.padrao) })
        }
        i.px = px
        i.tela.classList.toggle('ima', px == null)
        // direto no estilo: a tela acompanha o mouse sem redesenhar o roteiro a cada pixel
        i.tela.style.setProperty('--larg', (px ?? Math.round(i.padrao)) + 'px')
      }}
      onPointerUp={soltar}
      onLostPointerCapture={soltar}
      onDoubleClick={() => guardar(null)}
      onKeyDown={(e) => {
        const d = e.key === 'ArrowLeft' ? 24 : e.key === 'ArrowRight' ? -24 : 0
        const tela = e.currentTarget.closest<HTMLElement>('.edv')
        if (!d || !tela) return
        // as setas sem foco aqui andam com a agulha
        e.preventDefault()
        e.stopPropagation()
        const m = medidas(tela)
        guardar(comIma(Math.round(Math.max(m.min, Math.min(m.max, m.texto + d))), m.padrao, m.min, m.max))
      }}
    />
  )
}
