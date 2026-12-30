// As logos da pessoa, tiradas das artes dela, que viram a estrela da abertura. Quem acha e recorta é o logoWorker.ts, no computador dela; aqui elas ficam
// guardadas neste navegador, e daqui saem prontas para o modelo que as usa. O projeto leva a cópia da que está no vídeo.
import { modeloComArte, type ArteAbertura, type LogoArte } from '../core/arteAbertura'
import type { MidiaVinheta, ModeloVinheta } from '../core/vinheta'
import { useArtes } from './artes'
import type { LogoLida, PedidoLogo, RespostaLogo } from './logoWorker'
import { fundoPara } from './vinhetaBase'

export type { LogoLida } from './logoWorker'

// ---------- achar e recortar ----------
let worker: Worker | null = null
let seq = 0
const espera = new Map<number, { ok: (l: LogoLida | null) => void; falhou: (e: Error) => void }>()
/** Procura a logo numa imagem ou, com `area`, recorta a que está ali. null = não há nenhuma. */
export function lerLogo(arquivo: Blob, o: Pick<PedidoLogo, 'area' | 'comFundo'> = {}): Promise<LogoLida | null> {
  if (!worker) {
    worker = new Worker(new URL('./logoWorker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }: MessageEvent<RespostaLogo>) => {
      const x = espera.get(data.id)
      espera.delete(data.id)
      if (data.erro == null) x?.ok(data.lida ?? null)
      else x?.falhou(new Error(data.erro))
    }
    worker.onerror = (e) => {
      for (const x of espera.values()) x.falhou(new Error(e.message || 'A leitura da logo parou.'))
      espera.clear()
      worker = null
    }
  }
  const id = ++seq
  return new Promise((ok, falhou) => {
    espera.set(id, { ok, falhou })
    worker!.postMessage({ id, arquivo, ...o } satisfies PedidoLogo)
  })
}

// ---------- guardar ----------
const CHAVE = 'edv-logos'
/** Além das que estão em alguma abertura, quantas das últimas ficam. */
const SOLTAS = 4
/** O endereço (data:) de cada uma, da mais antiga para a mais nova. */
let guardadas: Map<string, string> | null = null
function todas(): Map<string, string> {
  if (guardadas) return guardadas
  guardadas = new Map()
  try {
    const j = JSON.parse(localStorage.getItem(CHAVE) || '{}') as Record<string, unknown>
    for (const [id, src] of Object.entries(j)) if (typeof src === 'string' && src.startsWith('data:image/')) guardadas.set(id, src)
  } catch {
    /* navegação privada, ou estragado: começa vazio */
  }
  return guardadas
}
function gravar() {
  const xs = [...todas()]
  const emUso = new Set(useArtes.getState().lista.map((a) => a.logo?.id))
  const usadas = xs.filter(([id]) => emUso.has(id))
  const soltas = xs.filter(([id]) => !emUso.has(id)).slice(-SOLTAS)
  // (sem espaço: ficam só as das aberturas; nem assim, as de agora valem até fechar a aba)
  for (const lista of [[...usadas, ...soltas], usadas])
    try {
      return localStorage.setItem(CHAVE, JSON.stringify(Object.fromEntries(lista)))
    } catch {
      /* tenta com menos */
    }
}
const comoTexto = (b: Blob) =>
  new Promise<string>((ok, erro) => {
    const r = new FileReader()
    r.onload = () => ok(r.result as string)
    r.onerror = () => erro(new Error('Não deu para guardar a logo.'))
    r.readAsDataURL(b)
  })
/** Guarda uma recém-recortada e devolve a ficha dela. */
export async function guardarLogo(l: LogoLida): Promise<LogoArte> {
  const id = 'logo-' + (Date.now() + ++seq).toString(36)
  todas().set(id, await comoTexto(l.img))
  gravar()
  return { id, w: l.w, h: l.h, fundo: l.fundo, cores: l.cores, partes: l.partes, ...(l.difusa && { difusa: true }) }
}
/** O endereço da imagem dela, para mostrar ('' = não está mais neste navegador). */
export const srcDaLogo = (l: Pick<LogoArte, 'id'>) => todas().get(l.id) ?? ''

const midias = new Map<string, MidiaVinheta>()
/** Ela como a imagem que o modelo leva: a mesma sempre, para nada se redesenhar à toa. */
export function midiaDaLogo(l: LogoArte): MidiaVinheta | null {
  const ja = midias.get(l.id)
  if (ja) return ja
  const src = srcDaLogo(l)
  if (!src) return null
  // (sem fetch: a política de segurança da página não deixa pedir um endereço data:)
  const bytes = Uint8Array.from(atob(src.slice(src.indexOf(',') + 1)), (c) => c.charCodeAt(0))
  const arquivo = new Blob([bytes], { type: src.slice(5, src.indexOf(';')) })
  const m: MidiaVinheta = { nome: 'Logo.webp', arquivo, url: URL.createObjectURL(arquivo), w: l.w, h: l.h, daArte: l.id }
  midias.set(l.id, m)
  return m
}

/** O modelo vestido com esta arte e, se ela tem uma logo, com a logo no meio de tudo. Uma logo que veio de outra arte não passa para esta. */
export function vestirArte(m: ModeloVinheta, arte: ArteAbertura): ModeloVinheta {
  const { logo: antes, ...resto } = m
  // (reaberto em outro navegador, o projeto traz a dela)
  const logo = (arte.revela && arte.logo && midiaDaLogo(arte.logo)) || (antes?.daArte && antes.daArte !== arte.logo?.id ? undefined : antes)
  return modeloComArte({ ...resto, ...(logo && { logo }) }, arte)
}

/** Só ela, sobre a cor em que ela vive: a imagem que vai para a Zivo IA (JPEG em base64). */
export async function fotoDaLogo(l: LogoArte): Promise<string | null> {
  const m = midiaDaLogo(l)
  if (!m) return null
  const im = new Image()
  im.src = m.url
  await im.decode()
  const k = Math.min(1, 860 / Math.max(im.naturalWidth, im.naturalHeight))
  const [w, h] = [Math.round(im.naturalWidth * k), Math.round(im.naturalHeight * k)]
  const folga = Math.round(Math.max(w, h) * 0.08)
  const cv = Object.assign(document.createElement('canvas'), { width: w + folga * 2, height: h + folga * 2 })
  const c = cv.getContext('2d')!
  c.imageSmoothingQuality = 'high'
  c.fillStyle = l.fundo || fundoPara(im, '#ffffff', '#101018')
  c.fillRect(0, 0, cv.width, cv.height)
  c.drawImage(im, folga, folga, w, h)
  return cv.toDataURL('image/jpeg', 0.88).split(',')[1]
}
