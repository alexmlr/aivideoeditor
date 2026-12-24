// Cada motion vira um .mov ProRes 4444 com alfa (1920×1080, 29,97 fps), igual ao export do protótipo (moRender em
// motion.js + ffmpeg do servidor local). Aqui os quadros são desenhados no canvas e montados pelo ffmpeg.wasm.
// O nome do arquivo leva um hash do conteúdo (template, textos, duração, estilo e posição): o mesmo motion não é
// renderizado de novo se o arquivo já estiver na pasta do projeto.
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
export function renderizarMov(m: Motion, est: EstiloId, prog: (p: number) => void): Promise<Uint8Array> {
  // um render por vez (o ffmpeg.wasm é um só)
  const r = fila.then(() => render(m, est, prog))
  fila = r.catch(() => undefined)
  return r
}

async function render(m: Motion, est: EstiloId, prog: (p: number) => void): Promise<Uint8Array> {
  await prepararFontesMo([m])
  const ff = await carregarFfmpeg()
  const cv = document.createElement('canvas')
  cv.width = MO_W
  cv.height = MO_H
  const c = cv.getContext('2d')!
  const n = Math.max(1, Math.round(m.dur * MO_FPS))
  const pasta = 'mo' + Date.now().toString(36)
  await ff.createDir(pasta)
  const nomes: string[] = []
  try {
    let ant: Uint8Array | null = null
    for (let f = 0; f < n; f++) {
      const t = f / MO_FPS
      // quadros parados (entre a entrada e a saída) repetem o anterior, sem desenhar de novo
      let png: Uint8Array
      if (ant && f > 0 && moEstatico(m, t) && moEstatico(m, (f - 1) / MO_FPS)) png = ant
      else {
        c.setTransform(1, 0, 0, 1, 0, 0)
        c.clearRect(0, 0, MO_W, MO_H)
        moDesenha(c, m, t, est)
        png = await pngDe(cv)
        ant = png
      }
      const nome = pasta + '/f_' + String(f).padStart(5, '0') + '.png'
      await ff.writeFile(nome, png.slice()) // cópia: o worker fica com o buffer enviado
      nomes.push(nome)
      prog((0.6 * (f + 1)) / n)
    }
    const saida = pasta + '/saida.mov'
    const aoProgredir = ({ progress }: { progress: number }) => prog(0.6 + 0.4 * Math.max(0, Math.min(1, progress)))
    ff.on('progress', aoProgredir)
    let cod: number
    try {
      cod = await ff.exec(['-y', '-hide_banner', '-loglevel', 'error', '-framerate', '30000/1001', '-i', pasta + '/f_%05d.png',
        // prores_aw (perfil 4 = 4444 com alfa): no wasm é ~4,5× mais rápido que o prores_ks do protótipo, mesmo formato
        '-c:v', 'prores', '-profile:v', '4', '-pix_fmt', 'yuva444p10le', '-vendor', 'apl0', saida])
    } finally {
      ff.off('progress', aoProgredir)
    }
    if (cod !== 0) throw new Error('o ffmpeg não montou o vídeo do motion (código ' + cod + ')')
    const dados = (await ff.readFile(saida)) as Uint8Array
    await ff.deleteFile(saida)
    prog(1)
    return dados
  } finally {
    for (const x of nomes) await ff.deleteFile(x).catch(() => undefined)
    await ff.deleteDir(pasta).catch(() => undefined)
  }
}
