import type { Enquadramento } from './store'

/** Quadro final da sequência: 1920×1080, ou 1080×1920 se o 1º vídeo for vertical. */
export function quadroFinal(vertical: boolean) {
  return vertical ? { w: 1080, h: 1920 } : { w: 1920, h: 1080 }
}

/** Padrão: sempre 100% e centralizado, em qualquer resolução. */
export const enqPadrao = (): Enquadramento => ({ z: 1, ox: 0, oy: 0 })

// Zoom da mídia de um insert: de 1% a 300%. Na barra, 100% fica a 1/4 do caminho (o trecho abaixo de 100%, em
// vermelho, é a exceção) e puxa a barra quando ela passa perto.
export const ZOOM_MIN = 0.01
export const ZOOM_MAX = 3
const POS_100 = 250 // de 0 a 1000
const IMA = 35 // em posições da barra (3,5% do trilho para cada lado)
export const zoomParaPos = (z: number) =>
  Math.round(z <= 1 ? ((z - ZOOM_MIN) / (1 - ZOOM_MIN)) * POS_100 : POS_100 + ((z - 1) / (ZOOM_MAX - 1)) * (1000 - POS_100))
export function posParaZoom(p: number): number {
  if (Math.abs(p - POS_100) <= IMA) return 1
  const z = p <= POS_100 ? ZOOM_MIN + (p / POS_100) * (1 - ZOOM_MIN) : 1 + ((p - POS_100) / (1000 - POS_100)) * (ZOOM_MAX - 1)
  return Math.round(z * 100) / 100
}
export const ZOOM_POS_100 = POS_100 / 10 // em % da barra

/**
 * Quanto o centro pode andar (em frações do quadro) com o zoom z: acima de 100%, sem aparecer borda; abaixo (mídia menor
 * que o quadro), sem a mídia sair do quadro.
 */
export function enqLimites(w: number | undefined, h: number | undefined, z: number, vertical: boolean) {
  const Q = quadroFinal(vertical)
  const ar = (w || 16) / (h || 9)
  const qa = Q.w / Q.h
  const rw = z * Math.max(1, ar / qa)
  const rh = z * Math.max(1, qa / ar)
  return { x: Math.abs(rw - 1) / 2, y: Math.abs(rh - 1) / 2 }
}

/** O menor zoom com que o vídeo, girado r graus, ainda cobre o quadro todo (sem giro, sempre 1). */
export function zoomMinimo(w: number | undefined, h: number | undefined, r: number | undefined, vertical: boolean): number {
  const Q = quadroFinal(vertical)
  const ar = (w || 16) / (h || 9)
  const qa = Q.w / Q.h
  const a = Math.abs(Math.cos(((r || 0) * Math.PI) / 180))
  const b = Math.abs(Math.sin(((r || 0) * Math.PI) / 180))
  return Math.max((Q.w * a + Q.h * b) / (Q.w * Math.max(1, ar / qa)), (Q.w * b + Q.h * a) / (Q.h * Math.max(1, qa / ar)))
}

/** Deixa o enquadramento do vídeo sempre cobrindo o quadro: limita a posição e, com giro, aumenta o zoom se precisar. */
export function enqLimpa(e: Enquadramento, w: number | undefined, h: number | undefined, vertical: boolean): Enquadramento {
  if (e.r) {
    const Q = quadroFinal(vertical)
    const ar = (w || 16) / (h || 9)
    const qa = Q.w / Q.h
    const a = Math.abs(Math.cos((e.r * Math.PI) / 180))
    const b = Math.abs(Math.sin((e.r * Math.PI) / 180))
    const z = Math.max(e.z, zoomMinimo(w, h, e.r, vertical))
    // nos eixos do vídeo, o quadro girado precisa caber dentro dele
    const lu = Math.max(0, (Math.max(1, ar / qa) * z * Q.w - (Q.w * a + Q.h * b)) / 2)
    const lv = Math.max(0, (Math.max(1, qa / ar) * z * Q.h - (Q.w * b + Q.h * a)) / 2)
    const [u, v] = girarPonto(e.ox * Q.w, e.oy * Q.h, 0, 0, -e.r)
    const [x, y] = girarPonto(Math.max(-lu, Math.min(lu, u)), Math.max(-lv, Math.min(lv, v)), 0, 0, e.r)
    return { z, ox: x / Q.w, oy: y / Q.h, r: e.r }
  }
  const l = enqLimites(w, h, e.z, vertical)
  return { z: e.z, ox: Math.max(-l.x, Math.min(l.x, e.ox)), oy: Math.max(-l.y, Math.min(l.y, e.oy)) }
}

