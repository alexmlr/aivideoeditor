// Cada motion vira um .mov ProRes 4444 com alfa (1920×1080, 29,97 fps), igual ao export do protótipo (moRender em
// motion.js + ffmpeg do servidor local); o título da abertura também (vinhetas.ts). Aqui os quadros são desenhados no canvas e montados pelo ffmpeg.wasm.
// O nome do arquivo leva um hash do conteúdo (template, textos, duração, estilo e posição): o mesmo motion não é
// renderizado de novo se o arquivo já estiver na pasta do projeto.
// Os quadros vão em lotes, e um quadro parado é montado uma vez só: no ProRes cada quadro se basta, então ele é repetido na emenda
// dos pedaços, que é só uma cópia.
import { MO_FPS, MO_H, MO_TPL, MO_W, type Motion } from '../core/motion'
import { moDesenha, moEstatico, moXfEf, prepararFontesMo, type EstiloId } from '../editor/motionDesenho'
import { carregarFfmpeg } from './ffmpeg'

export function moChave(m: Motion, est: EstiloId): string {
  const x = moXfEf(m, est)
  // o texto ajustado (fonte, cores...) entra só quando existe: os motions sem ele mantêm o mesmo nome de arquivo
  return JSON.stringify(([m.tpl, m.campos, m.dur, est] as unknown[]).concat(x ? [x] : []).concat(m.tx ? [m.tx] : []))
}
export function moHash(s: string): string {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(36)
}
/** Nome do arquivo (sem extensão): template + hash do conteúdo. */
export function moNomeArq(m: Motion, est: EstiloId): string {
  return (
    MO_TPL[m.tpl].n
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_') +
    '_' +
    moHash(moChave(m, est))
  )
}

function pngDe(cv: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((ok, erro) =>
    cv.toBlob((b) => (b ? b.arrayBuffer().then((a) => ok(new Uint8Array(a)), erro) : erro(new Error('o navegador não gerou o quadro'))), 'image/png'),
  )
}

let fila: Promise<unknown> = Promise.resolve()

/** Renderiza o motion. `prog` recebe de 0 a 1 (quadros até 0,6; ffmpeg até 1). */
export async function renderizarMov(m: Motion, est: EstiloId, prog: (p: number) => void): Promise<Uint8Array> {
  await prepararFontesMo([m])
  return renderizarAlfa(
    {
      w: MO_W, h: MO_H, n: Math.max(1, Math.round(m.dur * MO_FPS)),
      desenhar: (c, t) => moDesenha(c, m, t, est),
      // quadros parados (entre a entrada e a saída) repetem o anterior, sem desenhar de novo
      igual: (t, antes) => moEstatico(m, t) && moEstatico(m, antes),
    },
    prog,
  )
}

/** Um vídeo com fundo transparente, desenhado quadro a quadro. */
export interface VideoAlfa {
  w: number
  h: number
  /** Quantos quadros. */
  n: number
  desenhar: (c: CanvasRenderingContext2D, t: number) => void
  /** O quadro em t é igual ao anterior. */
  igual?: (t: number, antes: number) => boolean
  parar?: () => boolean
}
/** Quantos quadros vão para o ffmpeg de cada vez: a barra anda a cada lote, e a memória não enche. */
const LOTE = 10
/** Os quadros em lotes: até LOTE que mudam, ou um parado e quantas vezes ele aparece. */
export function lotesDe(n: number, igual?: VideoAlfa['igual']): { f: number; n: number; vezes: number }[] {
  const out: { f: number; n: number; vezes: number }[] = []
  for (let f = 0, vezes = 1; f < n; f += vezes) {
    vezes = 1
    while (f + vezes < n && igual?.((f + vezes) / MO_FPS, (f + vezes - 1) / MO_FPS)) vezes++
    const ult = out[out.length - 1]
    if (vezes === 1 && ult?.vezes === 1 && ult.n < LOTE) ult.n++
    else out.push({ f, n: 1, vezes })
  }
  return out
}
export function renderizarAlfa(q: VideoAlfa, prog: (p: number) => void): Promise<Uint8Array> {
  // um render por vez (o ffmpeg.wasm é um só)
  const r = fila.then(() => render(q, prog))
  fila = r.catch(() => undefined)
  return r
}

