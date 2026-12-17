// Conversão no navegador dos formatos que o editor (e o Premiere/DaVinci) não leem direto.
// Tudo roda na máquina do usuário: o arquivo nunca sai do computador.
// Imagens viram PNG (mantém a transparência) e vídeos viram MP4 H.264/AAC.
// Cada biblioteca só é baixada quando aparece um arquivo daquele formato.

const ext = (nome: string) => (nome.match(/\.([^.]+)$/)?.[1] || '').toLowerCase()

/** Imagens que o navegador lê e os editores importam: ficam como estão. */
const IMG_DIRETO = ['jpg', 'jpeg', 'png', 'gif', 'bmp']
/** O navegador lê, mas os editores não (ou não bem): viram PNG. */
const IMG_NAVEGADOR = ['webp', 'avif', 'svg', 'ico', 'cur', 'jfif', 'pjpeg', 'pjp', 'apng']
const IMG_PSD = ['psd', 'psb']
const IMG_PDF = ['ai', 'pdf']
const IMG_TIFF = ['tif', 'tiff']
const IMG_HEIC = ['heic', 'heif', 'hif']
/** RAW de câmera: usa a prévia JPEG em tamanho cheio que a câmera grava dentro do arquivo. */
const IMG_RAW = ['dng', 'cr2', 'cr3', 'nef', 'nrw', 'arw', 'srf', 'sr2', 'raf', 'orf', 'rw2', 'pef', 'srw', 'x3f', '3fr', 'erf', 'kdc', 'mrw', 'iiq', 'rwl']
/** Vídeos que o navegador costuma tocar: só convertem se a sonda disser que não toca. */
const VID_DIRETO = ['mp4', 'm4v', 'mov', 'webm']
/** Vídeos que sempre passam pela conversão. */
const VID_CONVERTER = ['mkv', 'avi', 'wmv', 'asf', 'flv', 'f4v', 'mpg', 'mpeg', 'm2v', 'mpe', 'vob', 'ts', 'mts', 'm2ts', 'mxf', '3gp', '3g2', 'ogv', 'ogg', 'dv', 'divx', 'xvid', 'rm', 'rmvb', 'gifv', 'hevc', 'h264', 'y4m']

export const EXTENSOES_ACEITAS = [
  ...IMG_DIRETO, ...IMG_NAVEGADOR, ...IMG_PSD, ...IMG_PDF, ...IMG_TIFF, ...IMG_HEIC, ...IMG_RAW, ...VID_DIRETO, ...VID_CONVERTER,
]

/** Para o `accept` dos campos de arquivo. */
export const ACCEPT_MIDIAS = 'image/*,video/*,' + EXTENSOES_ACEITAS.map((e) => '.' + e).join(',')

/** Formatos que não dá para abrir no navegador, com o motivo (para a mensagem de erro). */
const SEM_SUPORTE: Record<string, string> = {
  eps: 'EPS é PostScript, que o navegador não lê. Exporte como PNG, PDF ou SVG.',
  indd: 'Arquivo do InDesign. Exporte a página como PNG ou PDF.',
  aep: 'Projeto do After Effects. Renderize como MP4 ou MOV.',
  prproj: 'Projeto do Premiere. Exporte o vídeo como MP4.',
  xd: 'Arquivo do Adobe XD. Exporte como PNG ou SVG.',
  fig: 'Arquivo do Figma. Exporte como PNG ou SVG.',
  sketch: 'Arquivo do Sketch. Exporte como PNG ou SVG.',
  cdr: 'Arquivo do CorelDRAW. Exporte como PNG, PDF ou SVG.',
}

/** Erro já explicado para o usuário (os das bibliotecas viram uma mensagem genérica). */
class Aviso extends Error {}

export type Tipo = 'imagem' | 'video' | 'nao'

