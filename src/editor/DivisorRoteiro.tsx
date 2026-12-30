// Borda esquerda do roteiro (todas as etapas; no vídeo vertical, só onde há a coluna do meio): arrastar muda a largura dele e
// a coluna do meio (ou, no horizontal, a prévia) fica com a sobra. A largura guardada é a do texto, sem a coluna das caixinhas: assim ela vale igual nas duas etapas.
// O roteiro nunca fica mais estreito que o de sempre da etapa (a borda para e gruda nele); numa etapa em que a largura
// guardada é menor que a de sempre, vale a de sempre (TelaEdicao).
// DivisorMeio: a mesma borda entre a prévia e a coluna do meio (Tratamento da Voz e Inserção de Mídias, vídeo horizontal):
// arrastar para a esquerda alarga o meio e só a prévia cede; o meio nunca fica mais estreito que o de sempre. Arrastar para a
// direita estreita o meio até o de sempre; daí em diante, com o roteiro alargado, o meio anda junto e o roteiro é que
// encolhe (até a largura de sempre dele, onde gruda).
// Em Mídias, no vídeo horizontal, os três blocos começam iguais, e as duas bordas fazem a conta de tresBlocos.ts.
import { useRef } from 'react'
import { create } from 'zustand'
import { IMA, repartir, type Blocos } from './tresBlocos'

const CHAVE = 'edv-largura-roteiro'
const CHAVE_MEIO = 'edv-largura-meio'
/** Menor largura do texto (px). */
const TEXTO_MIN = 340
/** Menor largura dos blocos do lado: acompanha a janela (os mesmos valores das colunas, em cortes.css). */
const entre = (min: number, vw: number, max: number) => Math.max(min, Math.min(max, innerWidth * vw))
const meioMin = () => entre(260, 0.14, 340)
const previaMin = () => entre(300, 0.22, 420)

// (os blocos passaram a começar iguais: as larguras guardadas antes disso não valem mais)
try {
  if (localStorage.getItem('edv-larguras-v') !== '2') {
    localStorage.removeItem(CHAVE)
    localStorage.removeItem(CHAVE_MEIO)
    localStorage.setItem('edv-larguras-v', '2')
  }
} catch {
  /* sem localStorage: nada guardado */
}

function ler(chave = CHAVE, min = TEXTO_MIN): number | null {
  try {
    const n = Number(localStorage.getItem(chave))
    return n >= min ? n : null
  } catch {
    return null
  }
}

/** Largura do texto escolhida pelo usuário (null = a de sempre). */
export const useLargura = create<{ px: number | null }>(() => ({ px: ler() }))
/** Largura da coluna do meio escolhida pelo usuário (null = a de sempre). */
export const useLarguraMeio = create<{ px: number | null }>(() => ({ px: ler(CHAVE_MEIO, 200) }))

function guardar(px: number | null, loja = useLargura, chave = CHAVE) {
  loja.setState({ px })
  try {
    if (px == null) localStorage.removeItem(chave)
    else localStorage.setItem(chave, String(px))
  } catch {
    /* sem localStorage: vale só até recarregar */
  }
}

/** A coluna das caixinhas, ao lado do texto. */
const caixinhas = (tela: HTMLElement) => (tela.classList.contains('compool') ? parseFloat(getComputedStyle(tela).getPropertyValue('--vcol')) || 0 : 0)
const larguraTexto = (tela: HTMLElement) => (tela.querySelector<HTMLElement>('.right')?.offsetWidth ?? 0) - caixinhas(tela)

