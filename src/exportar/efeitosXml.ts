// Os efeitos do vídeo base no projeto do Premiere e do DaVinci. Os da câmera viram quadros-chave no próprio clipe da gravação. Os que mudam ou cobrem a
// imagem não têm um igual que os dois programas abram do mesmo jeito: cada bloco com um deles sai também num MP4 já com o efeito, sem som, em efeitos/,
// numa faixa logo acima da gravação. Ela continua inteira embaixo: apagar o clipe de cima tira o efeito.
import { VERSAO_FX } from '../editor/efeitosDesenho'
import { FPS, type Corte, type Tratado } from '../xml/gerarXml'
import { roundEven } from '../xml/numeros'
import { blocosTratados, emQuadros } from './efeitosCortes'
import { moHash } from './motionMov'
import { renderizarMp4, type CameraMp4 } from './mp4'
import { lerArquivo } from './pasta'
import { naPasta } from './saida'

const q = (s: number) => roundEven(s * FPS)

export interface PedidoTratados {
  pasta: FileSystemDirectoryHandle
  abs: (rel: string) => string
  cortes: Corte[]
  cameras: CameraMp4[]
  W: number
  H: number
  /** Onde o vídeo começa na sequência (s). */
  comeco: number
  prog: (p: number) => void
  parar?: () => boolean
}
/** Deixa em efeitos/ o MP4 de cada bloco (a não ser que já esteja lá) e diz onde cada um entra. */
export async function gravarTratados({ pasta, abs, cortes, cameras, W, H, comeco, prog, parar }: PedidoTratados): Promise<Tratado[]> {
  const certos = emQuadros(cortes, comeco)
  const blocos = blocosTratados(cortes)
  const quadros = blocos.map(([i, j]) => [q(comeco + cortes[i].seqInicio), q(comeco + cortes[j].seqFim)] as [number, number])
  const total = quadros.reduce((a, [de, ate]) => a + ate - de, 0)
  const saida = naPasta(pasta)
  const out: Tratado[] = []
  let feitos = 0
  for (const [k, [i, j]] of blocos.entries()) {
    const [de, ate] = quadros[k]
    if (ate <= de) continue
    const dele = certos.slice(Math.max(0, i - 1), j + 2)
    const arqs = [...new Set(dele.map((c) => c.camera ?? 0))].map((n) => [n, (cameras[n].arquivo as File).name, cameras[n].arquivo.size, cameras[n].enq])
    const nome = ['efeito', ...cortes[i].fx!.map((e) => e.id)].join('_').slice(0, 44) + '_' + moHash(JSON.stringify([VERSAO_FX, W, H, de, ate, dele, arqs])) + '.mp4'
    const rel = 'efeitos/' + nome
    if (!(await lerArquivo(pasta, rel))?.size) {
      const g = await saida.abrir(rel)
      try {
        await renderizarMp4({
          W, H, cortes: certos, cameras, inserts: [], motions: [], soQuadros: [de, ate], destino: g.destino, parar,
          prog: (p) => prog((feitos + p * (ate - de)) / total),
        })
      } catch (e) {
        await g.desistir()
        throw e
      }
      await g.pronto()
    }
    feitos += ate - de
    prog(feitos / total)
    out.push({ nome, caminho: abs(rel), duracao: (ate - de) / FPS + 0.001, seqInicio: cortes[i].seqInicio, seqFim: cortes[j].seqFim })
  }
  return out
}