/** O que é o arquivo, pelo tipo e pela extensão. */
export function tipoDe(f: File): Tipo {
  const e = ext(f.name)
  if (SEM_SUPORTE[e]) return 'nao'
  if ([...IMG_DIRETO, ...IMG_NAVEGADOR, ...IMG_PSD, ...IMG_PDF, ...IMG_TIFF, ...IMG_HEIC, ...IMG_RAW].includes(e)) return 'imagem'
  if ([...VID_DIRETO, ...VID_CONVERTER].includes(e)) return 'video'
  if (f.type === 'application/pdf' || f.type === 'image/vnd.adobe.photoshop') return 'imagem'
  if (f.type.startsWith('image/')) return 'imagem'
  if (f.type.startsWith('video/')) return 'video'
  return 'nao'
}

export const ehMidiaAceita = (f: File) => tipoDe(f) !== 'nao'

/** Mensagem para um arquivo que não entra. */
export function motivoRecusa(f: File): string {
  return SEM_SUPORTE[ext(f.name)] || 'Formato não suportado.'
}

export interface Convertido {
  arquivo: File
  /** Formato de origem em maiúsculas (ex.: "PSD"), quando houve conversão. */
  de?: string
}

/** Nome do convertido: "arte.psd" vira "arte-psd.png" (não colide com um "arte.png" que já exista). */
const renomear = (nome: string, nova: string) => {
  const e = ext(nome)
  const base = e ? nome.slice(0, -(e.length + 1)) : nome
  return base + (e ? '-' + e : '') + '.' + nova
}

/** Maior lado das imagens vetoriais (PDF, AI, SVG) ao virar PNG. */
const LADO_VETOR = 3840

/**
 * Converte o arquivo quando precisa. Vídeo que o navegador já toca e imagem comum voltam como estão.
 * `aoProgredir` recebe 0..1 (só os vídeos informam o andamento).
 */
export async function converterMidia(f: File, aoProgredir?: (p: number) => void): Promise<Convertido> {
  const e = ext(f.name)
  const tipo = tipoDe(f)
  if (tipo === 'nao') throw new Aviso(motivoRecusa(f))
  if (tipo === 'video') return converterVideo(f, e, aoProgredir)
  if (IMG_DIRETO.includes(e)) return { arquivo: f }
  const de = (e || f.type.split('/')[1] || 'imagem').toUpperCase()
  let canvas: HTMLCanvasElement
  try {
    canvas = await decodificar(f, e)
  } catch (er) {
    if (er instanceof Aviso) throw er
    throw new Aviso('Não deu para ler este ' + de + ': o arquivo pode estar corrompido ou numa versão que o navegador não abre.')
  }
  if (canvas === SEM_CONVERSAO) return { arquivo: f }
  return { arquivo: new File([await pngDe(canvas)], renomear(f.name, 'png'), { type: 'image/png' }), de }
}

const SEM_CONVERSAO = {} as HTMLCanvasElement

async function decodificar(f: File, e: string): Promise<HTMLCanvasElement> {
  let canvas: HTMLCanvasElement
  if (IMG_PSD.includes(e) || f.type === 'image/vnd.adobe.photoshop') canvas = await dePsd(f)
  else if (IMG_PDF.includes(e) || f.type === 'application/pdf') canvas = await dePdf(f)
  else if (IMG_TIFF.includes(e)) canvas = await deTiff(f)
  else if (IMG_HEIC.includes(e)) canvas = await deHeic(f)
  else if (IMG_RAW.includes(e)) canvas = await deRaw(f)
  else if (e === 'svg' || f.type === 'image/svg+xml') canvas = await deSvg(f)
  else if (IMG_NAVEGADOR.includes(e)) canvas = await doNavegador(f)
  else canvas = SEM_CONVERSAO
  return canvas
}

// ---------- imagens ----------

function novoCanvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w))
  c.height = Math.max(1, Math.round(h))
  return c
}

function pngDe(c: HTMLCanvasElement): Promise<Blob> {
  return new Promise((ok, falha) => c.toBlob((b) => (b ? ok(b) : falha(new Aviso('Não deu para gerar o PNG (imagem grande demais?).'))), 'image/png'))
}

