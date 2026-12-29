// Copiar um texto, com o "Copiado" que aparece no botão por um instante.
import { useEffect, useRef, useState } from 'react'

/** Põe o texto na área de transferência; sem permissão do navegador, pelo jeito antigo. Devolve se deu certo. */
export async function copiarTexto(t: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(t)
    return true
  } catch {
    const el = document.createElement('textarea')
    el.value = t
    el.style.cssText = 'position:fixed;left:0;top:0;opacity:0'
    // (com uma janela aberta, só responde o que está dentro dela)
    const antes = document.activeElement
    ;([...document.querySelectorAll('dialog[open]')].pop() ?? document.body).append(el)
    el.select()
    const ok = document.execCommand('copy')
    el.remove()
    if (antes instanceof HTMLElement) antes.focus()
    return ok
  }
}

/** 'sim' por um instante depois de copiar; 'nao' = o navegador não deixou. */
export function useCopiar(): [null | 'sim' | 'nao', (t: string) => void] {
  const [como, setComo] = useState<null | 'sim' | 'nao'>(null)
  const id = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(id.current), [])
  return [
    como,
    (t) =>
      void copiarTexto(t).then((ok) => {
        setComo(ok ? 'sim' : 'nao')
        clearTimeout(id.current)
        id.current = setTimeout(() => setComo(null), 1800)
      }),
  ]
}
