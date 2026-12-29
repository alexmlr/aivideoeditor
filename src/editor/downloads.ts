// Tudo o que o editor entrega para o computador da pessoa passa por aqui: o vídeo exportado, o projeto, as legendas, as miniaturas, uma
// mídia da pasta. Cada arquivo aparece na bandeja do alto (BandejaDownloads.tsx) como nos downloads do navegador: andando, com o tempo que
// falta, e depois com o tamanho e o lugar em que ficou.
import { create } from 'zustand'

export type TipoArquivo = 'video' | 'audio' | 'projeto' | 'legenda' | 'imagem' | 'texto' | 'zip'
export interface Download {
  id: number
  nome: string
  tipo: TipoArquivo
  /** O nome da pasta em que ele fica; '' = os Downloads do navegador. */
  pasta: string
  estado: 'indo' | 'pronto' | 'erro'
  /** 0 a 1. */
  pct: number
  /** Quanto falta (s); null = ainda não dá para saber. */
  falta: number | null
  bytes: number
  erro: string
  /** Veio junto com outro: entra na lista sem aviso. */
  quieto?: boolean
  /** Para assistir ou baixar de novo (enquanto o arquivo ainda está no lugar). */
  ler?: () => Promise<Blob | null>
  parar?: () => void
}
interface Estado {
  lista: Download[]
  /** Os que terminaram e ainda estão no aviso do canto. */
  avisos: number[]
  /** A pessoa pediu para ser avisada pelo sistema quando a exportação acabar com a página escondida. */
  avisar: boolean
}
const AVISAR = 'edv-avisar-fim'
const querAviso = () => {
  try {
    return localStorage.getItem(AVISAR) === '1' && Notification.permission === 'granted'
  } catch {
    return false
  }
}
export const useDownloads = create<Estado>(() => ({ lista: [], avisos: [], avisar: querAviso() }))
const EST = useDownloads.getState

const TIPOS: [RegExp, TipoArquivo][] = [
  [/\.(mp4|mov|webm|mkv|m4v)$/i, 'video'],
  [/\.(mp3|wav|m4a|ogg)$/i, 'audio'],
  [/\.xml$/i, 'projeto'],
  [/\.(srt|vtt)$/i, 'legenda'],
  [/\.(png|jpe?g|webp|gif|bmp|psd|ai|tiff?)$/i, 'imagem'],
  [/\.zip$/i, 'zip'],
]
export const tipoDe = (nome: string): TipoArquivo => TIPOS.find(([r]) => r.test(nome))?.[1] ?? 'texto'

/** Quanto falta (s), pelo ritmo dos últimos segundos. */
export function ritmo(agora = () => performance.now()) {
  let xs: { t: number; p: number }[] = []
  return (p: number): number | null => {
    const t = agora()
    // (recuou: é outra coisa andando)
    if (xs.length && p < xs[xs.length - 1].p) xs = []
    xs.push({ t, p })
    while (xs.length > 2 && t - xs[0].t > 20000) xs.shift()
    const a = xs[0]
    if (t - a.t < 3000 || p - a.p < 0.004) return null
    return (((1 - p) / (p - a.p)) * (t - a.t)) / 1000
  }
}
/** "falta 1 min", "faltam 25 s": arredondado, para não ficar pulando. */
export function txtFalta(s: number | null): string {
  if (s == null) return ''
  if (s < 8) return 'quase lá'
  if (s < 55) return 'faltam uns ' + Math.ceil(s / 5) * 5 + ' s'
  const m = Math.round(s / 60)
  if (m < 60) return m <= 1 ? 'falta cerca de 1 min' : 'faltam uns ' + m + ' min'
  const h = Math.floor(m / 60)
  return 'faltam uns ' + h + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '')
}
/** O mesmo, sozinho numa linha: com maiúscula, e com o que dizer enquanto não dá para saber. */
export function fraseFalta(falta: number | null): string {
  const t = txtFalta(falta)
  return t ? t[0].toUpperCase() + t.slice(1) : 'Calculando o tempo…'
}

let n = 0
const mudar = (id: number, p: Partial<Download>) => useDownloads.setState((s) => ({ lista: s.lista.map((d) => (d.id === id ? { ...d, ...p } : d)) }))
const MAX_LISTA = 30
function por(d: Omit<Download, 'id'>): number {
  const id = ++n
  useDownloads.setState((s) => ({ lista: [{ ...d, id }, ...s.lista].slice(0, MAX_LISTA) }))
  return id
}
export const dispensarAviso = (id: number) => useDownloads.setState((s) => ({ avisos: s.avisos.filter((x) => x !== id) }))
export const tirarDaLista = (id: number) => useDownloads.setState((s) => ({ lista: s.lista.filter((d) => d.id !== id), avisos: s.avisos.filter((x) => x !== id) }))
/** Tira da lista tudo o que já acabou (os arquivos continuam no computador). */
export const limparLista = () => useDownloads.setState((s) => ({ lista: s.lista.filter((d) => d.estado === 'indo'), avisos: [] }))

