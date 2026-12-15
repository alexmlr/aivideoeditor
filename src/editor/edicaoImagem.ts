// Editar mídia (imagem de um insert): ajustes, filtros prontos, corte com proporção, giro/espelho e bordas.
// A edição é "assada" num arquivo novo (PNG ou JPEG) que substitui o do insert: a prévia, o MP4 e o XML usam esse arquivo
// sem saber da edição. O original e os ajustes ficam guardados no insert para reabrir e continuar de onde parou.
// As contas (filtros, proporção, giro do corte, tamanho de saída, nome) são puras e testadas; o desenho usa o canvas 2D.

export type Proporcao = 'livre' | 'original' | '1:1' | '4:3' | '3:4' | '16:9' | '9:16'
/** Retângulo normalizado (0–1) na imagem já girada e espelhada: x, y, largura, altura. */
export type Corte = [number, number, number, number]

export interface EdicaoImagem {
  /** Ajustes, de -100 a 100 (0 = sem mudança). */
  brilho: number
  contraste: number
  saturacao: number
  temperatura: number
  matiz: number
  /** De 0 a 100. */
  nitidez: number
  desfoque: number
  vinheta: number
  /** Filtro pronto (id de FILTROS) e a força dele (0–100). */
  filtro: string
  intensidade: number
  /** Giro em quartos de volta e espelhos (no que se vê). */
  giro: 0 | 90 | 180 | 270
  espH: boolean
  espV: boolean
  corte: Corte
  proporcao: Proporcao
  /** Cantos arredondados e contorno, em % do lado menor da imagem final (0–50 e 0–10). */
  cantos: number
  borda: number
  corBorda: string
}

export const edicaoPadrao = (): EdicaoImagem => ({
  brilho: 0,
  contraste: 0,
  saturacao: 0,
  temperatura: 0,
  matiz: 0,
  nitidez: 0,
  desfoque: 0,
  vinheta: 0,
  filtro: 'nenhum',
  intensidade: 100,
  giro: 0,
  espH: false,
  espV: false,
  corte: [0, 0, 1, 1],
  proporcao: 'livre',
  cantos: 0,
  borda: 0,
  corBorda: '#ffffff',
})

/** Sem nenhuma edição que mude a imagem (a proporção escolhida, sozinha, não conta). */
export function ehPadrao(e: EdicaoImagem): boolean {
  const p = edicaoPadrao()
  const semFiltro = e.filtro === 'nenhum' || e.intensidade === 0
  return (
    e.brilho === p.brilho &&
    e.contraste === p.contraste &&
    e.saturacao === p.saturacao &&
    e.temperatura === p.temperatura &&
    e.matiz === p.matiz &&
    e.nitidez === p.nitidez &&
    e.desfoque === p.desfoque &&
    e.vinheta === p.vinheta &&
    semFiltro &&
    e.giro === 0 &&
    !e.espH &&
    !e.espV &&
    e.corte.every((v, i) => Math.abs(v - p.corte[i]) < 1e-4) &&
    e.cantos === 0 &&
    e.borda === 0
  )
}

export interface FiltroPronto {
  id: string
  nome: string
  /** Partes do filtro CSS: grayscale, sepia (0–1), saturate, contrast, brightness (1 = igual) e hue-rotate (graus). */
  cinza?: number
  sepia?: number
  sat?: number
  con?: number
  bri?: number
  matiz?: number
}

export const FILTROS: FiltroPronto[] = [
  { id: 'nenhum', nome: 'Original' },
  { id: 'vivido', nome: 'Vívido', sat: 1.45, con: 1.1 },
  { id: 'quente', nome: 'Quente', sepia: 0.25, sat: 1.2, matiz: -8 },
  { id: 'frio', nome: 'Frio', sat: 0.92, matiz: 14, bri: 1.03 },
  { id: 'dramatico', nome: 'Dramático', con: 1.35, sat: 0.85, bri: 0.95 },
  { id: 'desbotado', nome: 'Desbotado', con: 0.8, bri: 1.1, sat: 0.7 },
  { id: 'vintage', nome: 'Vintage', sepia: 0.4, con: 0.9, bri: 1.05, sat: 0.8 },
  { id: 'sepia', nome: 'Sépia', sepia: 0.85 },
  { id: 'pb', nome: 'P&B', cinza: 1, con: 1.1 },
  { id: 'noir', nome: 'Noir', cinza: 1, con: 1.5, bri: 0.9 },
]