function canvasDeBitmap(b: ImageBitmap | HTMLImageElement, w = 'naturalWidth' in b ? b.naturalWidth : b.width, h = 'naturalHeight' in b ? b.naturalHeight : b.height) {
  const c = novoCanvas(w, h)
  c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height)
  return c
}

function carregarImg(src: string): Promise<HTMLImageElement> {
  return new Promise((ok, falha) => {
    const im = new Image()
    im.onload = () => ok(im)
    im.onerror = () => falha(new Error('O navegador não conseguiu abrir a imagem.'))
    im.src = src
  })
}

async function doNavegador(f: Blob): Promise<HTMLCanvasElement> {
  try {
    const b = await createImageBitmap(f)
    const c = canvasDeBitmap(b)
    b.close()
    return c
  } catch {
    const u = URL.createObjectURL(f)
    try {
      return canvasDeBitmap(await carregarImg(u))
    } finally {
      URL.revokeObjectURL(u)
    }
  }
}

/** Photoshop: a imagem composta (todas as camadas visíveis), que o arquivo guarda com "Maximizar compatibilidade". */
async function dePsd(f: File): Promise<HTMLCanvasElement> {
  const { readPsd } = await import('ag-psd')
  const buf = await f.arrayBuffer()
  const psd = readPsd(buf, { skipLayerImageData: true, skipThumbnail: true })
  if (psd.canvas) return psd.canvas
  // sem a composta: lê as camadas e junta na ordem
  const comCamadas = readPsd(buf, { skipThumbnail: true })
  const c = novoCanvas(comCamadas.width, comCamadas.height)
  const g = c.getContext('2d')!
  const desenhar = (ls: typeof comCamadas.children) => {
    for (const l of ls || []) {
      if (l.hidden) continue
      if (l.children) desenhar(l.children)
      else if (l.canvas) {
        g.globalAlpha = l.opacity ?? 1
        g.drawImage(l.canvas, l.left || 0, l.top || 0)
      }
    }
  }
  desenhar(comCamadas.children)
  g.globalAlpha = 1
  return c
}

/** Illustrator (salvo com "Criar arquivo compatível com PDF", o padrão) e PDF: a 1ª página, com fundo transparente. */
async function dePdf(f: File): Promise<HTMLCanvasElement> {
  const pdfjs = await import('pdfjs-dist')
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  }
  const tarefa = pdfjs.getDocument({ data: new Uint8Array(await f.arrayBuffer()) })
  let doc
  try {
    doc = await tarefa.promise
  } catch {
    throw new Aviso(
      ext(f.name) === 'ai'
        ? 'Este .ai foi salvo sem compatibilidade com PDF. No Illustrator, salve de novo marcando "Criar arquivo compatível com PDF", ou exporte como PNG.'
        : 'Não deu para abrir o PDF.',
    )
  }
  try {
    const pag = await doc.getPage(1)
    const v1 = pag.getViewport({ scale: 1 })
    const escala = LADO_VETOR / Math.max(v1.width, v1.height)
    const vp = pag.getViewport({ scale: escala })
    const c = novoCanvas(vp.width, vp.height)
    // com o contexto próprio (com alfa) e canvas null: passando o canvas, o pdf.js cria um contexto opaco
    await pag.render({ canvas: null, canvasContext: c.getContext('2d')!, viewport: vp, background: 'rgba(0,0,0,0)' }).promise
    return c
  } finally {
    void tarefa.destroy()
  }
}