/**
 * Enquadramento da mídia de um insert: a mídia pode passar da borda do quadro (às vezes só um pedaço dela entra por
 * cima do vídeo), mas sempre fica pelo menos um pedacinho dentro.
 */
export function enqLimpaMidia<T extends Enquadramento>(e: T, w: number | undefined, h: number | undefined, vertical: boolean): T {
  const Q = quadroFinal(vertical)
  const ar = (w || 16) / (h || 9)
  const qa = Q.w / Q.h
  const rw = e.z * Math.max(1, ar / qa)
  const rh = e.z * Math.max(1, qa / ar)
  const lx = (rw + 1) / 2 - Math.min(0.05, rw / 2)
  const ly = (rh + 1) / 2 - Math.min(0.05, rh / 2)
  return { ...e, ox: Math.max(-lx, Math.min(lx, e.ox)), oy: Math.max(-ly, Math.min(ly, e.oy)) }
}

/** Recorte da mídia de um insert: o que sai de cada lado (esquerda, cima, direita, baixo), em frações da mídia. */
export type Recorte = [number, number, number, number]
/** r = rotação em graus (horário), em volta do centro da mídia. */
export type EnqMidia = Enquadramento & { c?: Recorte; r?: number }

/**
 * Onde a mídia fica na caixa W×H (px, sem a rotação), como o enqEstilo a desenha: o centro (eixo da rotação), a mídia
 * inteira e a parte que aparece (sem o recorte).
 */
export function geoMidia(e: EnqMidia, w: number | undefined, h: number | undefined, W: number, H: number) {
  const ar = (w || W) / (h || H)
  const qa = W / H
  const fw = Math.max(1, ar / qa) * W * e.z
  const fh = Math.max(1, qa / ar) * H * e.z
  const cx = W / 2 + e.ox * W
  const cy = H / 2 + e.oy * H
  const l = cx - fw / 2
  const t = cy - fh / 2
  const c = e.c || [0, 0, 0, 0]
  return {
    cx, cy, r: e.r || 0,
    full: { left: l, top: t, width: fw, height: fh, right: l + fw, bottom: t + fh },
    vis: { l: l + fw * c[0], t: t + fh * c[1], r: l + fw * (1 - c[2]), b: t + fh * (1 - c[3]) },
  }
}

/** Gira o ponto (x, y) em volta de (cx, cy) por g graus. */
export function girarPonto(x: number, y: number, cx: number, cy: number, g: number): [number, number] {
  const a = (g * Math.PI) / 180
  const dx = x - cx
  const dy = y - cy
  return [cx + dx * Math.cos(a) - dy * Math.sin(a), cy + dx * Math.sin(a) + dy * Math.cos(a)]
}

/** A caixa (px do quadro W×H) em que cabe o que aparece da mídia, já girada. */
function caixaVisivel(e: EnqMidia, w: number | undefined, h: number | undefined, W: number, H: number) {
  const { cx, cy, r, vis } = geoMidia(e, w, h, W, H)
  const cantos = [[vis.l, vis.t], [vis.r, vis.t], [vis.r, vis.b], [vis.l, vis.b]].map(([x, y]) => girarPonto(x, y, cx, cy, r))
  const xs = cantos.map((c) => c[0])
  const ys = cantos.map((c) => c[1])
  return { l: Math.min(...xs), t: Math.min(...ys), r: Math.max(...xs), b: Math.max(...ys) }
}

/** Um lugar pronto da mídia no quadro: a tela toda, o meio ou um canto (de cima ou de baixo, à esquerda ou à direita). */
export type Lugar = 'cheia' | 'meio' | 'ce' | 'cd' | 'be' | 'bd'
/** A folga dos cantos, em frações do menor lado do quadro. */
const FOLGA_CANTO = 0.045
/** Quanto a mídia anda (px do quadro Q) para ficar naquele lugar com o tamanho que ela tem. */
function ateOLugar(e: EnqMidia, lugar: Lugar, w: number | undefined, h: number | undefined, Q: { w: number; h: number }): [number, number] {
  const c = caixaVisivel(e, w, h, Q.w, Q.h)
  const m = FOLGA_CANTO * Math.min(Q.w, Q.h)
  if (lugar === 'meio') return [Q.w / 2 - (c.l + c.r) / 2, Q.h / 2 - (c.t + c.b) / 2]
  return [lugar[1] === 'e' ? m - c.l : Q.w - m - c.r, lugar[0] === 'c' ? m - c.t : Q.h - m - c.b]
}
/**
 * A mídia naquele lugar. Num canto, uma grande vira uma janelinha; no meio, uma que tapa a tela encolhe um pouco e deixa ver o vídeo em volta.
 */