// ---------- Mídias, vídeo horizontal: três blocos iguais ----------
const tresBlocos = (tela: HTMLElement) => tela.classList.contains('compool') && !tela.classList.contains('vertical')
function blocos(tela: HTMLElement): Blocos {
  const l = (s: string) => tela.querySelector<HTMLElement>(s)?.offsetWidth ?? 0
  return { previa: l('.left'), meio: l('.pool'), roteiro: l('.right') }
}
/** Como eles começam: mede sem as larguras escolhidas (e devolve na mesma hora, antes de desenhar). */
function blocosIguais(tela: HTMLElement): Blocos {
  const era = tela.className
  const estilo = tela.getAttribute('style')
  tela.classList.remove('comlarg', 'commeio')
  const b = blocos(tela)
  tela.className = era
  if (estilo != null) tela.setAttribute('style', estilo)
  return b
}
/** O mais estreito que cada um fica: os tamanhos de sempre de antes de eles começarem iguais (a parte de cada um na tela). */
function blocosMinimos(tela: HTMLElement): Blocos {
  const main = tela.querySelector<HTMLElement>('.main')!
  const cs = getComputedStyle(main)
  const w = main.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0) - 2 * (parseFloat(cs.columnGap) || 0)
  return { previa: previaMin(), meio: Math.max(260, w * 0.1883), roteiro: Math.max(360, w * 0.3247) - 124 + caixinhas(tela) }
}
/** Abaixo destas larguras (do texto e do meio), a guardada não serve nesta etapa: vale a de sempre. */
export const textoMinimo = (tela: HTMLElement) => (tresBlocos(tela) ? blocosMinimos(tela).roteiro - caixinhas(tela) : larguraPadrao(tela))
export const meioMinimo = (tela: HTMLElement) => (tresBlocos(tela) ? blocosMinimos(tela).meio : larguraMeioPadrao(tela))

interface Tres {
  b: Blocos
  min: Blocos
  igual: Blocos
  cx: number
}
const lerTres = (tela: HTMLElement): Tres => ({ b: blocos(tela), min: blocosMinimos(tela), igual: blocosIguais(tela), cx: caixinhas(tela) })
/** Guarda o que foi escolhido (tudo igual de novo = nada guardado: os três acompanham a janela). */
function guardarTres({ igual, cx }: Tres, b: Blocos) {
  const roteiro = Math.abs(b.roteiro - igual.roteiro) <= 1
  guardar(roteiro ? null : b.roteiro - cx)
  guardar(roteiro && Math.abs(b.meio - igual.meio) <= 1 ? null : b.meio, useLarguraMeio, CHAVE_MEIO)
}
/** Todos os blocos de volta ao tamanho de sempre. */
export const tudoIgual = () => {
  guardar(null)
  guardar(null, useLarguraMeio, CHAVE_MEIO)
}
/** Arrastar uma das bordas: a tela acompanha o mouse direto no estilo, e a escolha é guardada ao soltar. */
function puxarTres(e: React.PointerEvent<HTMLElement>, tela: HTMLElement, borda: 'meio' | 'roteiro') {
  const el = e.currentTarget
  const t = lerTres(tela)
  const x0 = e.clientX
  let agora: Blocos | null = null
  const mover = (ev: PointerEvent) => {
    if (!agora) {
      if (Math.abs(ev.clientX - x0) < 3) return
      document.body.classList.add('ajustandorot')
      el.classList.add('arr')
      useLargura.setState({ px: t.b.roteiro - t.cx })
      useLarguraMeio.setState({ px: t.b.meio })
    }
    const { ima, ...b } = repartir(t.b, t.min, t.igual, borda, ev.clientX - x0)
    agora = b
    el.classList.toggle('ima', ima)
    tela.style.setProperty('--larg', b.roteiro - t.cx + 'px')
    tela.style.setProperty('--lmeio', b.meio + 'px')
  }
  const largar = () => {
    el.removeEventListener('pointermove', mover)
    el.removeEventListener('pointerup', largar)
    el.removeEventListener('lostpointercapture', largar)
    document.body.classList.remove('ajustandorot')
    el.classList.remove('arr', 'ima')
    if (agora) guardarTres(t, agora)
  }
  el.addEventListener('pointermove', mover)
  el.addEventListener('pointerup', largar)
  el.addEventListener('lostpointercapture', largar)
}
function teclaTres(tela: HTMLElement, borda: 'meio' | 'roteiro', d: number) {
  const t = lerTres(tela)
  guardarTres(t, repartir(t.b, t.min, t.igual, borda, d))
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
  // com a largura do meio escolhida (alargado na borda dele), o meio cede primeiro até a largura de sempre dele, depois a prévia
  const alargado = tela.classList.contains('commeio')
  // no horizontal com a coluna do meio (Áudio e Inserção), a borda do roteiro também mexe nela
  const comMeio = !vertical && !!tela.querySelector('.meio,.pool')
  const meio0 = comMeio ? larguraMeio(tela) : null
  const meioPad = alargado ? Math.min(meio0!, larguraMeioPadrao(tela)) : 0
  const folga = (alargado ? meio0! - meioPad : Math.max(0, l('.meio,.pool') - meioMin())) + (vertical ? 0 : Math.max(0, l('.left') - previaMin()))
  return { texto, padrao, min, max: Math.max(min, texto + folga), meio0, meioPad, alargado }
}

