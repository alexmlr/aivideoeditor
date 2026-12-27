// Pasta do projeto no computador (File System Access API, Chrome e Edge). O app grava ali o XML, os motions, os sons
// e os inserts. O navegador não diz o caminho da pasta no disco: o usuário cola o caminho uma vez, e com ele
// o XML aponta para os arquivos. As pastas com caminho conhecido ficam lembradas: escolhendo de novo uma delas, uma subpasta
// ou uma vizinha, o caminho já vem preenchido. A pasta escolhida também fica lembrada (IndexedDB) entre as sessões.

type Pasta = FileSystemDirectoryHandle
interface PastaComPermissao extends Pasta {
  queryPermission?: (o: { mode: 'readwrite' }) => Promise<PermissionState>
  requestPermission?: (o: { mode: 'readwrite' }) => Promise<PermissionState>
}
type Seletor = (o?: { id?: string; mode?: 'read' | 'readwrite' }) => Promise<Pasta>

export const temPastas = () => typeof (window as unknown as { showDirectoryPicker?: Seletor }).showDirectoryPicker === 'function'

// ---------- IndexedDB: a última pasta escolhida ----------
function banco(): Promise<IDBDatabase> {
  return new Promise((ok, erro) => {
    const r = indexedDB.open('edv-exportar', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('pastas')
    r.onsuccess = () => ok(r.result)
    r.onerror = () => erro(r.error)
  })
}
async function guardar(h: Pasta | null) {
  await gravarChave('projeto', h)
}
async function gravarChave(chave: string, v: unknown) {
  const db = await banco()
  await new Promise<void>((ok, erro) => {
    const tx = db.transaction('pastas', 'readwrite')
    if (v) tx.objectStore('pastas').put(v, chave)
    else tx.objectStore('pastas').delete(chave)
    tx.oncomplete = () => ok()
    tx.onerror = () => erro(tx.error)
  })
  db.close()
}
/** A pasta escolhida da última vez (sem pedir permissão ainda). */
export const pastaSalva = () => lerChave<Pasta>('projeto')
async function lerChave<T>(chave: string): Promise<T | null> {
  try {
    const db = await banco()
    const h = await new Promise<T | null>((ok) => {
      const r = db.transaction('pastas').objectStore('pastas').get(chave)
      r.onsuccess = () => ok((r.result as T) || null)
      r.onerror = () => ok(null)
    })
    db.close()
    return h
  } catch {
    return null
  }
}

/** Abre o seletor de pasta. Cancelar devolve null. */
export async function escolherPasta(): Promise<Pasta | null> {
  try {
    const h = await (window as unknown as { showDirectoryPicker: Seletor }).showDirectoryPicker({ id: 'edv-projeto', mode: 'readwrite' })
    await guardar(h).catch(() => undefined)
    return h
  } catch (e) {
    if ((e as Error).name === 'AbortError') return null
    throw e
  }
}

/** Confere (e pede, se precisar: só funciona dentro de um clique) a permissão de gravar na pasta. */
export async function permitir(h: Pasta, pedir: boolean): Promise<boolean> {
  const p = h as PastaComPermissao
  if (!p.queryPermission) return true
  if ((await p.queryPermission({ mode: 'readwrite' })) === 'granted') return true
  if (!pedir || !p.requestPermission) return false
  return (await p.requestPermission({ mode: 'readwrite' })) === 'granted'
}

// ---------- caminho da pasta no disco (colado pelo usuário) ----------
/** Uma pasta de que já se sabe o caminho. */
export interface PastaConhecida {
  h: Pasta
  c: string
}
/** 'certo' = é ele mesmo; 'sugerido' = deduzido de outra pasta, o usuário confere; '' = não dá para saber. */
export interface CaminhoAchado {
  c: string
  como: 'certo' | 'sugerido' | ''
}
const MAX_CONHECIDAS = 30
const PREFIXO = 'edv-caminho:'

const subir = (c: string, n: number) => {
  const sep = c.includes('\\') && !c.includes('/') ? '\\' : '/'
  const p = c.split(/[\\/]/)
  return p.length > n ? p.slice(0, -n).join(sep) : ''
}
/**
 * O caminho da pasta h a partir das pastas conhecidas (a mais recente primeiro): a mesma pasta, uma dentro da outra (o
 * navegador diz quais subpastas há entre as duas) ou, sem isso, ao lado da última usada. `antigos`: caminhos sem a pasta.
 */
export async function deduzirCaminho(h: Pasta, conhecidas: PastaConhecida[], antigos: string[] = []): Promise<CaminhoAchado> {
  for (const k of conhecidas) if (await k.h.isSameEntry(h)) return { c: k.c, como: 'certo' }
  for (const k of conhecidas) {
    const dentro = await k.h.resolve(h)
    if (dentro?.length) return { c: juntarCaminho(k.c, dentro.join('/')), como: 'certo' }
    const fora = await h.resolve(k.h)
    const c = fora?.length ? subir(k.c, fora.length) : ''
    if (c && !conferirCaminho(c, h.name)) return { c, como: 'certo' }
  }
  const mesmoNome = antigos.find((c) => !conferirCaminho(c, h.name))
  if (mesmoNome) return { c: mesmoNome, como: 'sugerido' }
  const pai = subir(conhecidas[0]?.c || antigos[0] || '', 1)
  return pai ? { c: juntarCaminho(pai, h.name), como: 'sugerido' } : { c: '', como: '' }
}
/** O caminho da pasta escolhida, pelo que já foi usado neste navegador. */
export async function caminhoDaPasta(h: Pasta): Promise<CaminhoAchado> {
  const antigos: string[] = []
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k?.startsWith(PREFIXO)) antigos.push(localStorage.getItem(k) || '')
    }
  } catch {
    /* sem localStorage */
  }
  try {
    return await deduzirCaminho(h, (await lerChave<PastaConhecida[]>('conhecidas')) ?? [], antigos.filter(Boolean))
  } catch {
    return { c: '', como: '' }
  }
}
/** Guarda o caminho (já conferido) da pasta. */
export async function salvarCaminho(h: Pasta, c: string) {
  try {
    const outras: PastaConhecida[] = []
    for (const k of (await lerChave<PastaConhecida[]>('conhecidas')) ?? []) if (!(await k.h.isSameEntry(h))) outras.push(k)
    await gravarChave('conhecidas', [{ h, c }, ...outras].slice(0, MAX_CONHECIDAS))
  } catch {
    /* sem armazenamento: só não lembra */
  }
}
/** Limpa o caminho colado: tira aspas, barras repetidas (menos o \\ do começo de um caminho de rede) e a barra do fim. */
export function limparCaminho(c: string): string {
  const t = c.trim().replace(/^["']|["']$/g, '').trim()
  const rede = /^\\\\[^\\/]/.test(t)
  const x = t.replace(/[\\/]{2,}/g, (m) => m[0]).replace(/[\\/]+$/, '')
  return rede ? '\\' + x : x
}
/**
 * Confere o caminho colado: absoluto (C:\..., \\servidor\... ou /Users/...) e terminado no nome da pasta escolhida.
 * Devolve a mensagem do problema ou '' se está bom.
 */
export function conferirCaminho(c: string, nomePasta: string): string {
  if (!c) return 'Cole o caminho da pasta.'
  if (!/^([a-zA-Z]:[\\/]|\\\\|\/)/.test(c)) return 'O caminho precisa começar pelo disco (ex.: C:\\...) ou por / no Mac.'
  const ult = c.split(/[\\/]/).pop()
  if (ult !== nomePasta) return 'O caminho precisa terminar na pasta escolhida ("' + nomePasta + '").'
  return ''
}
/** Caminho de um arquivo dentro da pasta (rel com /), com a barra que o caminho da pasta usa. */
export function juntarCaminho(base: string, rel: string): string {
  const sep = base.includes('\\') && !base.includes('/') ? '\\' : '/'
  return base + sep + rel.split('/').join(sep)
}

// ---------- arquivos ----------
async function subpasta(h: Pasta, partes: string[], criar: boolean): Promise<Pasta> {
  let d = h
  for (const p of partes) d = await d.getDirectoryHandle(p, { create: criar })
  return d
}
/** Grava o arquivo em rel (ex.: "motion/x.mov"), criando as subpastas. */
export async function gravar(h: Pasta, rel: string, dados: Blob | Uint8Array | string): Promise<number> {
  const partes = rel.split('/')
  const nome = partes.pop()!
  const d = await subpasta(h, partes, true)
  const fh = await d.getFileHandle(nome, { create: true })
  const w = await fh.createWritable()
  await w.write(dados as FileSystemWriteChunkType)
  await w.close()
  return typeof dados === 'string' ? new Blob([dados]).size : dados instanceof Blob ? dados.size : dados.byteLength
}
/** Abre um arquivo para ser gravado aos poucos: ele só fica no lugar quando é fechado. */
export async function abrirParaGravar(h: Pasta, rel: string): Promise<FileSystemWritableFileStream> {
  const partes = rel.split('/')
  const nome = partes.pop()!
  return (await (await subpasta(h, partes, true)).getFileHandle(nome, { create: true })).createWritable()
}
/** Os arquivos de uma subpasta (nenhum, se ela não existe). */
export async function arquivosDe(h: Pasta, rel: string): Promise<File[]> {
  try {
    const l: File[] = []
    for await (const e of (await subpasta(h, rel.split('/'), false)).values()) if (e.kind === 'file') l.push(await (e as FileSystemFileHandle).getFile())
    return l
  } catch {
    return []
  }
}
/** Tira da pasta um arquivo gravado pelo app (um que ficou pela metade, por exemplo). */
export async function apagar(h: Pasta, rel: string) {
  const partes = rel.split('/')
  const nome = partes.pop()!
  await subpasta(h, partes, false)
    .then((d) => d.removeEntry(nome))
    .catch(() => undefined)
}
/** O arquivo em rel, se existir (com o tamanho certo, quando informado). */
export async function lerArquivo(h: Pasta, rel: string, tamanho?: number): Promise<File | null> {
  try {
    const partes = rel.split('/')
    const nome = partes.pop()!
    const f = await (await (await subpasta(h, partes, false)).getFileHandle(nome)).getFile()
    return tamanho == null || f.size === tamanho ? f : null
  } catch {
    return null
  }
}
/**
 * Procura na pasta (e nas subpastas, até `prof` níveis) um arquivo com o mesmo nome e tamanho. Devolve o caminho
 * relativo (com /) ou null. É assim que o XML acha o vídeo original e os inserts enviados.
 */
export async function procurar(h: Pasta, nome: string, tamanho: number, prof = 3): Promise<string | null> {
  const fila: [Pasta, string, number][] = [[h, '', 0]]
  while (fila.length) {
    const [d, rel, n] = fila.shift()!
    const sub: [Pasta, string, number][] = []
    for await (const e of d.values()) {
      if (e.kind === 'file' && e.name === nome) {
        try {
          if ((await (e as FileSystemFileHandle).getFile()).size === tamanho) return rel + e.name
        } catch {
          /* sem acesso */
        }
      } else if (e.kind === 'directory' && n < prof && !e.name.startsWith('.')) sub.push([e as Pasta, rel + e.name + '/', n + 1])
    }
    fila.push(...sub)
  }
  return null
}