export function enqNoLugar(e: EnqMidia, lugar: Lugar, w: number | undefined, h: number | undefined, vertical: boolean): EnqMidia {
  if (lugar === 'cheia') return enqPadrao()
  const Q = quadroFinal(vertical)
  const n = { ...e }
  const c = caixaVisivel(n, w, h, Q.w, Q.h)
  const [lw, lh] = [(c.r - c.l) / Q.w, (c.b - c.t) / Q.h]
  const [max, w1, h1] = lugar === 'meio' ? [0.97, 0.72, 0.72] : [0.62, vertical ? 0.6 : 0.4, 0.45]
  if (lugar === 'meio' ? lw >= max && lh >= max : lw > max || lh > max) n.z = Math.round(e.z * Math.min(w1 / lw, h1 / lh) * 1000) / 1000
  const [dx, dy] = ateOLugar(n, lugar, w, h, Q)
  return { ...n, ox: n.ox + dx / Q.w, oy: n.oy + dy / Q.h }
}
/** Em qual dos lugares prontos a mídia está (null = em outro). */
export function lugarDaMidia(e: EnqMidia | undefined, w: number | undefined, h: number | undefined, vertical: boolean): Lugar | null {
  if (!e || (enqIgual(e, enqPadrao()) && !e.c)) return 'cheia'
  const Q = quadroFinal(vertical)
  const nele = (l: Lugar) => Math.hypot(...ateOLugar(e, l, w, h, Q)) < 0.006 * Q.w
  return (['meio', 'ce', 'cd', 'be', 'bd'] as const).find(nele) ?? null
}

/** Ângulo com ímã: perto (5°) de um múltiplo de 45°, gruda nele; sempre entre -180 e 180. */
export function anguloComIma(g: number): number {
  let r = ((((g + 180) % 360) + 360) % 360) - 180
  const m = Math.round(r / 45) * 45
  if (Math.abs(r - m) <= 5) r = m
  if (r <= -180) r += 360
  return Math.round(r * 10) / 10
}

/**
 * Puxar um canto do vídeo no quadro W×H (px): o canto oposto fica parado e o vídeo cresce ou diminui na proporção.
 * sx/sy dizem qual canto (-1 = esquerda/cima, 1 = direita/baixo); dx/dy, quanto o mouse andou.
 */
export function puxarCanto(e: EnqMidia, w: number | undefined, h: number | undefined, W: number, H: number, sx: number, sy: number, dx: number, dy: number, zMin = 1): EnqMidia {
  const g = geoMidia(e, w, h, W, H)
  const { l, t, r, b } = g.vis
  const [diagX, diagY] = girarPonto(sx * (r - l), sy * (b - t), 0, 0, g.r)
  const [ax, ay] = girarPonto(sx > 0 ? l : r, sy > 0 ? t : b, g.cx, g.cy, g.r)
  const k = 1 + (dx * diagX + dy * diagY) / (diagX * diagX + diagY * diagY)
  const z = Math.max(zMin, Math.min(3, e.z * k))
  const kz = z / e.z
  return { ...e, z, ox: (ax + (g.cx - ax) * kz) / W - 0.5, oy: (ay + (g.cy - ay) * kz) / H - 0.5 }
}

/** Giro fino da régua do enquadramento: de -45° a 45° (os 90° são pelo botão). */
export const LIMITE_GIRO = 45
/** Valor com a régua na posição p: preso nos limites e segurando de leve no 0°. */
export const valorGiro = (p: number) => (Math.abs(p) < 0.3 ? 0 : Math.max(-LIMITE_GIRO, Math.min(LIMITE_GIRO, p)))
/** Onde a régua para: num décimo de grau redondo, ou no 0° se parar perto dele. */
export const pousoGiro = (p: number) => (Math.abs(p) < 0.5 ? 0 : Math.round(valorGiro(p) * 10) / 10)
/** Ângulo entre -180° e 180°. */
export const anguloCurto = (g: number) => {
  const r = ((((g + 180) % 360) + 360) % 360) - 180
  return r === -180 ? 180 : r
}

/**
 * Gira o vídeo para r graus a partir de um enquadramento de base, em volta do centro do quadro. Se a base estava no menor
 * zoom, continua no menor zoom que cobre o quadro; senão, só aumenta se faltar vídeo. Voltar ao giro da base devolve a base.
 */