async function render({ w, h, n, desenhar, igual, parar }: VideoAlfa, prog: (p: number) => void): Promise<Uint8Array> {
  const ff = await carregarFfmpeg()
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  const c = cv.getContext('2d')!
  const pasta = 'mo' + Date.now().toString(36)
  await ff.createDir(pasta)
  const noDisco = new Set<string>()
  const guarda = async (nome: string, dados: Uint8Array | string) => {
    noDisco.add(nome)
    await ff.writeFile(pasta + '/' + nome, dados)
  }
  const apaga = async (nome: string) => {
    noDisco.delete(nome)
    await ff.deleteFile(pasta + '/' + nome).catch(() => undefined)
  }
  const roda = async (saida: string, ...args: string[]) => {
    noDisco.add(saida)
    const cod = await ff.exec(['-y', '-hide_banner', '-loglevel', 'error', ...args, pasta + '/' + saida])
    if (cod !== 0) throw new Error('o ffmpeg não montou o vídeo com transparência (código ' + cod + ')')
  }
  const lotes = lotesDe(n, igual)
  const total = lotes.reduce((s, x) => s + x.n, 0)
  let feitos = 0
  let montando: Promise<void> = Promise.resolve()
  const monta = async (k: number, quadros: Uint8Array[]) => {
    for (const [i, png] of quadros.entries()) await guarda('q' + k + '_' + i + '.png', png)
    await roda('p' + k + '.mov', '-framerate', '30000/1001', '-i', pasta + '/q' + k + '_%d.png',
      // prores_aw (perfil 4 = 4444 com alfa): no wasm é ~4,5× mais rápido que o prores_ks do protótipo, mesmo formato
      '-c:v', 'prores', '-profile:v', '4', '-pix_fmt', 'yuva444p10le', '-vendor', 'apl0')
    for (const i of quadros.keys()) await apaga('q' + k + '_' + i + '.png')
    feitos += quadros.length
    prog((0.97 * feitos) / total)
  }
  try {
    for (const [k, x] of lotes.entries()) {
      const quadros: Uint8Array[] = []
      for (let i = 0; i < x.n; i++) {
        if (parar?.()) throw new Error('Cancelado.')
        c.setTransform(1, 0, 0, 1, 0, 0)
        c.clearRect(0, 0, w, h)
        desenhar(c, (x.f + i) / MO_FPS)
        quadros.push(await pngDe(cv))
      }
      // (um lote é desenhado enquanto o ffmpeg monta o de antes)
      await montando
      montando = monta(k, quadros)
      montando.catch(() => undefined)
    }
    await montando
    // a emenda, só copiando
    const pedacos: string[] = []
    for (const [k, x] of lotes.entries()) {
      const parado = x.vezes > 1
      if (parado) await roda('r' + k + '.mov', '-stream_loop', String(x.vezes - 1), '-i', pasta + '/p' + k + '.mov', '-c', 'copy')
      pedacos.push((parado ? 'r' : 'p') + k + '.mov')
    }
    await guarda('lista.txt', pedacos.map((x) => "file '" + x + "'\n").join(''))
    // (setts: cada quadro recebe a sua hora exata, porque a soma das durações dos pedaços vai arredondando)
    await roda('saida.mov', '-f', 'concat', '-safe', '0', '-i', pasta + '/lista.txt', '-c', 'copy', '-bsf:v', 'setts=ts=N*1001:duration=1001', '-video_track_timescale', '30000')
    const dados = (await ff.readFile(pasta + '/saida.mov')) as Uint8Array
    prog(1)
    return dados
  } finally {
    await montando.catch(() => undefined)
    for (const x of noDisco) await apaga(x)
    await ff.deleteDir(pasta).catch(() => undefined)
  }
}
