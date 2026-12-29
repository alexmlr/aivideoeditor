// (Desligada de propósito: o resultado era fraco perto do da IA. Nada chama este arquivo; para religar, é usar montarMiniatura na aba Miniatura.)
// Miniatura montada no navegador (grátis, sem API): o quadro do vídeo vira fundo (desfocado, escurecido ou trocado por
// cor), a pessoa é recortada (MediaPipe, segmentação de selfie, roda aqui) e vai por cima com contorno ou brilho, e o
// texto entra com as fontes do app. Nada sai do computador; só o modelo de recorte (~250 KB) é baixado do Google na
// primeira vez, e os arquivos do MediaPipe vêm do próprio app.
import type { ImageSegmenter } from '@mediapipe/tasks-vision'
import wasmLoaderPath from '@mediapipe/tasks-vision/vision_wasm_internal.js?url'
import wasmBinaryPath from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url'
import { fonteMo, ligarFonte, pesoPerto } from './fontesMo'
import type { EstiloMini, FormatoMini } from './miniatura'

const MODELO = 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite'

export interface CfgMontagem {
  formato: FormatoMini
  estilo: EstiloMini
  titulo: string
  /** Fonte escolhida (null = a do estilo) e o peso (null = o do estilo). */
  fonte: string | null
  peso: number | null
  /** Cor das palavras em destaque (entre *asteriscos*) e dos detalhes do estilo. */
  ac: string
  /** No 16:9, de que lado fica o texto (a pessoa vai para o outro). */
  lado: 'esq' | 'dir'
}

/** O jeito de cada estilo na montagem. */
export const JEITO_MONTAGEM: Record<EstiloMini, { fonte: string; peso: number; caixaAlta: boolean; inclina: number }> = {
  impacto: { fonte: 'anton', peso: 400, caixaAlta: true, inclina: -3 },
  limpo: { fonte: 'jakarta', peso: 800, caixaAlta: false, inclina: 0 },
  dramatico: { fonte: 'bebas', peso: 400, caixaAlta: true, inclina: 0 },
  vibrante: { fonte: 'luckiest', peso: 400, caixaAlta: true, inclina: -4 },
  minimal: { fonte: 'inter', peso: 600, caixaAlta: false, inclina: 0 },
}

// ---------- o recorte da pessoa ----------

let segmentador: Promise<ImageSegmenter> | null = null
function carregarSegmentador(): Promise<ImageSegmenter> {
  if (!segmentador) {
    segmentador = import('@mediapipe/tasks-vision')
      .then(({ ImageSegmenter }) =>
        ImageSegmenter.createFromOptions(
          { wasmLoaderPath, wasmBinaryPath },
          { baseOptions: { modelAssetPath: MODELO }, runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false },
        ),
      )
      .catch((e) => {
        segmentador = null
        throw e
      })
  }
  return segmentador
}

/** A pessoa recortada (o quadro com o fundo transparente) e onde ela está; null se não achou ninguém. */
/**
 * Marca as manchas de pessoa que valem (a maior e as que têm ao menos 15% dela), para tirar os pedacinhos
 * soltos do fundo. Devolve null se a pessoa ocupa menos de 2% do quadro.
 */
function maioresManchas(conf: Float32Array, w: number, h: number): Uint8Array | null {
  const rot = new Int32Array(w * h)
  const tam: number[] = [0]
  const fila = new Int32Array(w * h)
  for (let i = 0; i < conf.length; i++) {
    if (rot[i] || conf[i] < 0.5) continue
    const r = tam.length
    let n = 0
    let ini = 0
    let fim = 0
    fila[fim++] = i
    rot[i] = r
    while (ini < fim) {
      const p = fila[ini++]
      n++
      const x = p % w
      const viz = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]
      for (const q of viz) {
        if (q < 0 || q >= conf.length || rot[q] || conf[q] < 0.5) continue
        rot[q] = r
        fila[fim++] = q
      }
    }
    tam.push(n)
  }
  const maior = Math.max(0, ...tam)
  if (maior < conf.length * 0.02) return null
  const vale = tam.map((n) => n >= maior * 0.15)
  // a borda suave (confiança abaixo de 0,5) fica com a mancha vizinha que vale
  const manter = new Uint8Array(w * h)
  for (let i = 0; i < rot.length; i++) if (rot[i] && vale[rot[i]]) manter[i] = 1
  const borda = new Uint8Array(manter)
  for (let k = 0; k < 3; k++) {
    const antes = new Uint8Array(borda)
    for (let i = 0; i < borda.length; i++) {
      if (antes[i] || rot[i]) continue
      const x = i % w
      if ((x > 0 && antes[i - 1]) || (x < w - 1 && antes[i + 1]) || (i >= w && antes[i - w]) || (i + w < borda.length && antes[i + w])) borda[i] = 1
    }
  }
  return borda
}