const r3 = (n: number) => Math.round(n * 1000) / 1000

/**
 * O filtro CSS do canvas (ctx.filter) para o filtro pronto (na intensidade escolhida) e os ajustes de cor, matiz e
 * desfoque. O desfoque é proporcional ao lado menor da imagem desenhada, para a prévia (menor) e o arquivo final baterem.
 */
export function filtroCss(e: EdicaoImagem, ladoMenor: number): string {
  const f: string[] = []
  const p = FILTROS.find((x) => x.id === e.filtro)
  const k = Math.max(0, Math.min(100, e.intensidade)) / 100
  if (p && p.id !== 'nenhum' && k > 0) {
    if (p.cinza) f.push(`grayscale(${r3(p.cinza * k)})`)
    if (p.sepia) f.push(`sepia(${r3(p.sepia * k)})`)
    if (p.sat != null) f.push(`saturate(${r3(1 + (p.sat - 1) * k)})`)
    if (p.con != null) f.push(`contrast(${r3(1 + (p.con - 1) * k)})`)
    if (p.bri != null) f.push(`brightness(${r3(1 + (p.bri - 1) * k)})`)
    if (p.matiz) f.push(`hue-rotate(${r3(p.matiz * k)}deg)`)
  }
  if (e.brilho) f.push(`brightness(${r3(1 + (e.brilho / 100) * 0.5)})`)
  if (e.contraste) f.push(`contrast(${r3(1 + (e.contraste / 100) * 0.6)})`)
  if (e.saturacao) f.push(`saturate(${r3(1 + e.saturacao / 100)})`)
  if (e.matiz) f.push(`hue-rotate(${r3(e.matiz * 1.8)}deg)`)
  if (e.desfoque > 0) f.push(`blur(${r3((e.desfoque / 100) * 0.015 * ladoMenor)}px)`)
  return f.length ? f.join(' ') : 'none'
}

/** Largura e altura depois do giro. */
export const dimsGiradas = (w: number, h: number, giro: number): [number, number] => (giro % 180 ? [h, w] : [w, h])

/** Largura/altura de cada proporção (null = livre; "original" usa a da imagem girada). */
export function razaoDe(p: Proporcao, W: number, H: number): number | null {
  if (p === 'livre') return null
  if (p === 'original') return W / H
  const [a, b] = p.split(':').map(Number)
  return a / b
}

/** O maior corte com a proporção (largura/altura em pixels), centralizado na imagem W×H. */
export function corteNaProporcao(razao: number, W: number, H: number): Corte {
  let w = 1
  let h = (W / razao) / H
  if (h > 1) {
    h = 1
    w = (H * razao) / W
  }
  return [r6((1 - w) / 2), r6((1 - h) / 2), r6(w), r6(h)]
}
const r6 = (n: number) => Math.round(n * 1e6) / 1e6

/** O corte acompanha o giro de 90° (no que se vê): sentido 1 = horário, -1 = anti-horário. */
export function girarCorte(c: Corte, sentido: 1 | -1): Corte {
  const [x, y, w, h] = c
  return sentido === 1 ? [r6(1 - (y + h)), x, h, w] : [y, r6(1 - (x + w)), h, w]
}

/** O corte acompanha o espelho (no que se vê). */
export function espelharCorte(c: Corte, eixo: 'h' | 'v'): Corte {
  const [x, y, w, h] = c
  return eixo === 'h' ? [r6(1 - x - w), y, w, h] : [x, r6(1 - y - h), w, h]
}

/**
 * Girar 90° no que se vê. Como os espelhos são aplicados depois do giro, girar com um espelho ligado troca o espelho de
 * eixo (girar depois de espelhar na horizontal = espelhar na vertical depois de girar).
 */
export function girar90(e: EdicaoImagem, sentido: 1 | -1): EdicaoImagem {
  const giro = (((e.giro + sentido * 90) % 360) + 360) % 360
  return {
    ...e,
    giro: giro as EdicaoImagem['giro'],
    espH: e.espV,
    espV: e.espH,
    corte: girarCorte(e.corte, sentido),
    proporcao: PROPORCAO_GIRADA[e.proporcao] ?? e.proporcao,
  }
}

/** Com o giro de 90°, o corte deitado vira em pé: a proporção troca junto. */
const PROPORCAO_GIRADA: Partial<Record<Proporcao, Proporcao>> = { '4:3': '3:4', '3:4': '4:3', '16:9': '9:16', '9:16': '16:9' }

