// Pool de mídias da etapa Inserção de Mídias: imagens e vídeos enviados pelo usuário, organizados em pastas.
// Fica só neste computador (IndexedDB "ed-pool"), entre projetos: o arquivo nunca sobe para o servidor.
// A mídia é arrastada do pool para a linha do tempo (entra no ponto solto) ou para a caixa de uma fala do roteiro.
import { create } from 'zustand'
import { sondar } from '../media/ler'
import { converterMidia, ehMidiaAceita, motivoRecusa } from '../media/converter'

export interface MidiaPool {
  id: string
  nome: string
  tamanho: number
  video: boolean
  /** Miniatura (imagem: o próprio arquivo, via URL do objeto; vídeo: quadro em data URL). */
  thumb: string | null
  dur?: number
  w?: number
  h?: number
  /** Pasta (null = na raiz de Minhas mídias). */
  pasta: string | null
  criado: number
  arquivo: File
  /** Formato original quando a mídia foi convertida no envio (ex.: "PSD", "AVI"). */
  de?: string
  /** Gerada pela IA: o pedido que a criou (para regenerar outra igual, ou com o texto mudado). */
  ia?: GeradaIA
}

/** O pedido que gerou uma mídia com IA. */
export interface GeradaIA {
  /** a cena que foi para o gerador (em inglês, ou o texto do usuário) */
  cena: string
  /** a mesma cena em português, a que o usuário vê e edita */
  cena_pt: string
  tipo: 'imagem' | 'video'
  motor: string
  estilo: string
  /** s (só nos vídeos criados com IA antes de o motor de vídeo sair) */
  duracao?: number
  /** O que o pedido sempre leva no fim (a cena de uma abertura deixa lugar para o título), mesmo com o texto mudado. */
  fim?: string
}

export interface PastaPool {
  id: string
  nome: string
  criado: number
  /** Pasta-mãe (null ou ausente = na raiz). */
  pai?: string | null
}

const BANCO = 'ed-pool'
const MIDIAS = 'midias'
const PASTAS = 'pastas'

/** Tipo do arraste do pool (dataTransfer): o id da mídia. */
export const ARRASTE_POOL = 'application/x-ed-midia'
/** Arrastando várias mídias selecionadas: os ids em JSON (ARRASTE_POOL leva a que o ponteiro pegou). */
export const ARRASTE_VARIAS = 'application/x-ed-midias'

/**
 * Mídias selecionadas em Minhas mídias (caixa de seleção, Ctrl/Shift + clique, como no Windows). ancora = a do último
 * clique (o Shift seleciona dela até a clicada); levando = os ids que estão sendo arrastados juntos (2 ou mais).
 */
export const useSelPool = create<{ ids: string[]; ancora: string | null; levando: string[] }>(() => ({ ids: [], ancora: null, levando: [] }))

/** Os ids que vieram num soltar do pool (várias, se arrastou uma seleção; senão, a mídia arrastada). */
export function idsArrastados(dt: DataTransfer): string[] {
  try {
    const v = JSON.parse(dt.getData(ARRASTE_VARIAS) || '[]')
    if (Array.isArray(v) && v.length > 1) return v.filter((x): x is string => typeof x === 'string')
  } catch {
    /* sem a lista: só a mídia arrastada */
  }
  const id = dt.getData(ARRASTE_POOL)
  return id ? [id] : []
}

let banco: Promise<IDBDatabase> | null = null
function abrir(): Promise<IDBDatabase> {
  if (banco) return banco
  banco = new Promise((ok, falhou) => {
    const r = indexedDB.open(BANCO, 1)
    r.onupgradeneeded = () => {
      r.result.createObjectStore(MIDIAS, { keyPath: 'id' })
      r.result.createObjectStore(PASTAS, { keyPath: 'id' })
    }
    r.onsuccess = () => ok(r.result)
    r.onerror = () => {
      banco = null
      falhou(r.error)
    }
  })
  return banco
}

async function tx<T>(tabela: string, modo: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await abrir()
  return new Promise((ok, falhou) => {
    const t = db.transaction(tabela, modo)
    const r = fn(t.objectStore(tabela))
    t.oncomplete = () => ok(r ? r.result : undefined)
    t.onerror = () => falhou(t.error)
    t.onabort = () => falhou(t.error)
  })
}


interface EstadoPool {
  carregado: boolean
  midias: MidiaPool[]
  pastas: PastaPool[]
  /** Pasta aberta (null = a raiz de Minhas mídias). */
  aberta: string | null
  busca: string
  /** Enviando (nº de arquivos ainda sendo lidos). */
  enviando: number
  /** Arquivo sendo convertido agora (vídeos informam o andamento, 0..1). */
  convertendo: { nome: string; p: number | null } | null
  erro: string | null
  /** Mídia sendo arrastada do pool (para a linha do tempo mostrar onde ela entra). */
  arrastando: MidiaPool | null
}