async function recortar(img: HTMLCanvasElement): Promise<{ corte: HTMLCanvasElement; caixa: { x: number; y: number; w: number; h: number } } | null> {
  let seg: ImageSegmenter
  try {
    seg = await carregarSegmentador()
  } catch {
    return null
  }
  const res = seg.segment(img)
  const m = res.confidenceMasks?.[0]
  if (!m) {
    res.close()
    return null
  }
  const conf = m.getAsFloat32Array()
  const mw = m.width
  const mh = m.height
  res.close()
  const manter = maioresManchas(conf, mw, mh)
  if (!manter) return null
  // a confiança na máscara pequena (só as manchas grandes)
  const mc = document.createElement('canvas')
  mc.width = mw
  mc.height = mh
  const id = mc.getContext('2d')!.createImageData(mw, mh)
  for (let i = 0; i < conf.length; i++) id.data[i * 4 + 3] = manter[i] ? Math.round(conf[i] * 255) : 0
  mc.getContext('2d')!.putImageData(id, 0, 0)
  // ampliada com suavização, e o limiar aplicado já no tamanho final: a borda sai lisa, sem degraus
  const W = img.width
  const H = img.height
  const grande = document.createElement('canvas')
  grande.width = W
  grande.height = H
  const g = grande.getContext('2d', { willReadFrequently: true })!
  g.imageSmoothingQuality = 'high'
  g.filter = `blur(${Math.max(1, (W / mw) * 0.7).toFixed(1)}px)`
  g.drawImage(mc, 0, 0, W, H)
  g.filter = 'none'
  const px = g.getImageData(0, 0, W, H)
  const d = px.data
  let x0 = W
  let y0 = H
  let x1 = -1
  let y1 = -1
  for (let y = 0, i = 3; y < H; y++) {
    for (let x = 0; x < W; x++, i += 4) {
      const a = Math.min(1, Math.max(0, (d[i] / 255 - 0.45) / 0.14))
      d[i] = Math.round(a * 255)
      if (a > 0.5) {
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
      }
    }
  }
  if (x1 < 0) return null
  g.putImageData(px, 0, 0)
  const corte = document.createElement('canvas')
  corte.width = W
  corte.height = H
  const c = corte.getContext('2d')!
  c.drawImage(img, 0, 0)
  c.globalCompositeOperation = 'destination-in'
  c.drawImage(grande, 0, 0)
  return { corte, caixa: { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 } }
}

// ---------- desenho ----------

type C = CanvasRenderingContext2D

/** Desenha a imagem cobrindo o retângulo (como object-fit: cover). */
function cobrir(c: C, img: CanvasImageSource & { width: number; height: number }, w: number, h: number) {
  const e = Math.max(w / img.width, h / img.height)
  c.drawImage(img, (w - img.width * e) / 2, (h - img.height * e) / 2, img.width * e, img.height * e)
}

/** O contorno da silhueta (cópias deslocadas em volta, da cor dada). */
function silhueta(corte: HTMLCanvasElement, cor: string): HTMLCanvasElement {
  const s = document.createElement('canvas')
  s.width = corte.width
  s.height = corte.height
  const c = s.getContext('2d')!
  c.drawImage(corte, 0, 0)
  c.globalCompositeOperation = 'source-in'
  c.fillStyle = cor
  c.fillRect(0, 0, s.width, s.height)
  return s
}