export function espelhar(e: EdicaoImagem, eixo: 'h' | 'v'): EdicaoImagem {
  return { ...e, ...(eixo === 'h' ? { espH: !e.espH } : { espV: !e.espV }), corte: espelharCorte(e.corte, eixo) }
}

/** Tamanho final (em pixels) da imagem de w×h com a edição; maxLado limita o maior lado (prévia). */
export function tamanhoSaida(w: number, h: number, e: EdicaoImagem, maxLado?: number, semCorte = false) {
  const [W, H] = dimsGiradas(w, h, e.giro)
  const c = semCorte ? [0, 0, 1, 1] : e.corte
  const cw = c[2] * W
  const ch = c[3] * H
  const k = maxLado ? Math.min(1, maxLado / Math.max(cw, ch)) : 1
  return { w: Math.max(1, Math.round(cw * k)), h: Math.max(1, Math.round(ch * k)), W, H, escala: k }
}

/** Nome do arquivo editado: "foto.jpg" → "foto_edXXXX.png" (sem acumular sufixos ao editar de novo). */
export function nomeEditado(nome: string, png: boolean, sufixo = Date.now().toString(36).slice(-4)): string {
  return nomeEditadoExt(nome, png ? 'png' : 'jpg', sufixo)
}
export function nomeEditadoExt(nome: string, ext: string, sufixo = Date.now().toString(36).slice(-4)): string {
  const base = nome.replace(/\.[^.]+$/, '').replace(/_ed[0-9a-z]{4}$/, '') || 'midia'
  return base + '_ed' + sufixo + '.' + ext
}

/** Vídeo (H.264) só aceita largura e altura pares: arredonda para baixo (mínimo 2). */
export const dimsPares = (w: number, h: number): [number, number] => [Math.max(2, Math.floor(w / 2) * 2), Math.max(2, Math.floor(h / 2) * 2)]

/** O arquivo final precisa de transparência? (cantos arredondados ou original que pode ter alfa) */
export const precisaPng = (e: EdicaoImagem, tipoOriginal: string) => e.cantos > 0 || /png|webp|gif|svg/i.test(tipoOriginal)

// ---------------------------------------------------------------------------------------------------------------------
// Desenho (canvas 2D)

function caminhoArredondado(ctx: CanvasRenderingContext2D, w: number, h: number, r: number) {
  ctx.beginPath()
  if (r > 0) ctx.roundRect(0, 0, w, h, Math.min(r, w / 2, h / 2))
  else ctx.rect(0, 0, w, h)
}

/**
 * Desenha a imagem com a edição num canvas novo. semCorte: a imagem girada inteira (para a tela de corte, sem cantos
 * nem contorno); semEfeitos: só a geometria (para comparar com o original).
 */