export const usePool = create<EstadoPool>(() => ({
  carregado: false,
  midias: [],
  pastas: [],
  aberta: null,
  busca: '',
  enviando: 0,
  convertendo: null,
  erro: null,
  arrastando: null,
}))

/** URL das imagens (o arquivo inteiro serve de miniatura): criadas uma vez por mídia. */
const urls = new Map<string, string>()
function comThumb(m: MidiaPool): MidiaPool {
  if (m.video) return m
  let u = urls.get(m.id)
  if (!u) {
    u = URL.createObjectURL(m.arquivo)
    urls.set(m.id, u)
  }
  return { ...m, thumb: u }
}

let carga: Promise<void> | null = null
/** Lê o que está guardado neste navegador, uma vez só (mais de uma tela pede ao mesmo tempo). */
export function carregarPool(): Promise<void> {
  if (usePool.getState().carregado) return Promise.resolve()
  return (carga ??= lerPool().finally(() => (carga = null)))
}
async function lerPool() {
  try {
    const [ms, ps] = await Promise.all([
      tx<MidiaPool[]>(MIDIAS, 'readonly', (s) => s.getAll() as IDBRequest<MidiaPool[]>),
      tx<PastaPool[]>(PASTAS, 'readonly', (s) => s.getAll() as IDBRequest<PastaPool[]>),
    ])
    usePool.setState({
      carregado: true,
      midias: (ms || []).map(comThumb).sort((a, b) => b.criado - a.criado),
      pastas: (ps || []).sort((a, b) => a.criado - b.criado),
    })
  } catch (e) {
    usePool.setState({ carregado: true, erro: 'Não deu para abrir o pool de mídias neste navegador: ' + (e as Error).message })
  }
}


const novoId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2))

/** Envia arquivos do computador para o pool (na pasta indicada; sem ela, na pasta aberta). */
export async function enviarParaPool(files: File[], destino?: string | null, ia?: GeradaIA): Promise<MidiaPool[]> {
  const lista = files.filter(ehMidiaAceita)
  const erros = files.filter((f) => !ehMidiaAceita(f)).map((f) => '"' + f.name + '": ' + motivoRecusa(f))
  const novas: MidiaPool[] = []
  usePool.setState({ erro: erros.length ? erros.join('\n') : null })
  if (!lista.length) return novas
  const pasta = destino !== undefined ? destino : usePool.getState().aberta
  usePool.setState((s) => ({ enviando: s.enviando + lista.length }))
  for (const orig of lista) {
    try {
      usePool.setState({ convertendo: { nome: orig.name, p: null } })
      const { arquivo: f, de } = await converterMidia(orig, (p) => usePool.setState({ convertendo: { nome: orig.name, p } }))
      const video = !f.type.startsWith('image/')
      let m: MidiaPool = { id: novoId(), nome: f.name, tamanho: f.size, video, thumb: null, pasta, criado: Date.now(), arquivo: f, ...(de ? { de } : {}), ...(ia ? { ia } : {}) }
      if (video) {
        const r = await sondar(f)
        URL.revokeObjectURL(r.url)
        m = { ...m, thumb: r.thumb || null, dur: r.dur, w: r.w, h: r.h }
      } else {
        const d = await dimensoesImagem(f)
        m = { ...m, w: d?.w, h: d?.h }
      }
      await tx(MIDIAS, 'readwrite', (s) => s.put(m))
      const mt = comThumb(m)
      novas.push(mt)
      usePool.setState((s) => ({ midias: [mt, ...s.midias] }))
    } catch (e) {
      erros.push('"' + orig.name + '": ' + (e as Error).message)
      usePool.setState({ erro: erros.join('\n') })
    } finally {
      usePool.setState((s) => ({ enviando: s.enviando - 1, convertendo: null }))
    }
  }
  return novas
}

function dimensoesImagem(f: File): Promise<{ w: number; h: number } | null> {
  return new Promise((ok) => {
    const u = URL.createObjectURL(f)
    const im = new Image()
    im.onload = () => (URL.revokeObjectURL(u), ok({ w: im.naturalWidth, h: im.naturalHeight }))
    im.onerror = () => (URL.revokeObjectURL(u), ok(null))
    im.src = u
  })
}