/** Quebra o texto em até 3 linhas que caibam na largura, com o maior tamanho possível. */
function arrumarTexto(c: C, palavras: string[], fam: string, peso: number, larg: number, alt: number, maxPx: number) {
  for (let px = maxPx; px >= 18; px -= 2) {
    c.font = `${peso} ${px}px ${fam}`
    const linhas: string[][] = [[]]
    for (const p of palavras) {
      const l = linhas[linhas.length - 1]
      const tenta = [...l, p].join(' ').replace(/\*/g, '')
      if (l.length && c.measureText(tenta).width > larg) linhas.push([p])
      else l.push(p)
    }
    const caberam = linhas.every((l) => c.measureText(l.join(' ').replace(/\*/g, '')).width <= larg)
    if (linhas.length <= 3 && caberam && linhas.length * px * 1.05 <= alt) return { linhas, px }
  }
  c.font = `${peso} 18px ${fam}`
  return { linhas: [palavras], px: 18 }
}

/**
 * Desenha uma linha palavra a palavra: as que estão entre *asteriscos* na cor de destaque. Com `marca`
 * (o tamanho da letra), o destaque vira um marca-texto atrás das palavras, e elas ficam na cor normal.
 */
function linhaComDestaque(c: C, l: string[], x: number, y: number, alinha: 'left' | 'center', cor: string, ac: string, contorno: number, corContorno: string, marca = 0) {
  const sp = c.measureText(' ').width
  const larg = c.measureText(l.join(' ').replace(/\*/g, '')).width
  let cx = alinha === 'center' ? x - larg / 2 : x
  let dentro = false
  const pal: { t: string; x: number; w: number; d: boolean }[] = []
  for (const p of l) {
    const inicio = p.startsWith('*')
    const limpo = p.replace(/\*/g, '')
    if (inicio) dentro = true
    const w = c.measureText(limpo).width
    pal.push({ t: limpo, x: cx, w, d: dentro })
    if (p.endsWith('*') && (p.length > 1 || !inicio)) dentro = false
    cx += w + sp
  }
  if (marca) {
    // um bloco só para as palavras destacadas seguidas
    c.save()
    c.fillStyle = ac
    for (let i = 0; i < pal.length; i++) {
      if (!pal[i].d) continue
      let j = i
      while (j + 1 < pal.length && pal[j + 1].d) j++
      const folga = marca * 0.14
      c.beginPath()
      c.roundRect(pal[i].x - folga, y - marca * 0.86, pal[j].x + pal[j].w - pal[i].x + folga * 2, marca * 1.1, marca * 0.12)
      c.fill()
      i = j
    }
    c.restore()
  }
  for (const p of pal) {
    if (contorno > 0) {
      c.lineWidth = contorno
      c.strokeStyle = corContorno
      c.strokeText(p.t, p.x, y)
    }
    c.fillStyle = p.d && !marca ? ac : cor
    c.fillText(p.t, p.x, y)
  }
}

