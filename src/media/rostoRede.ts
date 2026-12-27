// Acha os rostos de um quadro do vídeo no próprio computador, sem servidor e sem custo. É a rede YuNet (Shiqi Yu, OpenCV Zoo, licença
// MIT), escrita aqui em JavaScript puro: ela tem só 50 mil números (rosto.bin, gerado por scripts/pesos-rosto.mjs, com a licença dentro).
// Roda no rostoWorker.ts, fora da tela.

/** Uma caixa (px do quadro) e a certeza de que ali há um rosto (0 a 1). */
export interface Achado {
  x0: number
  y0: number
  x1: number
  y1: number
  nota: number
}
/** Os números de cada camada, na ordem em que a rede os usa. */
export type Pesos = Float32Array

/** Lê o rosto.bin: o texto da licença, um zero e os números em 16 bits. */
export function lerPesos(b: ArrayBuffer): Pesos {
  const ini = new Uint8Array(b).indexOf(0) + 1
  const x = new Uint16Array(b.slice(ini))
  const out = new Float32Array(x.length)
  for (let i = 0; i < x.length; i++) {
    const e = (x[i] >> 10) & 31
    const m = x[i] & 1023
    out[i] = (x[i] & 0x8000 ? -1 : 1) * (e ? (1 + m / 1024) * 2 ** (e - 15) : m * 2 ** -24)
  }
  return out
}

// ---------- as camadas ----------

/** c planos de w × h. */
interface Mapa {
  c: number
  w: number
  h: number
  d: Float32Array
}
const novo = (c: number, w: number, h: number): Mapa => ({ c, w, h, d: new Float32Array(c * w * h) })
/** Os próximos n números. */
type Le = (n: number) => Float32Array
const liga = (x: Mapa) => {
  const { d } = x
  for (let i = 0; i < d.length; i++) if (d[i] < 0) d[i] = 0
  return x
}
/** Mistura os planos, ponto a ponto (1 × 1). */
function mistura(x: Mapa, sai: number, le: Le): Mapa {
  const y = novo(sai, x.w, x.h)
  const k = le(sai * x.c)
  comecando(y, le(sai))
  const n = x.w * x.h
  for (let o = 0; o < sai; o++) {
    const out = y.d.subarray(o * n, (o + 1) * n)
    // (de quatro em quatro: bem mais rápido do que um por um)
    for (let e = 0; e < x.c; e += 4) {
      const [k0, k1, k2, k3] = k.subarray(o * x.c + e, o * x.c + e + 4)
      const a0 = x.d.subarray(e * n, (e + 1) * n)
      const a1 = x.d.subarray((e + 1) * n, (e + 2) * n)
      const a2 = x.d.subarray((e + 2) * n, (e + 3) * n)
      const a3 = x.d.subarray((e + 3) * n, (e + 4) * n)
      for (let q = 0; q < n; q++) out[q] += k0 * a0[q] + k1 * a1[q] + k2 * a2[q] + k3 * a3[q]
    }
  }
  return y
}
/**
 * Cada ponto com os vizinhos dele (3 × 3): o plano `e` de x somado ao plano `o` de y. z guarda o plano com uma borda de zeros em volta, e
 * passo = de quantos em quantos pontos (2 = y tem a metade do tamanho).
 */
function vizinhos(x: Mapa, e: number, y: Mapa, o: number, k: Float32Array, z: Float32Array, passo: number) {
  const { w, h } = x
  const L = w + 2
  for (let l = 0; l < h; l++) z.set(x.d.subarray((e * h + l) * w, (e * h + l + 1) * w), (l + 1) * L + 1)
  const [k0, k1, k2, k3, k4, k5, k6, k7, k8] = k
  for (let l = 0, q = o * y.w * y.h; l < h; l += passo)
    for (let i = l * L, fim = i + w; i < fim; i += passo, q++)
      y.d[q] += k0 * z[i] + k1 * z[i + 1] + k2 * z[i + 2] + k3 * z[i + L] + k4 * z[i + L + 1] + k5 * z[i + L + 2] + k6 * z[i + 2 * L] + k7 * z[i + 2 * L + 1] + k8 * z[i + 2 * L + 2]
}
const comBorda = (x: Mapa) => new Float32Array((x.w + 2) * (x.h + 2))
/** Os planos começam com o valor deles. */
const comecando = (y: Mapa, b: Float32Array) => (b.forEach((v, o) => y.d.fill(v, o * y.w * y.h, (o + 1) * y.w * y.h)), y)
/** A primeira: todos os planos em cada um dos novos, e o quadro cai para a metade. */
function entrada(x: Mapa, sai: number, le: Le): Mapa {
  const k = le(sai * x.c * 9)
  const y = comecando(novo(sai, x.w / 2, x.h / 2), le(sai))
  const z = comBorda(x)
  for (let o = 0; o < sai; o++) for (let e = 0; e < x.c; e++) vizinhos(x, e, y, o, k.subarray((o * x.c + e) * 9), z, 2)
  return y
}
/** Uma mistura e, em cada plano, os vizinhos. */
function bloco(x: Mapa, sai: number, le: Le): Mapa {
  const m = mistura(x, sai, le)
  const k = le(sai * 9)
  const y = comecando(novo(sai, x.w, x.h), le(sai))
  const z = comBorda(x)
  for (let o = 0; o < sai; o++) vizinhos(m, o, y, o, k.subarray(o * 9), z, 1)
  return y
}
/** O maior de cada 2 × 2. */
function metade(x: Mapa): Mapa {
  const y = novo(x.c, x.w / 2, x.h / 2)
  for (let o = 0, q = 0; o < x.c; o++)
    for (let l = 0; l < y.h; l++)
      for (let i = (o * x.h + l * 2) * x.w, fim = i + x.w; i < fim; i += 2, q++) y.d[q] = Math.max(x.d[i], x.d[i + 1], x.d[i + x.w], x.d[i + x.w + 1])
  return y
}
/** Soma o de baixo, que tem a metade do tamanho, ao de cima. */
function soma(x: Mapa, m: Mapa): Mapa {
  const y = novo(x.c, x.w, x.h)
  for (let o = 0, q = 0; o < x.c; o++)
    for (let l = 0; l < x.h; l++) {
      const i = (o * m.h + (l >> 1)) * m.w
      for (let c = 0; c < x.w; c++, q++) y.d[q] = x.d[q] + m.d[i + (c >> 1)]
    }
  return y
}