/**
 * Roteiro com a largura w: o que ele cresce sai primeiro do meio alargado (até a largura de sempre do meio); o que ele
 * diminui vai para o meio, que cresce junto (null = o meio fica como está, com a largura de sempre).
 */
function meioCedendo(m: { texto: number; meio0: number | null; meioPad: number; alargado: boolean }, w: number) {
  if (m.meio0 == null) return null
  const d = w - m.texto
  if (d < 0) return Math.round(m.meio0 - d)
  return m.alargado ? Math.round(Math.max(m.meioPad, m.meio0 - d)) : null
}

/** Põe na tela a largura do meio durante o arrasto (null: volta à largura de sempre, se estava nela no começo). */
function mostrarMeio(tela: HTMLElement, meio: number | null, alargado: boolean) {
  if (meio != null) {
    tela.classList.add('commeio')
    tela.style.setProperty('--lmeio', meio + 'px')
  } else if (!alargado) {
    tela.classList.remove('commeio')
    tela.style.removeProperty('--lmeio')
  }
}

/** Gruda na largura de sempre ao passar perto dela (null = a de sempre). */
const comIma = (n: number, padrao: number, min: number, max: number): number | null => (Math.abs(n - padrao) <= IMA && padrao >= min - 1 && padrao <= max + 1 ? null : n)

export function DivisorRoteiro() {
  const ini = useRef<
    | (ReturnType<typeof medidas> & { x: number; tela: HTMLElement; el: HTMLElement; px: number | null; meio: number | null; mexeu: boolean })
    | null
  >(null)
  const px = useLargura((s) => s.px)

  const soltar = () => {
    const i = ini.current
    ini.current = null
    document.body.classList.remove('ajustandorot')
    i?.el.classList.remove('arr', 'ima')
    if (!i?.mexeu) return
    guardar(i.px)
    if (i.meio != null) guardar(i.meio, useLarguraMeio, CHAVE_MEIO)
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
        if (tresBlocos(tela)) return puxarTres(e, tela, 'roteiro')
        const m = medidas(tela)
        ini.current = { x: e.clientX, ...m, tela, el: e.currentTarget, px: useLargura.getState().px, meio: null, mexeu: false }
      }}
      onPointerMove={(e) => {
        const i = ini.current
        if (!i || (!i.mexeu && Math.abs(e.clientX - i.x) < 3)) return
        const n = Math.round(Math.max(i.min, Math.min(i.max, i.texto + i.x - e.clientX)))
        const px = comIma(n, i.padrao, i.min, i.max)
        if (!i.mexeu) {
          i.mexeu = true
          document.body.classList.add('ajustandorot')
          i.el.classList.add('arr')
          // a tela passa a usar a largura escolhida (no ímã, a de sempre, medida em px)
          useLargura.setState({ px: px ?? Math.round(i.padrao) })
        }
        i.px = px
        i.el.classList.toggle('ima', px == null)
        // direto no estilo: a tela acompanha o mouse sem redesenhar o roteiro a cada pixel
        i.tela.style.setProperty('--larg', (px ?? Math.round(i.padrao)) + 'px')
        i.meio = meioCedendo(i, px ?? i.padrao)
        mostrarMeio(i.tela, i.meio, i.alargado)
      }}
      onPointerUp={soltar}
      onLostPointerCapture={soltar}
      onDoubleClick={(e) => (tresBlocos(e.currentTarget.closest<HTMLElement>('.edv')!) ? tudoIgual() : guardar(null))}
      onKeyDown={(e) => {
        const d = e.key === 'ArrowLeft' ? 24 : e.key === 'ArrowRight' ? -24 : 0
        const tela = e.currentTarget.closest<HTMLElement>('.edv')
        if (!d || !tela) return
        // as setas sem foco aqui andam com a agulha
        e.preventDefault()
        e.stopPropagation()
        if (tresBlocos(tela)) return teclaTres(tela, 'roteiro', -d)
        const m = medidas(tela)
        const px = comIma(Math.round(Math.max(m.min, Math.min(m.max, m.texto + d))), m.padrao, m.min, m.max)
        guardar(px)
        const meio = meioCedendo(m, px ?? m.padrao)
        if (meio != null) guardar(meio, useLarguraMeio, CHAVE_MEIO)
      }}
    />
  )
}

