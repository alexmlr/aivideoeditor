// Desfazer e refazer (botões no topo do editor, Ctrl+Z e Ctrl+Shift+Z), da Decupagem em diante.
// Guarda o que o usuário edita: as falas (cortes, respiros, quebras, inserts, transições), os motions, o enquadramento
// do apresentador, a ordem das partes, os ajustes do áudio, a trilha e os efeitos, a abertura e o encerramento. Mudanças seguidas em
// pouco tempo (arrastar, segurar um botão) viram um passo só.
import { useEffect } from 'react'
import { create } from 'zustand'
import type { AjustesAudio } from '../core/audio/ajustes'
import type { SomExtra } from '../core/audio/sons'
import type { ItemRoteiro } from '../core/tipos'
import type { Motion } from '../core/motion'
import type { Vinheta } from '../core/vinheta'
import { useEditor, type Enquadramento } from './store'

interface Foto {
  items: ItemRoteiro[]
  motions: Motion[]
  enqs: Enquadramento[]
  /** Onde cada parte começa (a ordem das partes): os tempos das falas dependem disso. */
  offs: number[]
  audio: AjustesAudio
  sons: SomExtra[]
  vinhetas: Vinheta[]
}

/** Quantos passos ficam guardados. */
export const MAX_PASSOS = 50
/** Mudanças com menos que isso entre uma e outra contam como um passo só (ms). */
const JUNTAR_MS = 700

const useHist = create<{ antes: Foto[]; depois: Foto[] }>(() => ({ antes: [], depois: [] }))

let atual: Foto | null = null
let ultima = 0
let restaurando = false
let token = -1
let pronto = false

const foto = (s = useEditor.getState()): Foto => ({ items: s.items, motions: s.motions, enqs: s.fontes.map((f) => f.enq), offs: s.fontes.map((f) => f.off), audio: s.audio, sons: s.sons, vinhetas: s.vinhetas })
const mesmos = (a: unknown[], b: unknown[]) => a.length === b.length && a.every((e, i) => e === b[i])
const igual = (a: Foto, b: Foto) => a.items === b.items && a.motions === b.motions && a.audio === b.audio && a.sons === b.sons && a.vinhetas === b.vinhetas && mesmos(a.enqs, b.enqs) && mesmos(a.offs, b.offs)

function zerar() {
  atual = foto()
  ultima = 0
  useHist.setState({ antes: [], depois: [] })
}

// acompanha o estado do editor (uma vez, ao carregar o módulo), a partir do estado de agora
token = useEditor.getState().token
pronto = useEditor.getState().pronto
atual = foto()
const sair = useEditor.subscribe((s) => {
  // vídeo novo (ou limpar): começa do zero
  // (ou o vídeo acabou de ficar pronto: o roteiro de agora é o ponto de partida)
  if (s.token !== token || (s.pronto && !pronto)) {
    token = s.token
    pronto = s.pronto
    zerar()
    return
  }
  pronto = s.pronto
  const f = foto(s)
  if (!atual || igual(atual, f)) return
  // o roteiro acabou de nascer (processamento): não é uma ação do usuário
  if (!atual.items.length || !s.pronto) {
    atual = f
    return
  }
  if (restaurando) {
    atual = f
    return
  }
  const agora = performance.now()
  if (agora - ultima > JUNTAR_MS) {
    const antes = [...useHist.getState().antes, atual].slice(-MAX_PASSOS)
    useHist.setState({ antes, depois: [] })
  }
  ultima = agora
  atual = f
})

// no desenvolvimento, o módulo recarregado não deixa o acompanhamento antigo rodando junto
import.meta.hot?.dispose(sair)

function aplicar(f: Foto) {
  restaurando = true
  try {
    const s = useEditor.getState()
    const fontes = s.fontes.map((x, i) =>
      f.enqs[i] && (x.enq !== f.enqs[i] || x.off !== f.offs[i]) ? { ...x, enq: f.enqs[i], off: f.offs[i] } : x,
    )
    useEditor.setState({ items: f.items, motions: f.motions, audio: f.audio, sons: f.sons, vinhetas: f.vinhetas, fontes })
  } finally {
    restaurando = false
  }
  atual = foto()
  ultima = 0
}

/** Muda o estado sem virar um passo do desfazer (o rascunho de uma janela, a volta ao aplicado ao sair da etapa). */
export function semPasso(fn: () => void) {
  restaurando = true
  try {
    fn()
  } finally {
    restaurando = false
  }
  atual = foto()
}

export function desfazer() {
  const { antes, depois } = useHist.getState()
  if (!antes.length || !atual) return
  const f = antes[antes.length - 1]
  useHist.setState({ antes: antes.slice(0, -1), depois: [...depois, atual] })
  aplicar(f)
}

export function refazer() {
  const { antes, depois } = useHist.getState()
  if (!depois.length || !atual) return
  const f = depois[depois.length - 1]
  useHist.setState({ antes: [...antes, atual], depois: depois.slice(0, -1) })
  aplicar(f)
}

/** A próxima mudança é um passo só dela, mesmo logo depois de outra (cada pedido da IA conectada, em ferramentasIA.ts). */
export const passoNovo = () => {
  ultima = -Infinity
}
/** O projeto como está agora: o mesmo objeto enquanto ninguém mexe nele. */
export const pontoAgora = (): object | null => atual
export const podeDesfazer = () => useHist.getState().antes.length > 0
export const podeRefazer = () => useHist.getState().depois.length > 0
export const usePodeDesfazer = () => useHist((s) => s.antes.length > 0)
export const usePodeRefazer = () => useHist((s) => s.depois.length > 0)

/** Ctrl+Z desfaz, Ctrl+Shift+Z (ou Ctrl+Y) refaz; fora dos campos de texto, que têm o desfazer deles. */
export function useAtalhosHistorico(ligado: boolean) {
  useEffect(() => {
    if (!ligado) return
    const tecla = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return
      const k = e.key.toLowerCase()
      if (k !== 'z' && k !== 'y') return
      // uma janela aberta (como Editar mídia) tem o desfazer dela
      if (document.querySelector('dialog[open]')) return
      const t = e.target as HTMLElement | null
      const tipo = t?.tagName === 'INPUT' ? (t as HTMLInputElement).type : ''
      if (t && (t.isContentEditable || t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'range'].includes(tipo)))) return
      e.preventDefault()
      if (k === 'y' || e.shiftKey) refazer()
      else desfazer()
    }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  }, [ligado])
}