/** O que a rede diz em cada tamanho (a cada 8, 16 e 32 px): se há um rosto, a caixa dele e se o ponto é do meio dele. */
export function rede(x: Mapa, pesos: Pesos) {
  let i = 0
  const le: Le = (n) => pesos.subarray(i, (i += n))
  const b = (m: Mapa, sai: number) => liga(bloco(m, sai, le))
  let m = b(liga(entrada(x, 16, le)), 16)
  m = b(b(metade(m), 16), 32)
  m = b(b(m, 32), 64)
  const p8 = b(b(metade(m), 64), 64)
  const p16 = b(b(metade(p8), 64), 64)
  const p32 = b(b(metade(p16), 64), 64)
  const n32 = b(p32, 64)
  const n16 = b(soma(p16, n32), 64)
  const n8 = b(soma(p8, n16), 64)
  const niveis = [n8, n16, n32]
  const [rosto, caixa, meio] = [1, 4, 1].map((sai) => niveis.map((n) => bloco(n, sai, le)))
  if (i !== pesos.length) throw new Error('pesos de outra rede')
  return { rosto, caixa, meio }
}

// ---------- do quadro às caixas ----------

const cl = (x: number) => 1 / (1 + Math.exp(-x))
const area = (a: Achado) => (a.x1 - a.x0) * (a.y1 - a.y0)
/** Quanto duas caixas são a mesma (0 a 1). */
export function comum(a: Achado, b: Achado): number {
  const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)
  const h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0)
  if (w <= 0 || h <= 0) return 0
  return (w * h) / (area(a) + area(b) - w * h)
}
/** Os rostos de um quadro (RGBA, w × h px), do mais certo para o menos. */
export function acharRostos(px: Uint8ClampedArray, w: number, h: number, pesos: Pesos, minimo = 0.6): Achado[] {
  // a rede divide o tamanho por 32: o que falta fica preto
  const x = novo(3, Math.ceil(w / 32) * 32, Math.ceil(h / 32) * 32)
  const n = x.w * x.h
  for (let l = 0, i = 0; l < h; l++)
    for (let q = l * x.w, fim = q + w; q < fim; q++, i += 4) {
      // (ela aprendeu com as cores ao contrário: azul, verde, vermelho)
      x.d[q] = px[i + 2]
      x.d[n + q] = px[i + 1]
      x.d[2 * n + q] = px[i]
    }
  const { rosto, caixa, meio } = rede(x, pesos)
  const achados: Achado[] = []
  rosto.forEach((r, k) => {
    const lado = 8 << k
    const t = r.w * r.h
    const c = caixa[k].d
    for (let i = 0; i < t; i++) {
      const nota = Math.sqrt(cl(r.d[i]) * cl(meio[k].d[i]))
      if (nota < minimo) continue
      const cx = ((i % r.w) + c[i]) * lado
      const cy = (Math.floor(i / r.w) + c[t + i]) * lado
      const [lw, lh] = [Math.exp(c[2 * t + i]) * lado, Math.exp(c[3 * t + i]) * lado]
      achados.push({ x0: cx - lw / 2, y0: cy - lh / 2, x1: cx + lw / 2, y1: cy + lh / 2, nota })
    }
  })
  achados.sort((a, b) => b.nota - a.nota)
  // o mesmo rosto achado mais de uma vez: fica o melhor
  const out: Achado[] = []
  for (const a of achados) if (!out.some((o) => comum(a, o) > 0.3)) out.push(a)
  return out
}
