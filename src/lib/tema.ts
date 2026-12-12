// Modo claro/escuro. A escolha do usuário fica no navegador; sem escolha, o app segue o sistema.
import { useEffect, useState } from 'react'

export type Tema = 'light' | 'dark'
const CHAVE = 'edv-tema'
const ouvintes = new Set<() => void>()

function escolhido(): Tema | null {
  try {
    const v = localStorage.getItem(CHAVE)
    return v === 'light' || v === 'dark' ? v : null
  } catch {
    return null
  }
}

function doSistema(): Tema {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function temaAtual(): Tema {
  return escolhido() ?? doSistema()
}

/** Chamar antes do primeiro render, para a tela já abrir no modo certo. */
export function aplicarTemaSalvo() {
  const t = escolhido()
  if (t) document.documentElement.dataset.theme = t
  else delete document.documentElement.dataset.theme
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
    if (!escolhido()) ouvintes.forEach((f) => f())
  })
}

export function definirTema(t: Tema) {
  try {
    localStorage.setItem(CHAVE, t)
  } catch {
    /* navegador sem armazenamento: vale só nesta aba */
  }
  document.documentElement.dataset.theme = t
  ouvintes.forEach((f) => f())
}

export function useTema(): [Tema, (t: Tema) => void] {
  const [t, setT] = useState<Tema>(temaAtual)
  useEffect(() => {
    const f = () => setT(temaAtual())
    ouvintes.add(f)
    return () => {
      ouvintes.delete(f)
    }
  }, [])
  return [t, definirTema]
}
