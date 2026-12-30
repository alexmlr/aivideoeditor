// Claro, escuro ou como o computador estiver. Sem escolha guardada, o app segue o sistema (lib/tema.ts).
import { flushSync } from 'react-dom'
import { definirTema, type Tema } from '../lib/tema'
import { semMovimento } from './preferencias'

export type Modo = Tema | 'auto'
const CHAVE = 'edv-tema'

export function modoAtual(): Modo {
  try {
    const v = localStorage.getItem(CHAVE)
    return v === 'light' || v === 'dark' ? v : 'auto'
  } catch {
    return 'auto'
  }
}
export function definirModo(m: Modo) {
  if (m !== 'auto') return definirTema(m)
  // (avisa quem desenha com as cores do tema, e depois esquece a escolha)
  definirTema(matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
  try {
    localStorage.removeItem(CHAVE)
  } catch {
    // (nada guardado)
  }
  delete document.documentElement.dataset.theme
}

/** Troca as cores da tela toda de uma vez, com uma passagem suave. */
export function trocarCores(f: () => void) {
  if (!document.startViewTransition || document.hidden || semMovimento()) return f()
  document.startViewTransition(() => flushSync(f)).ready.catch(() => {})
}