const larguraMeio = (tela: HTMLElement) => tela.querySelector<HTMLElement>('.meio,.pool')?.offsetWidth ?? 0

/** A largura de sempre da coluna do meio nesta etapa (mede sem a escolhida e devolve antes de desenhar). */
export function larguraMeioPadrao(tela: HTMLElement) {
  if (!tela.classList.contains('commeio')) return larguraMeio(tela)
  const v = tela.style.getPropertyValue('--lmeio')
  tela.classList.remove('commeio')
  tela.style.removeProperty('--lmeio')
  const padrao = larguraMeio(tela)
  tela.classList.add('commeio')
  if (v) tela.style.setProperty('--lmeio', v)
  return padrao
}

/** O meio nunca fica mais estreito que o de sempre; cresce enquanto a prévia não passa do mínimo dela. */
function medidasMeio(tela: HTMLElement) {
  const meio = larguraMeio(tela)
  const padrao = larguraMeioPadrao(tela)
  const previa = tela.querySelector<HTMLElement>('.left')?.offsetWidth ?? 0
  return { texto: meio, padrao, min: padrao, max: Math.max(padrao, meio + Math.max(0, previa - previaMin())) }
}

/** O roteiro alargado no começo do arrasto da borda do meio: a largura do texto, a escolhida e até onde ele pode encolher. */
interface RoteiroCede {
  texto0: number
  px0: number | null
  min: number
  padrao: number
  px: number | null
  mexeu: boolean
}

/**
 * Encolhe o roteiro até a prévia chegar à largura alvo (a borda do meio acompanha o mouse). A coluna do meio, na largura de
 * sempre, também ganha um pouco do que o roteiro solta, então a largura certa é achada medindo (secante, poucas voltas).
 */
function roteiroParaPrevia(tela: HTMLElement, r: RoteiroCede, alvo: number, excesso: number) {
  const prev = tela.querySelector<HTMLElement>('.left')
  if (!prev) return r.texto0
  const em = (l: number) => {
    tela.style.setProperty('--larg', l + 'px')
    return prev.offsetWidth
  }
  const lim = (l: number) => Math.max(r.min, Math.min(r.texto0, l))
  let a = r.texto0
  let fa = em(a)
  let b = lim(a - excesso * 1.6)
  let fb = em(b)
  for (let k = 0; k < 4 && Math.abs(fb - alvo) >= 1 && fb !== fa; k++) {
    const c = lim(b + ((alvo - fb) * (b - a)) / (fb - fa))
    a = b
    fa = fb
    b = c
    fb = em(c)
  }
  return Math.round(b)
}