export function renderizarEdicao(
  src: CanvasImageSource,
  sw: number,
  sh: number,
  e: EdicaoImagem,
  o: { maxLado?: number; semCorte?: boolean; semEfeitos?: boolean } = {},
): HTMLCanvasElement {
  const t = tamanhoSaida(sw, sh, e, o.maxLado, o.semCorte)
  const { W, H } = t
  const c = o.semCorte ? [0, 0, 1, 1] : e.corte
  const cv = document.createElement('canvas')
  cv.width = t.w
  cv.height = t.h
  const ctx = cv.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  const efeitos = !o.semEfeitos
  const molde = efeitos && !o.semCorte
  const menor = Math.min(t.w, t.h)
  const raio = molde ? (e.cantos / 100) * menor : 0

  ctx.save()
  if (raio > 0) {
    caminhoArredondado(ctx, t.w, t.h, raio)
    ctx.clip()
  }
  ctx.filter = efeitos ? filtroCss(e, menor) : 'none'
  ctx.scale(t.w / (c[2] * W), t.h / (c[3] * H))
  ctx.translate(-c[0] * W, -c[1] * H)
  // espelhos no que se vê (depois do giro)
  if (e.espH) {
    ctx.translate(W, 0)
    ctx.scale(-1, 1)
  }
  if (e.espV) {
    ctx.translate(0, H)
    ctx.scale(1, -1)
  }
  if (e.giro === 90) {
    ctx.translate(sh, 0)
    ctx.rotate(Math.PI / 2)
  } else if (e.giro === 180) {
    ctx.translate(sw, sh)
    ctx.rotate(Math.PI)
  } else if (e.giro === 270) {
    ctx.translate(0, sw)
    ctx.rotate(-Math.PI / 2)
  }
  ctx.drawImage(src, 0, 0, sw, sh)
  ctx.restore()
  if (!efeitos) return cv

  // temperatura: tom quente/frio por cima (luz suave), mantendo a transparência da imagem
  if (e.temperatura) {
    const copia = copiar(cv)
    const a = (Math.abs(e.temperatura) / 100) * 0.6
    ctx.save()
    ctx.globalCompositeOperation = 'soft-light'
    ctx.fillStyle = e.temperatura > 0 ? `rgba(255,138,30,${a})` : `rgba(30,130,255,${a})`
    ctx.fillRect(0, 0, t.w, t.h)
    ctx.globalCompositeOperation = 'destination-in'
    ctx.drawImage(copia, 0, 0)
    ctx.restore()
  }
  if (e.nitidez > 0) nitidez(cv, e.nitidez / 100)
  // vinheta: escurece as bordas só onde há imagem
  if (e.vinheta > 0) {
    const g = ctx.createRadialGradient(t.w / 2, t.h / 2, Math.hypot(t.w, t.h) * 0.18, t.w / 2, t.h / 2, Math.hypot(t.w, t.h) / 2)
    g.addColorStop(0, 'rgba(0,0,0,0)')
    g.addColorStop(1, `rgba(0,0,0,${(e.vinheta / 100) * 0.8})`)
    ctx.save()
    ctx.globalCompositeOperation = 'source-atop'
    ctx.fillStyle = g
    ctx.fillRect(0, 0, t.w, t.h)
    ctx.restore()
  }
  // contorno por dentro da borda (acompanha os cantos)
  if (molde && e.borda > 0) {
    const b = (e.borda / 100) * menor
    ctx.save()
    caminhoArredondado(ctx, t.w, t.h, raio)
    ctx.clip()
    ctx.lineWidth = b * 2
    ctx.strokeStyle = e.corBorda
    caminhoArredondado(ctx, t.w, t.h, raio)
    ctx.stroke()
    ctx.restore()
  }
  return cv
}

function copiar(cv: HTMLCanvasElement) {
  const c = document.createElement('canvas')
  c.width = cv.width
  c.height = cv.height
  c.getContext('2d')!.drawImage(cv, 0, 0)
  return c
}

/** Máscara de nitidez: realça a diferença entre a imagem e uma versão desfocada dela. */
function nitidez(cv: HTMLCanvasElement, forca: number) {
  const w = cv.width
  const h = cv.height
  const ctx = cv.getContext('2d')!
  const desf = document.createElement('canvas')
  desf.width = w
  desf.height = h
  const dctx = desf.getContext('2d')!
  dctx.filter = `blur(${Math.max(0.6, Math.min(w, h) / 900)}px)`
  dctx.drawImage(cv, 0, 0)
  const a = ctx.getImageData(0, 0, w, h)
  const b = dctx.getImageData(0, 0, w, h).data
  const d = a.data
  const k = forca * 1.6
  for (let i = 0; i < d.length; i += 4) {
    d[i] = d[i] + (d[i] - b[i]) * k
    d[i + 1] = d[i + 1] + (d[i + 1] - b[i + 1]) * k
    d[i + 2] = d[i + 2] + (d[i + 2] - b[i + 2]) * k
  }
  ctx.putImageData(a, 0, 0)
}

/** A imagem final como arquivo (PNG com transparência ou JPEG). */
export function canvasParaArquivo(cv: HTMLCanvasElement, nome: string, png: boolean): Promise<File> {
  return new Promise((ok, falhou) =>
    cv.toBlob(
      (b) => (b ? ok(new File([b], nome, { type: png ? 'image/png' : 'image/jpeg', lastModified: Date.now() })) : falhou(new Error('Não deu para gerar a imagem editada.'))),
      png ? 'image/png' : 'image/jpeg',
      0.92,
    ),
  )
}

/** "#7c5cff", "7C5CFF" ou "#abc" → "#7c5cff"; null se não for uma cor hexadecimal válida. */
export function normalizarHex(t: string): string | null {
  const h = t.trim().replace(/^#/, '').toLowerCase()
  if (/^[0-9a-f]{6}$/.test(h)) return '#' + h
  if (/^[0-9a-f]{3}$/.test(h)) return '#' + h.split('').map((c) => c + c).join('')
  return null
}
