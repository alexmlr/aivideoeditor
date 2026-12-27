// ffmpeg.wasm: carregado só quando precisa (~32 MB, fica no cache do navegador depois). Monta os motions com fundo transparente e converte
// os vídeos que o navegador não abre. Roda num worker, sem servidor: o vídeo e os quadros nunca saem do computador.
import { FFmpeg } from '@ffmpeg/ffmpeg'
import coreURL from '@ffmpeg/core?url'
import wasmURL from '@ffmpeg/core/wasm?url'

/** Cada chamada deixa um resto na pilha do ffmpeg.wasm, e perto da 160ª ele quebra ("memory access out of bounds"): antes disso, entra outro. */
const MAX_CHAMADAS = 100

export interface Tarefa {
  /** Os arquivos que ele lê. Os dados passam para o worker: depois daqui, ficam vazios. */
  entra: [nome: string, dados: Uint8Array | string][]
  args: string[]
  /** O arquivo que ele grava. */
  sai: string
  prog?: (p: number) => void
}

/** Um ffmpeg.wasm que faz uma tarefa por vez e se troca por um novo antes de quebrar. */
export function criarMontador() {
  let ff: Promise<FFmpeg> | null = null
  let chamadas = 0
  let fila: Promise<unknown> = Promise.resolve()
  const fechar = () => {
    ff?.then((f) => f.terminate()).catch(() => undefined)
    ff = null
    chamadas = 0
  }
  const ligar = async () => {
    const f = new FFmpeg()
    await f.load({ coreURL, wasmURL })
    return f
  }
  const uma = async ({ entra, args, sai, prog }: Tarefa): Promise<Uint8Array<ArrayBuffer>> => {
    if (chamadas >= MAX_CHAMADAS) fechar()
    chamadas++
    const ouve = ({ progress }: { progress: number }) => prog?.(Math.max(0, Math.min(1, progress)))
    try {
      const f = await (ff ??= ligar())
      f.on('progress', ouve)
      try {
        for (const [nome, dados] of entra) await f.writeFile(nome, dados)
        const cod = await f.exec([...args, sai])
        if (cod !== 0) throw new Error('o ffmpeg parou com o código ' + cod)
        const dados = await f.readFile(sai)
        if (typeof dados === 'string') throw new Error('o ffmpeg devolveu um texto')
        for (const nome of [...entra.map(([x]) => x), sai]) await f.deleteFile(nome)
        return dados as Uint8Array<ArrayBuffer>
      } finally {
        f.off('progress', ouve)
      }
    } catch (e) {
      // (pode ter sobrado arquivo pela metade, ou a memória dele quebrou: a próxima tarefa começa num limpo)
      fechar()
      throw e
    }
  }
  return {
    fazer(t: Tarefa) {
      const r = fila.then(() => uma(t))
      fila = r.catch(() => undefined)
      return r
    },
    fechar,
  }
}
/** O do app todo: converte mídias e monta motions. */
export const montador = criarMontador()