/** Monta a miniatura a partir do quadro (JPEG/PNG do vídeo). Devolve a imagem em JPEG. */
export async function montarMiniatura(quadro: Blob, cfg: CfgMontagem): Promise<Blob> {
  const bmp = await createImageBitmap(quadro)
  const fonteImg = document.createElement('canvas')
  fonteImg.width = bmp.width
  fonteImg.height = bmp.height
  fonteImg.getContext('2d')!.drawImage(bmp, 0, 0)
  bmp.close()

  const jeito = JEITO_MONTAGEM[cfg.estilo]
  const f = fonteMo(cfg.fonte || jeito.fonte)
  const peso = pesoPerto(f, cfg.peso ?? jeito.peso)
  await ligarFonte(f)
  const fam = '"' + f.fam + '",Impact,"Arial Black",sans-serif'
  await document.fonts.load(`${peso} 80px "${f.fam}"`).catch(() => undefined)

  const pessoa = await recortar(fonteImg)

  const W = cfg.formato === '9:16' ? 1080 : 1920
  const H = cfg.formato === '9:16' ? 1920 : 1080
  const tela = document.createElement('canvas')
  tela.width = W
  tela.height = H
  const c = tela.getContext('2d')!
  const est = cfg.estilo
  const ac = cfg.ac

  // 1. fundo
  if (est === 'vibrante') {
    const g = c.createLinearGradient(0, 0, W, H)
    g.addColorStop(0, ac)
    g.addColorStop(1, '#ff3d7f')
    c.fillStyle = g
    c.fillRect(0, 0, W, H)
    c.globalAlpha = 0.18
    c.fillStyle = '#fff'
    for (let i = 0; i < 6; i++) {
      c.beginPath()
      c.arc(W * (0.1 + 0.17 * i), H * (i % 2 ? 0.2 : 0.85), H * (0.12 + 0.05 * (i % 3)), 0, Math.PI * 2)
      c.fill()
    }
    c.globalAlpha = 1
  } else if (est === 'minimal') {
    c.fillStyle = '#121216'
    c.fillRect(0, 0, W, H)
    const g = c.createRadialGradient(W * 0.7, H * 0.5, 0, W * 0.7, H * 0.5, Math.max(W, H) * 0.6)
    g.addColorStop(0, ac + '33')
    g.addColorStop(1, 'transparent')
    c.fillStyle = g
    c.fillRect(0, 0, W, H)
  } else {
    c.filter = est === 'limpo' ? 'blur(18px) brightness(1.05) saturate(.9)' : est === 'dramatico' ? 'blur(14px) brightness(.32) saturate(1.1)' : 'blur(10px) brightness(.55) saturate(1.4)'
    cobrir(c, fonteImg, W, H)
    c.filter = 'none'
    if (est === 'limpo') {
      c.fillStyle = 'rgba(255,255,255,.72)'
      c.fillRect(0, 0, W, H)
    }
    if (est === 'impacto' || est === 'dramatico') {
      // a luz da cor de destaque atrás da pessoa, e a vinheta
      const g = c.createRadialGradient(W * 0.68, H * 0.45, 0, W * 0.68, H * 0.45, Math.max(W, H) * 0.55)
      g.addColorStop(0, ac + (est === 'impacto' ? '66' : '40'))
      g.addColorStop(1, 'transparent')
      c.fillStyle = g
      c.fillRect(0, 0, W, H)
      const v = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75)
      v.addColorStop(0, 'transparent')
      v.addColorStop(1, 'rgba(0,0,0,.65)')
      c.fillStyle = v
      c.fillRect(0, 0, W, H)
    }
  }

  // 2. a pessoa (ou o quadro inteiro, se não achou ninguém)
  const vertical = cfg.formato === '9:16'
  const ladoTexto = vertical ? 'cima' : cfg.lado
  if (pessoa) {
    const { corte, caixa } = pessoa
    // ocupa ~92% da altura (no 9:16, ~62% da altura, embaixo); a cabeça não passa do topo
    const alvoH = vertical ? H * 0.62 : H * 0.92
    const e = Math.min(alvoH / caixa.h, (vertical ? W * 1.05 : W * 0.6) / caixa.w)
    const cx = vertical ? W / 2 : ladoTexto === 'esq' ? W * 0.7 : W * 0.3
    const x = cx - (caixa.x + caixa.w / 2) * e
    // o corte de baixo (a mesa, a borda do quadro) fica para fora da miniatura, sem contorno aparecendo
    const y = H - (caixa.y + caixa.h) * e + H * 0.03
    const desenha = (img: HTMLCanvasElement) => c.drawImage(img, x, y, fonteImg.width * e, fonteImg.height * e)
    if (est === 'impacto' || est === 'vibrante') {
      // contorno branco grosso
      const s = silhueta(corte, '#fff')
      const r = Math.round(H * 0.008)
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2
        c.drawImage(s, x + Math.cos(a) * r, y + Math.sin(a) * r, fonteImg.width * e, fonteImg.height * e)
      }
    }
    c.save()
    if (est === 'dramatico') {
      c.shadowColor = ac
      c.shadowBlur = H * 0.05
    } else if (est === 'limpo' || est === 'minimal') {
      c.shadowColor = 'rgba(0,0,0,.35)'
      c.shadowBlur = H * 0.03
      c.shadowOffsetY = H * 0.01
    }
    desenha(corte)
    c.restore()
  } else if (est === 'vibrante' || est === 'minimal') {
    // sem pessoa: o quadro inteiro num cartão
    const cw = vertical ? W * 0.84 : W * 0.5
    const ch = (cw * fonteImg.height) / fonteImg.width
    const x = vertical ? (W - cw) / 2 : ladoTexto === 'esq' ? W * 0.46 : W * 0.04
    const y = vertical ? H * 0.5 : (H - ch) / 2
    c.save()
    c.shadowColor = 'rgba(0,0,0,.4)'
    c.shadowBlur = 40
    c.drawImage(fonteImg, x, y, cw, ch)
    c.restore()
  }

  // 3. o texto
  const texto = jeito.caixaAlta ? cfg.titulo.toLocaleUpperCase('pt-BR') : cfg.titulo
  const palavras = texto.split(/\s+/).filter(Boolean)
  if (palavras.length) {
    const area = vertical
      ? { x: W * 0.07, y: H * 0.06, w: W * 0.86, h: H * 0.3 }
      : ladoTexto === 'esq'
        ? { x: W * 0.05, y: H * 0.1, w: W * 0.5, h: H * 0.8 }
        : { x: W * 0.47, y: H * 0.1, w: W * 0.48, h: H * 0.8 }
    const maxPx = (est === 'minimal' ? 0.13 : 0.2) * (vertical ? W : H)
    const { linhas, px } = arrumarTexto(c, palavras, fam, peso, area.w, area.h, maxPx)
    const alinha = vertical ? 'center' : 'left'
    const lh = px * (jeito.caixaAlta ? 1.0 : 1.12)
    const totalH = linhas.length * lh
    const y0 = area.y + (area.h - totalH) / 2 + px * 0.85
    const x = vertical ? W / 2 : area.x
    c.save()
    c.textBaseline = 'alphabetic'
    c.textAlign = 'left'
    c.lineJoin = 'round'
    c.translate(x, y0)
    c.rotate((jeito.inclina * Math.PI) / 180)
    const cor = est === 'limpo' ? '#14141a' : '#fff'
    linhas.forEach((l, i) => {
      const y = i * lh
      if (est === 'vibrante') {
        // sombra "3D" deslocada
        c.save()
        c.translate(px * 0.06, px * 0.07)
        linhaComDestaque(c, l, 0, y, alinha, '#1a1033', '#1a1033', px * 0.16, '#1a1033')
        c.restore()
      }
      c.save()
      if (est === 'impacto' || est === 'dramatico') {
        c.shadowColor = 'rgba(0,0,0,.6)'
        c.shadowBlur = px * 0.25
        c.shadowOffsetY = px * 0.06
      }
      const contorno = est === 'impacto' ? px * 0.14 : est === 'vibrante' ? px * 0.12 : 0
      linhaComDestaque(c, l, 0, y, alinha, cor, ac, contorno, '#000', est === 'limpo' ? px : 0)
      c.restore()
    })
    // detalhe do estilo: a barra de destaque embaixo do texto
    if (est === 'limpo' || est === 'minimal') {
      c.fillStyle = ac
      const bw = Math.min(area.w * 0.3, px * 3)
      c.fillRect(alinha === 'center' ? -bw / 2 : 0, linhas.length * lh - px * 0.55, bw, Math.max(6, px * 0.09))
    }
    c.restore()
  }

  return await new Promise<Blob>((ok, erro) => tela.toBlob((b) => (b ? ok(b) : erro(new Error('Não deu para gerar a imagem.'))), 'image/jpeg', 0.92))
}