/** Cria a pasta dentro de outra (pai) ou na raiz; quem está aberto continua aberto. */
export async function criarPasta(nome: string, pai: string | null = null): Promise<PastaPool | null> {
  const n = nome.trim()
  if (!n) return null
  const p: PastaPool = { id: novoId(), nome: n, criado: Date.now(), pai }
  await tx(PASTAS, 'readwrite', (s) => s.put(p))
  usePool.setState((s) => ({ pastas: [...s.pastas, p] }))
  return p
}

/** O caminho até a pasta, da raiz para dentro (sem a raiz). */
export function caminhoPasta(id: string | null): PastaPool[] {
  const { pastas } = usePool.getState()
  const r: PastaPool[] = []
  const vistos = new Set<string>()
  for (let p = pastas.find((x) => x.id === id); p && !vistos.has(p.id); p = pastas.find((x) => x.id === p!.pai)) {
    vistos.add(p.id)
    r.unshift(p)
  }
  return r
}

/** A pasta e as subpastas dela (a pasta primeiro, as mais fundas por último). */
export function pastasDentro(id: string): string[] {
  const { pastas } = usePool.getState()
  const out = [id]
  for (let i = 0; i < out.length; i++) for (const p of pastas) if ((p.pai ?? null) === out[i]) out.push(p.id)
  return out
}

/** As mídias da pasta, com as das subpastas, na ordem da tela (a pasta primeiro). */
export function midiasDaPasta(id: string): string[] {
  const { midias } = usePool.getState()
  return pastasDentro(id).flatMap((pid) => midias.filter((m) => m.pasta === pid).map((m) => m.id))
}

export async function renomearPasta(id: string, nome: string) {
  const p = usePool.getState().pastas.find((x) => x.id === id)
  const n = nome.trim()
  if (!p || !n || n === p.nome) return
  const np = { ...p, nome: n }
  await tx(PASTAS, 'readwrite', (s) => s.put(np))
  usePool.setState((s) => ({ pastas: s.pastas.map((x) => (x.id === id ? np : x)) }))
}

/** Apaga a pasta; as mídias e as subpastas dela sobem para a pasta-mãe (ou para a raiz). */
export async function apagarPasta(id: string) {
  const p = usePool.getState().pastas.find((x) => x.id === id)
  if (!p) return
  const pai = p.pai ?? null
  const soltas = usePool.getState().midias.filter((m) => m.pasta === id).map((m) => ({ ...m, pasta: pai }))
  for (const m of soltas) await tx(MIDIAS, 'readwrite', (s) => s.put(semThumbImagem(m)))
  const filhas = usePool.getState().pastas.filter((x) => x.pai === id).map((x) => ({ ...x, pai }))
  for (const f of filhas) await tx(PASTAS, 'readwrite', (s) => s.put(f))
  await tx(PASTAS, 'readwrite', (s) => s.delete(id))
  usePool.setState((s) => ({
    pastas: s.pastas.filter((x) => x.id !== id).map((x) => (x.pai === id ? { ...x, pai } : x)),
    midias: s.midias.map((m) => (m.pasta === id ? { ...m, pasta: pai } : m)),
    aberta: s.aberta === id ? pai : s.aberta,
  }))
}

export async function moverParaPasta(midiaId: string, pasta: string | null) {
  const m = usePool.getState().midias.find((x) => x.id === midiaId)
  if (!m || m.pasta === pasta) return
  const nm = { ...m, pasta }
  await tx(MIDIAS, 'readwrite', (s) => s.put(semThumbImagem(nm)))
  usePool.setState((s) => ({ midias: s.midias.map((x) => (x.id === midiaId ? nm : x)) }))
}

/** Tira a mídia do pool (o insert que já usa o arquivo continua no projeto). */
export async function apagarMidia(id: string) {
  await tx(MIDIAS, 'readwrite', (s) => s.delete(id))
  const u = urls.get(id)
  if (u) {
    URL.revokeObjectURL(u)
    urls.delete(id)
  }
  usePool.setState((s) => ({ midias: s.midias.filter((x) => x.id !== id) }))
}

/** A URL de objeto da imagem não vai para o banco (vale só nesta aba). */
const semThumbImagem = (m: MidiaPool): MidiaPool => (m.video ? m : { ...m, thumb: null })

export const midiaPorId = (id: string) => usePool.getState().midias.find((m) => m.id === id) || null

/** Quanto tempo a mídia ocupa ao entrar: vídeo até 4 s (ou o que ele tiver); imagem 4 s. */
export const duracaoInsert = (m: Pick<MidiaPool, 'video' | 'dur'>) => (m.video && m.dur && m.dur > 0 ? Math.max(0.5, Math.min(4, m.dur)) : 4)