export function DivisorMeio() {
  const ini = useRef<{
    x: number
    texto: number
    padrao: number
    min: number
    max: number
    tela: HTMLElement
    el: HTMLElement
    px: number | null
    mexeu: boolean
    alargado: boolean
    prev0: number
    rot: RoteiroCede | null
  } | null>(null)
  const px = useLarguraMeio((s) => s.px)

  const soltar = () => {
    const i = ini.current
    ini.current = null
    document.body.classList.remove('ajustandorot')
    i?.el.classList.remove('arr', 'ima')
    if (!i?.mexeu) return
    guardar(i.px, useLarguraMeio, CHAVE_MEIO)
    if (i.rot?.mexeu) guardar(i.rot.px)
  }
  return (
    <div
      className="divrot divmeio"
      role="separator"
      aria-orientation="vertical"
      aria-label="Largura da coluna do meio"
      aria-valuenow={px ?? undefined}
      tabIndex={0}
      title="Arraste para ajustar a largura desta coluna (dois cliques voltam ao padrão)"
      onPointerDown={(e) => {
        const tela = e.currentTarget.closest<HTMLElement>('.edv')
        if (e.button || !tela) return
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
        if (tresBlocos(tela)) return puxarTres(e, tela, 'meio')
        // com o roteiro alargado, ele pode encolher quando o meio já está na largura de sempre
        let rot: RoteiroCede | null = null
        if (tela.classList.contains('comlarg')) {
          const m = medidas(tela)
          if (m.texto > m.min + 1) rot = { texto0: m.texto, px0: useLargura.getState().px, min: m.min, padrao: m.padrao, px: useLargura.getState().px, mexeu: false }
        }
        const prev0 = tela.querySelector<HTMLElement>('.left')?.offsetWidth ?? 0
        ini.current = { x: e.clientX, ...medidasMeio(tela), tela, el: e.currentTarget, px: useLarguraMeio.getState().px, mexeu: false, alargado: tela.classList.contains('commeio'), prev0, rot }
      }}
      onPointerMove={(e) => {
        const i = ini.current
        if (!i || (!i.mexeu && Math.abs(e.clientX - i.x) < 3)) return
        const d = e.clientX - i.x
        const n = Math.round(Math.max(i.min, Math.min(i.max, i.texto - d)))
        const px = comIma(n, i.padrao, i.min, i.max)
        if (!i.mexeu) {
          i.mexeu = true
          document.body.classList.add('ajustandorot')
          i.el.classList.add('arr')
          // o meio passa a usar a largura escolhida (menos quando fica solto na grade, na de sempre, e o roteiro cede)
          if (px != null || i.alargado || !i.rot) useLarguraMeio.setState({ px: px ?? Math.round(i.padrao) })
        }
        i.px = px
        // passou da largura de sempre do meio: o meio fica nela (solto na grade) e o roteiro encolhe
        const excesso = d - (i.texto - i.padrao)
        const r = i.rot
        if (r && excesso > 0) {
          i.px = null
          i.tela.classList.remove('commeio')
          i.tela.style.removeProperty('--lmeio')
          let l = roteiroParaPrevia(i.tela, r, i.prev0 + d, excesso)
          const ima = l - r.padrao <= IMA
          if (ima) l = Math.round(r.padrao)
          i.tela.style.setProperty('--larg', l + 'px')
          r.px = ima ? null : l
          r.mexeu = true
          i.el.classList.toggle('ima', ima)
          return
        }
        if (r?.mexeu) {
          // voltou: o roteiro fica como estava no começo
          i.tela.style.setProperty('--larg', r.texto0 + 'px')
          r.px = r.px0
          r.mexeu = false
        }
        i.el.classList.toggle('ima', px == null)
        if (px == null && !i.alargado && r) {
          // o meio na largura de sempre: fica solto na grade, como antes do arrasto
          i.tela.classList.remove('commeio')
          i.tela.style.removeProperty('--lmeio')
          return
        }
        i.tela.classList.add('commeio')
        i.tela.style.setProperty('--lmeio', (px ?? Math.round(i.padrao)) + 'px')
      }}
      onPointerUp={soltar}
      onLostPointerCapture={soltar}
      onDoubleClick={(e) => (tresBlocos(e.currentTarget.closest<HTMLElement>('.edv')!) ? tudoIgual() : guardar(null, useLarguraMeio, CHAVE_MEIO))}
      onKeyDown={(e) => {
        const d = e.key === 'ArrowLeft' ? 24 : e.key === 'ArrowRight' ? -24 : 0
        const tela = e.currentTarget.closest<HTMLElement>('.edv')
        if (!d || !tela) return
        e.preventDefault()
        e.stopPropagation()
        if (tresBlocos(tela)) return teclaTres(tela, 'meio', -d)
        const m = medidasMeio(tela)
        guardar(comIma(Math.round(Math.max(m.min, Math.min(m.max, m.texto + d))), m.padrao, m.min, m.max), useLarguraMeio, CHAVE_MEIO)
      }}
    />
  )
}