/** TIFF: a maior imagem do arquivo (alguns trazem miniaturas antes da imagem cheia). */
async function deTiff(f: File): Promise<HTMLCanvasElement> {
  const UTIF = (await import('utif2')).default
  const buf = await f.arrayBuffer()
  const ifds = UTIF.decode(buf)
  if (!ifds.length) throw new Error('TIFF sem imagem.')
  let melhor = ifds[0]
  let area = 0
  for (const ifd of ifds) {
    const w = Number((ifd.t256 as number[] | undefined)?.[0] || 0)
    const h = Number((ifd.t257 as number[] | undefined)?.[0] || 0)
    if (w * h > area) {
      area = w * h
      melhor = ifd
    }
  }
  UTIF.decodeImage(buf, melhor)
  const rgba = UTIF.toRGBA8(melhor)
  const c = novoCanvas(melhor.width, melhor.height)
  c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(rgba), melhor.width, melhor.height), 0, 0)
  return c
}

/** HEIC/HEIF (fotos do iPhone): o navegador lê quando sabe (Safari); senão, o decodificador em WebAssembly. */
async function deHeic(f: File): Promise<HTMLCanvasElement> {
  try {
    return await doNavegador(f)
  } catch {
    /* Chrome e Edge não leem HEIC */
  }
  const heic2any = (await import('heic2any')).default
  const r = await heic2any({ blob: f, toType: 'image/png' })
  return doNavegador(Array.isArray(r) ? r[0] : r)
}

/** RAW de câmera: a maior prévia JPEG gravada dentro do arquivo; se não tiver, tenta ler como TIFF (DNG). */
async function deRaw(f: File): Promise<HTMLCanvasElement> {
  const bytes = new Uint8Array(await f.arrayBuffer())
  // início de JPEG: FF D8 FF seguido de um marcador comum (APPn, DQT, DHT, SOF)
  const inicios: number[] = []
  for (let i = 0; i < bytes.length - 4 && inicios.length < 40; i++) {
    if (bytes[i] === 0xff && bytes[i + 1] === 0xd8 && bytes[i + 2] === 0xff) {
      const m = bytes[i + 3]
      if ((m >= 0xe0 && m <= 0xef) || m === 0xdb || m === 0xc4 || m === 0xc0) inicios.push(i)
    }
  }
  let melhor: ImageBitmap | null = null
  for (const ini of inicios) {
    try {
      // o decodificador para no fim do JPEG e ignora o resto do arquivo
      const b = await createImageBitmap(new Blob([bytes.subarray(ini)], { type: 'image/jpeg' }))
      if (!melhor || b.width * b.height > melhor.width * melhor.height) {
        melhor?.close()
        melhor = b
      } else b.close()
    } catch {
      /* não era um JPEG inteiro */
    }
  }
  if (melhor && melhor.width >= 640) {
    const c = canvasDeBitmap(melhor)
    melhor.close()
    return c
  }
  melhor?.close()
  try {
    return await deTiff(f)
  } catch {
    throw new Aviso('Não achei uma imagem legível neste RAW. Exporte como JPEG ou TIFF no programa da câmera.')
  }
}

/** SVG: desenhado num canvas com o maior lado em 3840 px (os editores de vídeo não importam SVG). */
async function deSvg(f: File): Promise<HTMLCanvasElement> {
  const u = URL.createObjectURL(new Blob([await f.arrayBuffer()], { type: 'image/svg+xml' }))
  try {
    const im = await carregarImg(u)
    let w = im.naturalWidth || 1024
    let h = im.naturalHeight || 1024
    const k = LADO_VETOR / Math.max(w, h)
    w *= k
    h *= k
    return canvasDeBitmap(im, w, h)
  } finally {
    URL.revokeObjectURL(u)
  }
}

// ---------- vídeos ----------

/** Toca no navegador? (metadados e um quadro) */
function tocaNoNavegador(f: Blob): Promise<boolean> {
  return new Promise((ok) => {
    const u = URL.createObjectURL(f)
    const v = document.createElement('video')
    v.muted = true
    v.preload = 'metadata'
    let feito = false
    const fim = (r: boolean) => {
      if (feito) return
      feito = true
      URL.revokeObjectURL(u)
      v.removeAttribute('src')
      ok(r)
    }
    v.onloadedmetadata = () => fim(v.videoWidth > 0)
    v.onerror = () => fim(false)
    setTimeout(() => fim(false), 15000)
    v.src = u
  })
}

