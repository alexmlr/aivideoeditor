// Escolher ou soltar vídeos do computador guardando o acesso a eles (File System Access, no Chrome e no Edge). É esse acesso que deixa um
// projeto salvo reabrir com um clique, sem procurar o arquivo de novo e sem copiar o vídeo para lugar nenhum. Nos outros navegadores vale o
// seletor comum: o projeto também é salvo, e ao reabrir a pessoa mostra onde está o vídeo.

export const EXTENSOES_VIDEO = /\.(mxf|mov|mp4|mkv|avi|mts|m2ts|webm)$/i
/** Os formatos do seletor comum. */
export const ACEITA_VIDEO = 'video/*,.mxf,.mts,.m2ts,.mkv'
export const ehVideo = (f: { type: string; name: string }) => /^video\//.test(f.type) || EXTENSOES_VIDEO.test(f.name)

const cabos = new WeakMap<File, FileSystemFileHandle>()
/** O acesso ao arquivo que o navegador deixa guardar (se ele veio com um). */
export const caboDe = (f: File): FileSystemFileHandle | undefined => cabos.get(f)
export const lembrarCabo = (f: File, h: FileSystemFileHandle) => void cabos.set(f, h)
async function doCabo(h: FileSystemFileHandle): Promise<File> {
  const f = await h.getFile()
  cabos.set(f, h)
  return f
}

type Seletor = (o: { id: string; multiple: boolean; types: { description: string; accept: Record<string, string[]> }[] }) => Promise<FileSystemFileHandle[]>
const seletor = () => (window as unknown as { showOpenFilePicker?: Seletor }).showOpenFilePicker

/** Abre o seletor de arquivos do computador (dentro de um clique). Desistir devolve uma lista vazia. */
export async function pedirVideos(varios = true): Promise<File[]> {
  const abrir = seletor()
  if (abrir) {
    try {
      const hs = await abrir({ id: 'zivo-video', multiple: varios, types: [{ description: 'Vídeos', accept: { 'video/*': ['.mp4', '.mov', '.mxf', '.mkv', '.avi', '.mts', '.m2ts', '.webm', '.m4v'] } }] })
      return await Promise.all(hs.map(doCabo))
    } catch (e) {
      if ((e as Error).name === 'AbortError') return []
      // (bloqueado, como dentro de outra página: vai pelo seletor comum)
    }
  }
  return new Promise((ok) => {
    const i = document.createElement('input')
    i.type = 'file'
    i.accept = ACEITA_VIDEO
    i.multiple = varios
    i.onchange = () => ok([...(i.files ?? [])])
    i.oncancel = () => ok([])
    i.click()
  })
}

type ItemComCabo = DataTransferItem & { getAsFileSystemHandle?: () => Promise<FileSystemHandle | null> }
/** Os vídeos soltos na tela. Uma pasta também vale: entram os vídeos que estão dentro dela. */
export function videosSoltos(dt: DataTransfer): Promise<File[]> {
  const comuns = [...dt.files]
  // (o navegador só deixa pedir o acesso antes de o soltar acabar: por isso tudo de uma vez, aqui)
  const pedidos = [...dt.items].filter((i) => i.kind === 'file').map((i) => (i as ItemComCabo).getAsFileSystemHandle?.() ?? null)
  if (!pedidos.length || pedidos.some((p) => !p)) return Promise.resolve(comuns.filter(ehVideo))
  return Promise.all(pedidos)
    .then(async (hs) => {
      const out: File[] = []
      for (const h of hs) {
        if (h?.kind === 'file') out.push(await doCabo(h as FileSystemFileHandle))
        else if (h?.kind === 'directory')
          for await (const x of (h as unknown as { values: () => AsyncIterable<FileSystemHandle> }).values()) if (x.kind === 'file' && EXTENSOES_VIDEO.test(x.name)) out.push(await doCabo(x as FileSystemFileHandle))
      }
      return out.filter(ehVideo)
    })
    .catch(() => comuns.filter(ehVideo))
}