/** Fica pronto: o aviso aparece no canto da tela e, com a página escondida, também no sistema (se a pessoa pediu). */
function acabou(id: number, quieto = false) {
  const d = EST().lista.find((x) => x.id === id)
  if (!d) return
  if (!quieto) useDownloads.setState((s) => ({ avisos: [...s.avisos.filter((x) => x !== id), id].slice(-3) }))
}
export interface Baixando {
  andar: (pct: number) => void
  pronto: (o: { bytes: number; ler?: Download['ler'] }) => void
  falhar: (erro: string) => void
  /** Cancelado: sai da lista. */
  largar: () => void
}
/** Um arquivo que demora para ficar pronto. */
export function comecarDownload({ nome, tipo = tipoDe(nome), pasta = '', parar }: { nome: string; tipo?: TipoArquivo; pasta?: string; parar?: () => void }): Baixando {
  const id = por({ nome, tipo, pasta, estado: 'indo', pct: 0, falta: null, bytes: 0, erro: '', parar })
  const falta = ritmo()
  let mostrado = 0
  return {
    andar: (pct) => {
      // (um aviso por quadro do vídeo é demais para a tela)
      const agora = performance.now()
      if (agora - mostrado < 120) return
      mostrado = agora
      mudar(id, { pct: Math.max(0, Math.min(1, pct)), falta: falta(pct) })
    },
    pronto: ({ bytes, ler }) => {
      mudar(id, { estado: 'pronto', pct: 1, falta: null, bytes, ler, parar: undefined })
      acabou(id)
    },
    falhar: (erro) => mudar(id, { estado: 'erro', erro, falta: null, parar: undefined }),
    largar: () => tirarDaLista(id),
  }
}
/** Um arquivo que já está no lugar. quieto = entra na lista sem o aviso no canto (veio junto com outro). */
export function jaBaixado({ nome, tipo = tipoDe(nome), pasta = '', bytes, ler, quieto }: { nome: string; tipo?: TipoArquivo; pasta?: string; bytes: number; ler?: Download['ler']; quieto?: boolean }) {
  acabou(por({ nome, tipo, pasta, estado: 'pronto', pct: 1, falta: null, bytes, erro: '', ler, quieto }), quieto)
}
/** O arquivo foi apagado ou mudou de lugar. */
export const sumiu = (id: number) => mudar(id, { estado: 'erro', erro: 'O arquivo não está mais onde foi gravado', ler: undefined })

/** Entrega o arquivo ao navegador, que o põe nos Downloads. */
export function entregar(b: Blob, nome: string) {
  const url = URL.createObjectURL(b)
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  document.body.append(a)
  a.click()
  a.remove()
  // (um vídeo grande leva um tempo para ser copiado)
  setTimeout(() => URL.revokeObjectURL(url), 10 * 60000)
}
/** Baixa um arquivo que já está pronto na página. */
export function baixarArquivo(dados: Blob | string, nome: string) {
  const b = typeof dados === 'string' ? new Blob([dados], { type: 'text/plain;charset=utf-8' }) : dados
  entregar(b, nome)
  jaBaixado({ nome, bytes: b.size, ler: async () => b })
}

// ---------- o aviso do sistema ----------
export const podeAvisar = () => typeof Notification !== 'undefined' && Notification.permission !== 'denied'
/** Liga ou desliga o aviso (na primeira vez, o navegador pergunta). */
export async function mudarAviso(liga: boolean) {
  const ok = liga && podeAvisar() && (Notification.permission === 'granted' || (await Notification.requestPermission()) === 'granted')
  try {
    localStorage.setItem(AVISAR, ok ? '1' : '0')
  } catch {
    /* sem localStorage: vale até fechar a página */
  }
  useDownloads.setState({ avisar: ok })
}
/** Avisa pelo sistema, se a pessoa pediu e não está olhando a página. */
export function avisarSistema(titulo: string, corpo: string) {
  if (!EST().avisar || !document.hidden || !podeAvisar()) return
  try {
    const x = new Notification(titulo, { body: corpo, tag: 'zivo-exportacao' })
    x.onclick = () => {
      window.focus()
      x.close()
    }
  } catch {
    /* alguns navegadores só avisam pelo service worker */
  }
}