/** Maior altura do MP4 convertido: os inserts não passam de 1080p no vídeo final. */
const ALTURA_MAX = 1080

async function converterVideo(f: File, e: string, aoProgredir?: (p: number) => void): Promise<Convertido> {
  if (!VID_CONVERTER.includes(e) && (await tocaNoNavegador(f))) return { arquivo: f }
  const de = (e || 'vídeo').toUpperCase()
  const nome = renomear(f.name, 'mp4')
  try {
    const b = await comMediabunny(f, aoProgredir)
    return { arquivo: new File([b], nome, { type: 'video/mp4' }), de }
  } catch {
    /* container ou codec que o WebCodecs não abre (AVI, WMV, FLV, ProRes...): vai pelo ffmpeg */
  }
  aoProgredir?.(0)
  let b: Uint8Array<ArrayBuffer>
  try {
    b = await comFfmpeg(f, e, aoProgredir)
  } catch {
    throw new Aviso('Não deu para converter este ' + de + ': o arquivo pode estar corrompido ou usar um codec que o conversor não conhece.')
  }
  return { arquivo: new File([b], nome, { type: 'video/mp4' }), de }
}

/** Rápido: decodifica e codifica pelo WebCodecs (placa de vídeo). */
async function comMediabunny(f: File, aoProgredir?: (p: number) => void): Promise<ArrayBuffer> {
  const M = await import('mediabunny')
  if (!(await M.canEncodeVideo('avc', { width: 1920, height: 1080 }))) throw new Error('sem H.264')
  const input = new M.Input({ formats: M.ALL_FORMATS, source: new M.BlobSource(f) })
  const vt = await input.getPrimaryVideoTrack()
  if (!vt || !(await vt.canDecode())) throw new Error('sem decodificador')
  const altura = Math.min(ALTURA_MAX, vt.displayHeight)
  const output = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new M.BufferTarget() })
  const conv = await M.Conversion.init({
    input,
    output,
    video: { height: altura - (altura % 2), codec: 'avc', bitrate: M.QUALITY_HIGH, forceTranscode: true },
    audio: { codec: 'aac', numberOfChannels: 2, sampleRate: 48000, bitrate: 192e3 },
  })
  if (!conv.isValid) throw new Error('conversão inválida')
  if (aoProgredir) conv.onProgress = aoProgredir
  await conv.execute()
  if (!output.target.buffer) throw new Error('sem saída')
  return output.target.buffer
}

/** Universal e mais lento: ffmpeg em WebAssembly (o mesmo da exportação dos motions). */
async function comFfmpeg(f: File, e: string, aoProgredir?: (p: number) => void): Promise<Uint8Array<ArrayBuffer>> {
  const { carregarFfmpeg } = await import('../exportar/ffmpeg')
  const ff = await carregarFfmpeg()
  const ent = 'conv_in.' + (e || 'bin')
  const sai = 'conv_out.mp4'
  const prog = ({ progress }: { progress: number }) => aoProgredir?.(Math.max(0, Math.min(1, progress)))
  ff.on('progress', prog)
  try {
    await ff.writeFile(ent, new Uint8Array(await f.arrayBuffer()))
    const r = await ff.exec([
      '-i', ent,
      '-map', '0:v:0', '-map', '0:a:0?',
      '-vf', `scale=-2:'min(${ALTURA_MAX},ih)'`,
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '192k', '-ac', '2', '-ar', '48000',
      '-movflags', '+faststart',
      sai,
    ])
    if (r !== 0) throw new Error('O ffmpeg não conseguiu converter este vídeo.')
    const dados = await ff.readFile(sai)
    if (typeof dados === 'string') throw new Error('Saída inesperada do ffmpeg.')
    return new Uint8Array(dados)
  } finally {
    ff.off('progress', prog)
    await ff.deleteFile(ent).catch(() => {})
    await ff.deleteFile(sai).catch(() => {})
  }
}