export function girarEnq(base: Enquadramento, r: number, w: number | undefined, h: number | undefined, vertical: boolean): Enquadramento {
  r = Math.round(r * 1e4) / 1e4
  const Q = quadroFinal(vertical)
  const min = zoomMinimo(w, h, r, vertical)
  const z = base.z <= zoomMinimo(w, h, base.r, vertical) + 0.002 ? min : Math.max(base.z, min)
  const [x, y] = girarPonto(base.ox * Q.w, base.oy * Q.h, 0, 0, r - (base.r || 0))
  const n = { z, ox: (x * z) / base.z / Q.w, oy: (y * z) / base.z / Q.h }
  return enqLimpa(Math.abs(r) < 1e-3 ? n : { ...n, r }, w, h, vertical)
}

export const enqIgual = (a: Enquadramento | undefined, b: Enquadramento) =>
  !!a && Math.abs((a.r || 0) - (b.r || 0)) < 1e-3 && Math.abs(a.z - b.z) < 1e-3 && Math.abs(a.ox - b.ox) < 1e-3 && Math.abs(a.oy - b.oy) < 1e-3

/** Tempo na agulha: "12,3s" ou "1:05,2". */
export function fmtAgulha(x: number): string {
  x = Math.max(0, x || 0)
  if (x < 60) return x.toFixed(1).replace('.', ',') + 's'
  const m = Math.floor(x / 60)
  return m + ':' + (x - m * 60).toFixed(1).replace('.', ',').padStart(4, '0')
}

export function fmtT(s: number): string {
  s = Math.max(0, Math.round(s || 0))
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
}

/**
 * Estilo da mídia (de qualquer formato) dentro do quadro qw×qh com o enquadramento e: a caixa da mídia tem o tamanho
 * dela cobrindo o quadro (como o MP4 e o XML calculam), centralizada, deslocada em frações do quadro e com o zoom.
 * Com object-fit: cover a mídia mais larga que o quadro era cortada antes de deslocar (aparecia borda preta).
 */
export function enqEstilo(e: EnqMidia, w: number | undefined, h: number | undefined, qw: number, qh: number): Partial<CSSStyleDeclaration> {
  const ar = (w || qw) / (h || qh)
  const qa = qw / qh
  const rw = Math.max(1, ar / qa)
  const rh = Math.max(1, qa / ar)
  return {
    position: 'absolute',
    inset: 'auto',
    left: ((1 - rw) / 2) * 100 + '%',
    top: ((1 - rh) / 2) * 100 + '%',
    width: rw * 100 + '%',
    height: rh * 100 + '%',
    objectFit: 'fill',
    transformOrigin: '50% 50%',
    transform: `translate(${((e.ox / rw) * 100).toFixed(3)}%,${((e.oy / rh) * 100).toFixed(3)}%) scale(${e.z.toFixed(4)})` + (e.r ? ` rotate(${e.r}deg)` : ''),
    clipPath: e.c && e.c.some((x) => x > 1e-4) ? `inset(${[1, 2, 3, 0].map((i) => (e.c![i] * 100).toFixed(3) + '%').join(' ')})` : '',
  }
}

/** Desenha cobrindo o quadro (object-fit: cover), com o zoom e o deslocamento do enquadramento. */
export function cobrir(
  W: number,
  H: number,
  w: number,
  h: number,
  desenhar: (x: number, y: number, w: number, h: number) => void,
  enq?: { z: number; ox: number; oy: number; c?: [number, number, number, number]; r?: number },
  ctx?: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D,
) {
  const e = enq || { z: 1, ox: 0, oy: 0 }
  const s = Math.max(W / w, H / h) * e.z
  const dw = w * s
  const dh = h * s
  const cx = W / 2 + e.ox * W
  const cy = H / 2 + e.oy * H
  const x = cx - dw / 2
  const y = cy - dh / 2
  // recorte (esquerda, cima, direita, baixo em frações da mídia): só desenha a parte que sobra; rotação em volta do centro
  const c = e.c
  const temC = !!c && c.some((v) => v > 1e-4)
  const rot = e.r ? (e.r * Math.PI) / 180 : 0
  if (ctx && (temC || rot)) {
    ctx.save()
    if (rot) {
      ctx.translate(cx, cy)
      ctx.rotate(rot)
      ctx.translate(-cx, -cy)
    }
    if (temC) {
      ctx.beginPath()
      ctx.rect(x + dw * c![0], y + dh * c![1], dw * (1 - c![0] - c![2]), dh * (1 - c![1] - c![3]))
      ctx.clip()
    }
    desenhar(x, y, dw, dh)
    ctx.restore()
  } else desenhar(x, y, dw, dh)
}
