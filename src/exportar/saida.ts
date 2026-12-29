// Para onde vai o que é exportado: a pasta que a pessoa escolheu ou, sem pasta, os Downloads do navegador. Neste caso o vídeo é escrito num
// canto do próprio navegador (ele não cabe na memória) e, pronto, é entregue como qualquer download.
import { entregar } from '../editor/downloads'
import { abrirParaGravar, apagar, gravar, lerArquivo } from './pasta'

export interface Gravando {
  /** Quem escreve o fecha quando termina. */
  destino: FileSystemWritableFileStream
  /** Depois de fechado: o arquivo, já no lugar dele. */
  pronto: () => Promise<File>
  desistir: () => Promise<void>
}
export interface Saida {
  /** A pasta (null = os Downloads). */
  pasta: FileSystemDirectoryHandle | null
  /** Um arquivo grande, escrito aos poucos. rel = o lugar dentro da pasta (nos Downloads, só o nome). */
  abrir: (rel: string) => Promise<Gravando>
  /** Um arquivo pequeno, de uma vez. */
  gravar: (rel: string, dados: Blob | string) => Promise<number>
}

export const naPasta = (pasta: FileSystemDirectoryHandle): Saida => ({
  pasta,
  abrir: async (rel) => {
    const destino = await abrirParaGravar(pasta, rel)
    return {
      destino,
      pronto: async () => {
        const f = await lerArquivo(pasta, rel)
        if (!f) throw new Error('O arquivo não ficou na pasta.')
        return f
      },
      desistir: async () => {
        await destino.abort().catch(() => undefined)
        await apagar(pasta, rel)
      },
    }
  },
  gravar: (rel, dados) => gravar(pasta, rel, dados),
})

const CANTO = 'edv-saidas'
const canto = async () => (await navigator.storage.getDirectory()).getDirectoryHandle(CANTO, { create: true })
let limpo: Promise<void> | null = null
/** O que ficou das outras vezes já está nos Downloads: sai daqui. (O de outra aba, ainda sendo escrito, não deixa.) */
const limpar = () =>
  (limpo ??= canto()
    .then(async (d) => {
      const nomes: string[] = []
      for await (const [n] of (d as unknown as { entries: () => AsyncIterable<[string, unknown]> }).entries()) nomes.push(n)
      for (const n of nomes) await d.removeEntry(n).catch(() => undefined)
    })
    .catch(() => undefined))
const soNome = (rel: string) => rel.split('/').pop()!

export const nosDownloads = (): Saida => ({
  pasta: null,
  abrir: async (rel) => {
    await limpar()
    const d = await canto()
    const aqui = Date.now().toString(36) + '-' + soNome(rel)
    const fh = await d.getFileHandle(aqui, { create: true })
    const destino = await fh.createWritable()
    return {
      destino,
      pronto: async () => {
        const f = await fh.getFile()
        entregar(f, soNome(rel))
        return f
      },
      desistir: async () => {
        await destino.abort().catch(() => undefined)
        await d.removeEntry(aqui).catch(() => undefined)
      },
    }
  },
  gravar: async (rel, dados) => {
    const b = typeof dados === 'string' ? new Blob([dados], { type: 'text/plain;charset=utf-8' }) : dados
    entregar(b, soNome(rel))
    return b.size
  },
})
/** O navegador consegue montar o vídeo sem uma pasta? */
export const temDownloads = () => typeof navigator !== 'undefined' && !!navigator.storage?.getDirectory && typeof FileSystemFileHandle !== 'undefined' && 'createWritable' in FileSystemFileHandle.prototype
