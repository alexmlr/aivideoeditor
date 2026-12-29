// Pastas do computador em Minhas mídias (Windows ou Mac), soltas ou escolhidas: cada pasta vira uma pasta de Minhas mídias, com
// as subpastas e as mídias dentro (convertidas como no envio comum). Arquivos que não são mídia ficam de fora, e os do
// sistema (.DS_Store, Thumbs.db...) nem contam.
import { ehMidiaAceita, motivoRecusa } from '../media/converter'
import { criarPasta, enviarParaPool, usePool } from './pool'

interface Arvore {
  arquivos: File[]
  pastas: { nome: string; arvore: Arvore }[]
}

/** Arquivos do sistema e ocultos, ignorados sem aviso. */
const DO_SISTEMA = /^(\.|thumbs\.db$|desktop\.ini$|icon\r?$)/i

const arquivoDe = (e: FileSystemFileEntry) => new Promise<File>((ok, falha) => e.file(ok, falha))

async function lerPasta(dir: FileSystemDirectoryEntry): Promise<Arvore> {
  const leitor = dir.createReader()
  const entradas: FileSystemEntry[] = []
  // o navegador entrega a pasta em lotes (de 100 no Chrome): lê até vir vazio
  for (;;) {
    const lote = await new Promise<FileSystemEntry[]>((ok, falha) => leitor.readEntries(ok, falha))
    if (!lote.length) break
    entradas.push(...lote)
  }
  return montar(entradas)
}

async function montar(entradas: FileSystemEntry[]): Promise<Arvore> {
  const arv: Arvore = { arquivos: [], pastas: [] }
  for (const e of entradas.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))) {
    if (DO_SISTEMA.test(e.name)) continue
    if (e.isDirectory) arv.pastas.push({ nome: e.name, arvore: await lerPasta(e as FileSystemDirectoryEntry) })
    else if (e.isFile) arv.arquivos.push(await arquivoDe(e as FileSystemFileEntry))
  }
  return arv
}

/** A árvore de uma pasta escolhida no botão: o navegador entrega os arquivos numa lista só, cada um com o caminho dele. */
export function arvoreDe(files: File[]): Arvore {
  const raiz: Arvore = { arquivos: [], pastas: [] }
  const caminho = (f: File) => f.webkitRelativePath || f.name
  for (const f of [...files].sort((a, b) => caminho(a).localeCompare(caminho(b), undefined, { numeric: true }))) {
    const partes = caminho(f).split('/')
    if (partes.some((p) => DO_SISTEMA.test(p))) continue
    let onde = raiz
    for (const nome of partes.slice(0, -1)) {
      let p = onde.pastas.find((x) => x.nome === nome)
      if (!p) onde.pastas.push((p = { nome, arvore: { arquivos: [], pastas: [] } }))
      onde = p.arvore
    }
    onde.arquivos.push(f)
  }
  return raiz
}

/** Quantas mídias há na árvore (as pastas sem nenhuma mídia não são criadas). */
const contar = (a: Arvore): number => a.arquivos.filter(ehMidiaAceita).length + a.pastas.reduce((n, p) => n + contar(p.arvore), 0)
const ignorados = (a: Arvore): number => a.arquivos.filter((f) => !ehMidiaAceita(f)).length + a.pastas.reduce((n, p) => n + ignorados(p.arvore), 0)

/**
 * Lê o que foi solto (arquivos e pastas). Precisa ser chamada dentro do evento de soltar: o navegador só entrega as
 * entradas ali. A promessa termina quando tudo foi enviado para a pasta de destino.
 */
export function soltarNoPool(dt: DataTransfer, destino: string | null): Promise<void> {
  const entradas = [...dt.items]
    .filter((i) => i.kind === 'file')
    .map((i) => i.webkitGetAsEntry?.())
    .filter((e): e is FileSystemEntry => !!e)
  const temPasta = entradas.some((e) => e.isDirectory)
  // sem pastas (ou navegador sem webkitGetAsEntry): o envio de sempre
  if (!temPasta) return enviarParaPool([...dt.files], destino).then(() => {})
  return montar(entradas).then((arv) => enviarTudo(arv, destino))
}
/** Uma pasta escolhida no botão ("Enviar uma pasta"). */
export const enviarPasta = (files: File[], destino: string | null) => enviarTudo(arvoreDe(files), destino)

async function enviarTudo(arv: Arvore, destino: string | null) {
  // cada envio limpa o aviso do anterior: junta todos e mostra no fim
  const avisos = arv.arquivos.filter((f) => !ehMidiaAceita(f)).map((f) => '"' + f.name + '": ' + motivoRecusa(f))
  const fora = ignorados(arv) - avisos.length
  await enviarArvore(arv, destino, avisos)
  if (fora) avisos.push(fora === 1 ? '1 arquivo das pastas ficou de fora (não é imagem nem vídeo).' : fora + ' arquivos das pastas ficaram de fora (não são imagem nem vídeo).')
  usePool.setState({ erro: avisos.length ? avisos.join('\n') : null })
}

async function enviarArvore(a: Arvore, destino: string | null, avisos: string[]) {
  const midias = a.arquivos.filter(ehMidiaAceita)
  if (midias.length) {
    await enviarParaPool(midias, destino)
    const erro = usePool.getState().erro
    if (erro) avisos.push(erro)
  }
  for (const p of a.pastas) {
    if (!contar(p.arvore)) continue
    const nova = await criarPasta(p.nome, destino)
    if (nova) await enviarArvore(p.arvore, nova.id, avisos)
  }
}
