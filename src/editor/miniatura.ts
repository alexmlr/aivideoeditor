// Miniatura do vídeo (Exportação): pega um quadro do vídeo editado aqui no navegador e pede a capa à Edge Function
// "miniatura" (Muse Image 2.0, do Higgsfield). Só o quadro escolhido sobe, e só se o usuário quiser usá-lo; o vídeo,
// nunca.
import { create } from 'zustand'
import type { Intervalo } from '../core/tipos'
import { ed2src } from '../core/trechos'
import { fonteDe } from '../core/partes'
import { SUPABASE_CHAVE_PUBLICA, SUPABASE_URL, supabase } from '../lib/supabase'
import { projetoAtual, somarCustoIA } from './consumo'
import type { FonteVideo } from './store'

/** US$ por miniatura (Muse Image 2.0, 1k ou 2k). */
export const USD_MINIATURA = 0.01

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

/** Um quadro do arquivo, em JPEG (lado maior de até 1280 px). */
export async function capturarQuadro(url: string, t: number): Promise<Blob> {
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
    const esc = Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight))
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

const paraDataUrl = (b: Blob) =>
  new Promise<string>((ok, erro) => {
    const r = new FileReader()
    r.onload = () => ok(String(r.result))
    r.onerror = () => erro(r.error)
    r.readAsDataURL(b)
  })

/** Pede uma miniatura à IA (gasta crédito do Higgsfield) e guarda na lista. */
export async function gerarMiniatura(p: { titulo: string; estilo: EstiloMini; extra: string; formato: FormatoMini; quadro: Blob | null }): Promise<Miniatura> {
  const { data: sessao } = await supabase.auth.getSession()
  const token = sessao.session?.access_token
  if (!token) throw new Error('Entre na sua conta de novo.')
  const r = await fetch(SUPABASE_URL + '/functions/v1/miniatura', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + token, apikey: SUPABASE_CHAVE_PUBLICA, 'content-type': 'application/json' },
    body: JSON.stringify({
      titulo: p.titulo,
      estilo: p.estilo,
      extra: p.extra,
      formato: p.formato,
      imagem: p.quadro ? await paraDataUrl(p.quadro) : undefined,
      ...projetoAtual(),
    }),
  }).catch(() => null)
  if (!r) throw new Error('Sem conexão com o servidor.')
  if (!r.ok) {
    const corpo: { erro?: string } = await r.json().catch(() => ({}))
    throw new Error(corpo.erro || 'A IA respondeu ' + r.status + '.')
  }
  somarCustoIA(Number(r.headers.get('x-custo')))
  const blob = await r.blob()
  const m: Miniatura = { id: prox++, url: URL.createObjectURL(blob), blob, formato: p.formato, titulo: p.titulo }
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
