// Miniatura do vídeo (Finalização): pega um quadro do vídeo editado aqui no navegador e pede a capa à Edge Function
// "higgsfield", com o motor escolhido. Só o quadro escolhido sobe, e só se o usuário quiser usá-lo; o vídeo,
// nunca.
import { create } from 'zustand'
import type { Intervalo } from '../core/tipos'
import { ed2src } from '../core/trechos'
import { fonteDe } from '../core/partes'
import { gerarHF } from './higgsfield'
import type { FonteVideo } from './store'

export type FormatoMini = '16:9' | '9:16'
export const ESTILOS_MINI = [
  { id: 'impacto', nome: 'Impacto', d: 'Texto grande com contorno, cores fortes e luz no rosto' },
  { id: 'limpo', nome: 'Limpo', d: 'Profissional e moderno, com bastante respiro' },
  { id: 'dramatico', nome: 'Dramático', d: 'Fundo escuro, luz de cinema e contraste' },
  { id: 'vibrante', nome: 'Vibrante', d: 'Fundo colorido e divertido' },
  { id: 'minimal', nome: 'Minimalista', d: 'Poucos elementos e fundo liso' },
] as const
export type EstiloMini = (typeof ESTILOS_MINI)[number]['id']

export interface Miniatura {
  id: number
  url: string
  blob: Blob
  formato: FormatoMini
  titulo: string
  /** ia = gerada pela IA (Higgsfield); local = montada aqui no navegador (grátis). */
  origem: 'ia' | 'local'
}

/** As miniaturas geradas nesta sessão (ficam na memória até fechar a aba). */
export const useMiniaturas = create<{ lista: Miniatura[] }>(() => ({ lista: [] }))
let prox = 1

/** O arquivo de vídeo e o tempo dentro dele de um instante do vídeo editado. */
export function quadroNoTempo(fontes: FonteVideo[], ranges: Intervalo[], x: number): { k: number; t: number } {
  const T = ed2src(ranges, x)
  const k = fonteDe(fontes, T)
  const f = fontes[k]
  return { k, t: Math.max(0, Math.min((f?.dur || 0) - 0.05, T - (f?.off || 0))) }
}

/** Um quadro do arquivo, em JPEG (lado maior de até `maxLado` px). */
export async function capturarQuadro(url: string, t: number, maxLado = 1280): Promise<Blob> {
  const v = document.createElement('video')
  v.muted = true
  v.preload = 'auto'
  v.src = url
  try {
    await new Promise<void>((ok, erro) => {
      v.onloadeddata = () => ok()
      v.onerror = () => erro(new Error('Não deu para abrir o vídeo.'))
    })
    await new Promise<void>((ok) => {
      v.onseeked = () => ok()
      v.currentTime = t
    })
    const esc = Math.min(1, maxLado / Math.max(v.videoWidth, v.videoHeight))
    const c = document.createElement('canvas')
    c.width = Math.round(v.videoWidth * esc)
    c.height = Math.round(v.videoHeight * esc)
    c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height)
    return await new Promise<Blob>((ok, erro) => c.toBlob((b) => (b ? ok(b) : erro(new Error('Não deu para ler o quadro.'))), 'image/jpeg', 0.9))
  } finally {
    v.removeAttribute('src')
    v.load()
  }
}

/** Pede uma miniatura à IA com o motor escolhido (gasta crédito do Higgsfield) e guarda na lista. */
export async function gerarMiniatura(p: { titulo: string; estilo: EstiloMini; extra: string; formato: FormatoMini; quadro: Blob | null; motor: string }): Promise<Miniatura> {
  const blob = await gerarHF({ tarefa: 'miniatura', motor: p.motor, titulo: p.titulo, estilo: p.estilo, extra: p.extra, formato: p.formato, quadro: p.quadro })
  return guardar(blob, p.formato, p.titulo, 'ia')
}

/** Põe uma miniatura pronta na lista. */
export function guardar(blob: Blob, formato: FormatoMini, titulo: string, origem: Miniatura['origem']): Miniatura {
  const m: Miniatura = { id: prox++, url: URL.createObjectURL(blob), blob, formato, titulo: titulo.replace(/\*/g, ''), origem }
  useMiniaturas.setState((s) => ({ lista: [m, ...s.lista] }))
  return m
}

/** Nome do arquivo de uma miniatura (miniatura-1.png...). */
export const nomeMiniatura = (m: Miniatura) => 'miniatura-' + m.id + (m.blob.type.includes('jpeg') ? '.jpg' : m.blob.type.includes('webp') ? '.webp' : '.png')

/** Grava a miniatura na pasta do projeto, em "miniaturas/". */
export async function salvarNaPasta(pasta: FileSystemDirectoryHandle, m: Miniatura): Promise<string> {
  const dir = await pasta.getDirectoryHandle('miniaturas', { create: true })
  const nome = nomeMiniatura(m)
  const arq = await dir.getFileHandle(nome, { create: true })
  const w = await arq.createWritable()
  await w.write(m.blob)
  await w.close()
  return 'miniaturas/' + nome
}
