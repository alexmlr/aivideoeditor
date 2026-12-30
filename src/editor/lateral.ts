// A lateral das etapas, inteira ou recolhida (só as miniaturas). A escolha fica guardada no navegador e vale para todas as etapas.
import { flushSync } from 'react-dom'
import { create } from 'zustand'
import { semMovimento } from './preferencias'

const CHAVE = 'edv-lateral'
const CHAVE_LETRA = 'edv-logo-letra'
const lida = (k: string) => {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
const guarda = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v)
  } catch {
    // (sem espaço no navegador: vale só até fechar a página)
  }
}

export const useLateral = create<{ recolhida: boolean }>(() => ({ recolhida: lida(CHAVE) === '1' }))

/** Os blocos de cada etapa: cada um vai do lugar antigo ao novo por si. */
const BLOCOS = '.mainc>.prog,.mainc .mhead,.mainc>.edv>.main>:not(.divrot),.ugrid>*,.expv>:not(.mhead)'
/** Dá um nome a cada bloco que está inteiro à vista (o que passa da borda anda junto com o painel) e devolve como tirar. */
function nomear() {
  const nomes = new Map<HTMLElement, string>()
  const acha = (s: string) => document.querySelector<HTMLElement>(s)
  const [lado, botao, painel] = [acha('.shell>.side'), acha('.shell>.ladobt'), acha('.shell>.mainc')]
  if (lado) nomes.set(lado, 'lado-etapas')
  if (botao) nomes.set(botao, 'lado-botao')
  if (painel) {
    nomes.set(painel, 'lado-painel')
    const p = painel.getBoundingClientRect()
    document.querySelectorAll<HTMLElement>(BLOCOS).forEach((b, i) => {
      const r = b.getBoundingClientRect()
      if (r.width && r.top >= p.top - 2 && r.bottom <= p.bottom + 2) nomes.set(b, 'lado-bloco' + i)
    })
  }
  nomes.forEach((n, el) => el.style.setProperty('view-transition-name', n))
  return () => nomes.forEach((_, el) => el.style.removeProperty('view-transition-name'))
}

/** Recolhe ou abre. A etapa é redesenhada uma vez só, já no tamanho novo, e o navegador leva a imagem de cada bloco até lá: redesenhar
 *  o vídeo, a linha do tempo e o roteiro a cada quadro travaria. */
export function alternarLateral() {
  const recolhida = !useLateral.getState().recolhida
  guarda(CHAVE, recolhida ? '1' : '0')
  const muda = () => {
    flushSync(() => useLateral.setState({ recolhida }))
    // (as larguras de sempre das etapas agora são outras: elas conferem de novo, como quando a janela muda)
    dispatchEvent(new Event('resize'))
  }
  if (!document.startViewTransition || document.hidden || semMovimento()) return muda()
  const raiz = document.documentElement
  raiz.classList.add('lado-anda')
  const tirar = nomear()
  const t = document.startViewTransition(muda)
  // (outra troca no meio desta: o navegador pula para o fim)
  t.ready.catch(() => {})
  void t.finished
    .catch(() => {})
    .then(() => {
      tirar()
      raiz.classList.remove('lado-anda')
    })
}

/** A letra já recortada de cada logo. null = a logo é uma peça só (não dá para separar uma letra). */
const letras = new Map<string, string | null>()
try {
  const g = JSON.parse(lida(CHAVE_LETRA) ?? 'null') as { url: string; src: string } | null
  if (g?.url && g.src) letras.set(g.url, g.src)
} catch {
  // (guardada por outra versão: recorta de novo)
}
export const letraPronta = (url: string | null) => (url ? letras.get(url) : null)

/** Onde está a primeira letra de uma imagem com fundo transparente: a mancha de pixels ligados mais à esquerda (as letras inclinadas se
 *  cruzam nas colunas, então não dá para cortar numa coluna vazia). null = a imagem é uma peça só, ou não há nada pintado. */
export function acharLetra(rgba: Uint8ClampedArray, w: number, h: number) {
  const pinta = (i: number) => rgba[i * 4 + 3] > 40
  let total = 0
  let ini = w
  let fim = -1
  for (let i = 0; i < w * h; i++) {
    if (!pinta(i)) continue
    total++
    ini = Math.min(ini, i % w)
    fim = Math.max(fim, i % w)
  }
  if (!total) return null
  const dela = new Uint8Array(w * h) // 1 = já vista, 2 = da letra
  for (let x = ini; x <= fim; x++)
    for (let y = 0; y < h; y++) {
      if (dela[y * w + x] || !pinta(y * w + x)) continue
      const pilha = [y * w + x]
      const achados: number[] = []
      let [x0, x1, y0, y1] = [w, -1, h, -1]
      dela[pilha[0]] = 1
      while (pilha.length) {
        const p = pilha.pop()!
        const px = p % w
        const py = (p - px) / w
        achados.push(p)
        x0 = Math.min(x0, px)
        x1 = Math.max(x1, px)
        y0 = Math.min(y0, py)
        y1 = Math.max(y1, py)
        for (const [q, ha] of [[p - 1, px > 0], [p + 1, px < w - 1], [p - w, py > 0], [p + w, py < h - 1]] as const)
          if (ha && !dela[q] && pinta(q)) {
            dela[q] = 1
            pilha.push(q)
          }
      }
      // (um respingo não é letra)
      if (achados.length < total * 0.04) continue
      if (x1 - x0 > (fim - ini) * 0.62) return null
      for (const p of achados) dela[p] = 2
      return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, tem: (i: number) => dela[i] === 2 }
    }
  return null
}

/** A primeira letra da logo, recortada da própria imagem, até existir uma logo pequena. */
export async function letraDaLogo(url: string): Promise<string | null> {
  const ja = letras.get(url)
  if (ja !== undefined) return ja
  let src: string | null = null
  try {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.src = url
    await img.decode()
    const k = Math.min(1, 900 / img.naturalWidth)
    const w = Math.round(img.naturalWidth * k)
    const h = Math.round(img.naturalHeight * k)
    const cv = Object.assign(document.createElement('canvas'), { width: w, height: h })
    const c = cv.getContext('2d', { willReadFrequently: true })!
    c.drawImage(img, 0, 0, w, h)
    const d = c.getImageData(0, 0, w, h)
    const l = acharLetra(d.data, w, h)
    if (l) {
      // (a beirada suave vai junto: é ela que alisa o contorno)
      const perto = (i: number) => l.tem(i) || l.tem(i - 1) || l.tem(i + 1) || l.tem(i - w) || l.tem(i + w)
      for (let i = 0; i < w * h; i++) if (!perto(i)) d.data[i * 4 + 3] = 0
      const so = Object.assign(document.createElement('canvas'), { width: l.w + 2, height: l.h + 2 })
      so.getContext('2d')!.putImageData(d, 1 - l.x, 1 - l.y)
      src = so.toDataURL('image/png')
      guarda(CHAVE_LETRA, JSON.stringify({ url, src }))
    }
  } catch {
    // (a imagem não abriu: a logo inteira entra no lugar, pequena)
  }
  letras.set(url, src)
  return src
}
