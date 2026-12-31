// As peças novas do estúdio (Estudio.tsx): um texto, uma forma ou uma imagem que a pessoa põe no quadro, e os modelos por onde ela pode começar. As
// cores são as da marca dela ou, sem marca, as do template em uso. Cada texto traz o fundo dele, que cresce junto quando outra frase entra no lugar.
import { comMedida, idCamada, MARGEM } from '../core/estudio'
import { brilho, contraste, sobreCor } from '../core/kits'
import {
  caixaCheia, camposDoDesenho, croma, juntas, lugarCheio, MAX_IMG, numerar, quadroDoDesenho,
  type CamadaForma, type CamadaImagem, type CamadaLivre, type CamadaTexto, type DesenhoLivre, type FormaLivre, type FundoTexto,
} from '../core/motionLivre'
import { converterMidia } from '../media/converter'
import { carregarFonte, fonteMo } from './fontesMo'
import { resolverKit } from './kits'
import { useMarca } from './marca'
import { comoEsta, medirTexto } from './motionLivre'

// ---------- as cores ----------
export interface Paleta {
  /** A cor que marca, a segunda e a dos fundos. */
  a: string
  b: string
  escuro: string
}
export function paletaDaqui(): Paleta {
  const marca = useMarca.getState().cores
  const k = resolverKit().cores
  const vivas = [...marca, k.destaque, k.destaque2, '#7c5cff', '#2fc6ff', '#ffd23f'].filter((c) => croma(c) > 0.25 && brilho(c) > 0.06)
  const a = vivas[0]
  return { a, b: vivas.find((c) => c !== a && contraste(c, a) > 1.3) ?? '#ffffff', escuro: marca.find((c) => brilho(c) < 0.05) ?? '#11111a' }
}

// ---------- uma camada nova ----------
/** Sem uma largura escolhida, um texto só quebra a linha quando passa disto (em partes da largura do quadro). */
const LARGA = 1 - MARGEM * 4
/** O texto no tamanho que ele pede agora. ponto = o que fica parado quando ele muda (sem isto, o alto dele, no lado em que se alinha); larg = até onde vai a linha. */
export function medida(c: CamadaTexto, pe: boolean, ponto?: readonly [number, number], larg = Math.max(c.w, quadroDoDesenho(pe).w * LARGA)): CamadaTexto {
  const m = medirTexto(c, c.fixa ? c.w : larg, pe)
  return comMedida(c, c.fixa ? Math.max(c.w, m.w) : m.w, m.h, ponto)
}
export function novoTexto(pe: boolean, s: string, px: number, p: Partial<CamadaTexto> = {}): CamadaTexto {
  const c: CamadaTexto = {
    id: idCamada(), tipo: 'texto', campo: 't1', x: 0, y: 0, w: 1, h: 1, quando: 0, s, px, fonte: 'montserrat', peso: 800, cor: '#ffffff', realce: '#ffd23f', efeito: '#11111a',
    caixa: false, esp: 0, lh: 1.12, alinha: 'esq', estilo: 'liso', enf: 'cor', ent: 'sobe', ...p,
  }
  return { ...medida(c, pe), x: 0, y: 0 }
}
export const novaForma = (qual: FormaLivre, w: number, h: number, p: Partial<CamadaForma> = {}): CamadaForma => ({ id: idCamada(), tipo: 'forma', qual, x: 0, y: 0, w, h, quando: 0, cor: '#7c5cff', ent: 'mola', ...p })
/** O tamanho e a chegada de cada forma quando ela entra no quadro. */
export const FORMA_NOVA: Record<FormaLivre, { w: number; h: number } & Partial<CamadaForma>> = {
  ret: { w: 560, h: 320, raio: 28, ent: 'abre' },
  elipse: { w: 320, h: 320 },
  linha: { w: 520, h: 10, ent: 'corre' },
  seta: { w: 380, h: 170, raio: 8, ent: 'desliza' },
  tri: { w: 320, h: 280, raio: 14 },
  estrela: { w: 320, h: 306, raio: 10, ent: 'gira' },
  balao: { w: 560, h: 350, raio: 34 },
  fita: { w: 640, h: 130, ent: 'abre' },
  pincel: { w: 660, h: 180, ent: 'corre' },
  rasgo: { w: 600, h: 300, ent: 'sobe' },
}
/** A imagem de um arquivo (ou de um endereço de dentro da página), pequena o bastante para ir dentro do desenho. O que é transparente continua transparente. */
export async function imagemPequena(f: File | string): Promise<{ img: string; w: number; h: number }> {
  const url = typeof f === 'string' ? f : URL.createObjectURL((await converterMidia(f)).arquivo)
  try {
    const im = new Image()
    im.src = url
    await im.decode().catch(() => {
      throw new Error('Não deu para ler esta imagem.')
    })
    // (um SVG sem tamanho próprio chega com 0 × 0)
    const [w, h] = [im.naturalWidth || 600, im.naturalHeight || 600]
    const cv = document.createElement('canvas')
    for (const [lado, q] of [[1100, 0.92], [1100, 0.82], [860, 0.84], [660, 0.82], [480, 0.8], [300, 0.8], [180, 0.7]]) {
      const k = Math.min(1, lado / Math.max(w, h))
      cv.width = Math.max(1, Math.round(w * k))
      cv.height = Math.max(1, Math.round(h * k))
      const c = cv.getContext('2d')!
      c.imageSmoothingQuality = 'high'
      c.drawImage(im, 0, 0, cv.width, cv.height)
      const img = cv.toDataURL('image/webp', q)
      if (img.length <= MAX_IMG) return { img, w: cv.width, h: cv.height }
    }
    throw new Error('Esta imagem é grande demais para um motion.')
  } finally {
    if (typeof f !== 'string') URL.revokeObjectURL(url)
  }
}
/** Uma imagem no meio do quadro, num tamanho que não passa da caixa w × h. */
export function novaImagem({ img, w, h }: { img: string; w: number; h: number }, maxW: number, maxH: number, p: Partial<CamadaImagem> = {}): CamadaImagem {
  const k = Math.min(maxW / w, maxH / h)
  return { id: idCamada(), tipo: 'imagem', img, x: 0, y: 0, w: w * k, h: h * k, quando: 0, ent: 'mola', ...p }
}

// ---------- os modelos de partida ----------
export interface Cenario {
  pe: boolean
  p: Paleta
  logo: { img: string; w: number; h: number } | null
}
export interface Partida {
  id: string
  n: string
  dica: string
  faz: (c: Cenario) => Omit<DesenhoLivre, 'pe'>
}
/** O que fica livre para um motion: acima da legenda e, em pé, dos botões da rede social. */
const LIVRE = { deitado: { lado: 96, topo: 104, base: 848 }, pe: { lado: 72, topo: 236, base: 1480 } }
/** Põe um ponto da camada (0 a 1 em cada eixo) em (x, y). */
function em<T extends CamadaLivre>(c: T, x: number, y: number, px = 0, py = 0): T {
  const l = lugarCheio(c)
  return { ...c, x: c.x + x - l.x - l.w * px, y: c.y + y - l.y - l.h * py }
}
const alto = (c: CamadaLivre) => lugarCheio(c).h
const largo = (c: CamadaLivre) => lugarCheio(c).w
/** O conjunto encostado num canto do que fica livre. */
function noQuadro(cs: CamadaLivre[], pe: boolean, h: 'esq' | 'centro' | 'dir', v: 'topo' | 'meio' | 'base'): CamadaLivre[] {
  const [Q, L, b] = [quadroDoDesenho(pe), LIVRE[pe ? 'pe' : 'deitado'], juntas(cs.map(caixaCheia))!]
  const dx = h === 'esq' ? L.lado - b.x0 : h === 'dir' ? Q.w - L.lado - b.x1 : (Q.w - b.x0 - b.x1) / 2
  const dy = v === 'topo' ? L.topo - b.y0 : v === 'base' ? L.base - b.y1 : (L.topo + L.base - b.y0 - b.y1) / 2
  return cs.map((c) => ({ ...c, x: Math.round(c.x + dx), y: Math.round(c.y + dy) }))
}
const fundo = (cor: string, folga: number, raio: number, jeito: FundoTexto['jeito'] = 'caixa'): FundoTexto => ({ cor, folga, raio, jeito })
/** O destaque que se lê em cima do fundo escuro. */
const naSombra = ({ a, b, escuro }: Paleta) => [a, b, '#ffd23f'].find((c) => contraste(c, escuro) > 3) ?? '#ffffff'

export const PARTIDAS: Partida[] = [
  {
    id: 'titulo', n: 'Título com faixa', dica: 'O assunto do vídeo em duas linhas',
    faz({ pe, p }) {
      const cima = novoTexto(pe, 'Neste vídeo', 38, { id: 'cima', peso: 700, caixa: true, esp: 0.08, cor: sobreCor(p.a), realce: sobreCor(p.a), fundo: fundo(p.a, 20, 8), ent: 'desliza' })
      const t = novoTexto(pe, 'Escreva aqui\no seu título', pe ? 98 : 118, { id: 'titulo', lh: 1.26, realce: naSombra(p), fundo: fundo(p.escuro, 26, 10, 'linhas'), ent: 'mascara', quando: 0.15 })
      return { camadas: noQuadro([em(t, 0, alto(cima) - 2), em(cima, 0, 0)], pe, 'esq', 'base'), saida: 'volta', som: 'suave', dur: 5 }
    },
  },
  {
    id: 'nome', n: 'Nome e cargo', dica: 'Quem está falando',
    faz({ pe, p }) {
      const n = novoTexto(pe, 'Seu nome', 88, { id: 'nome', fonte: 'poppins', peso: 700, lh: 1.2, realce: naSombra(p), fundo: fundo(p.escuro, 28, 0), ent: 'mascara', quando: 0.12 })
      const c = novoTexto(pe, 'O que você faz', 44, { id: 'cargo', fonte: 'poppins', peso: 600, lh: 1.2, cor: sobreCor(p.a), realce: sobreCor(p.a), fundo: fundo(p.a, 28, 0), ent: 'desliza', quando: 0.3 })
      const barra = novaForma('ret', 14, alto(n) + alto(c), { id: 'barra', cor: p.b, ent: 'sobe' })
      return { camadas: noQuadro([barra, em(n, 14, 0), em(c, 14, alto(n))], pe, 'esq', 'base'), saida: 'volta', som: 'suave', dur: 5 }
    },
  },
  {
    id: 'numero', n: 'Número grande', dica: 'Um dado que chama a atenção',
    faz({ pe, p }) {
      const n = novoTexto(pe, '87%', pe ? 340 : 390, { id: 'numero', fonte: 'anton', peso: 400, lh: 1, cor: naSombra(p), realce: '#ffffff', efeito: p.escuro, estilo: 'dura', ent: 'mola' })
      const l = novoTexto(pe, 'das pessoas\nerram isto', 62, { id: 'legenda', peso: 700, lh: 1.16, realce: naSombra(p), fundo: fundo(p.escuro, 28, 18), ent: 'sobe', quando: 0.35 })
      return { camadas: noQuadro([em(n, 0, 0), em(l, 6, alto(n) + 4)], pe, pe ? 'centro' : 'esq', pe ? 'base' : 'meio'), saida: 'encolhe', som: 'grave', dur: 5 }
    },
  },
  {
    id: 'lista', n: 'Lista', dica: 'Os pontos que você vai falar',
    faz({ pe, p }) {
      const t = novoTexto(pe, 'O que você vai ver', pe ? 62 : 66, { id: 'titulo', cor: sobreCor(p.a), realce: sobreCor(p.a), fundo: fundo(p.a, 26, 14), ent: 'mascara' })
      const cs: CamadaLivre[] = [em(t, 0, 0)]
      let y = alto(t) + 16
      ;['O primeiro ponto', 'O segundo ponto', 'O terceiro ponto'].forEach((s, i) => {
        const quando = 0.45 + i * 0.4
        const item = novoTexto(pe, s, 50, { id: 'item' + (i + 1), peso: 600, realce: naSombra(p), fundo: fundo(p.escuro, 24, 14), ent: 'desliza', quando })
        const lado = alto(item)
        cs.push(em(novaForma('ret', lado, lado, { id: 'marca' + (i + 1), raio: 14, cor: p.a, ent: 'mola', quando }), 0, y), em(novaForma('estrela', lado * 0.6, lado * 0.57, { id: 'estrela' + (i + 1), raio: 3, cor: sobreCor(p.a), ent: 'gira', quando: quando + 0.1 }), lado / 2, y + lado / 2, 0.5, 0.5), em(item, lado + 8, y))
        y += lado + 12
      })
      return { camadas: noQuadro(cs, pe, 'esq', pe ? 'base' : 'meio'), saida: 'lado', som: 'pop', dur: 6 }
    },
  },
  {
    id: 'logo', n: 'Logo e frase', dica: 'A sua marca assinando o vídeo',
    faz({ pe, p, logo }) {
      const l: CamadaLivre[] = logo
        ? [novaImagem(logo, pe ? 420 : 340, 230, { id: 'logo', ent: 'mola' })]
        : [novaForma('elipse', 210, 210, { id: 'logo', cor: p.a, cor2: p.b }), em(novaForma('estrela', 104, 100, { id: 'estrela', raio: 6, cor: '#ffffff', ent: 'gira', quando: 0.15 }), 105, 101, 0.5, 0.5)]
      const f = novoTexto(pe, 'Uma frase da sua marca', pe ? 58 : 64, { id: 'frase', fonte: 'poppins', peso: 700, realce: naSombra(p), fundo: fundo(p.escuro, 26, 16), ent: 'mascara', quando: 0.25 })
      const a = novoTexto(pe, '@seucanal', 40, { id: 'canal', fonte: 'poppins', peso: 600, cor: sobreCor(p.a), realce: sobreCor(p.a), fundo: fundo(p.a, 24, 99), ent: 'sobe', quando: 0.45 })
      const [w, h] = [largo(l[0]), alto(l[0])]
      const [tw, th] = [Math.max(largo(f), largo(a)), alto(f) + 12 + alto(a)]
      const textos = pe ? [em(f, w / 2, h + 26, 0.5), em(a, w / 2, h + 26 + alto(f) + 12, 0.5)] : [em(f, w + 30, (h - th) / 2), em(a, w + 30, (h - th) / 2 + alto(f) + 12)]
      return { camadas: noQuadro([...l, ...textos], pe, pe || tw > 1000 ? 'centro' : 'esq', 'base'), saida: 'some', som: 'vidro', dur: 5 }
    },
  },
  {
    id: 'chamada', n: 'Chamada', dica: 'Um pedido com botão e seta',
    faz({ pe, p }) {
      const b = novoTexto(pe, 'Inscreva-se', pe ? 74 : 80, { id: 'botao', fonte: 'poppins', peso: 700, cor: sobreCor(p.a), realce: sobreCor(p.a), fundo: fundo(p.a, 48, 999), sombra: true, ent: 'mola', vivo: 'pulsa' })
      const s = novaForma('seta', 190, 100, { id: 'seta', raio: 8, cor: '#ffffff', sombra: true, ent: 'desliza', quando: 0.35, vivo: 'balanca' })
      const g = novoTexto(pe, 'É rápido e de graça', 64, { id: 'recado', fonte: 'caveat', peso: 700, realce: naSombra(p), sombra: true, giro: -5, ent: 'escreve', quando: 0.6 })
      const cs = [em(b, 220, 0), em(s, 0, alto(b) / 2, 0, 0.5), em(g, 220 + largo(b) / 2, -34, 0.5, 1)]
      return { camadas: noQuadro(cs, pe, pe ? 'centro' : 'dir', 'base'), saida: 'encolhe', som: 'pop', dur: 5 }
    },
  },
  {
    id: 'frase', n: 'Frase em destaque', dica: 'A tela toda para uma frase',
    faz({ pe, p }) {
      const Q = quadroDoDesenho(pe)
      const veu = novaForma('ret', Q.w, Q.h, { id: 'veu', cor: p.escuro, opaco: 0.68, ent: 'foco' })
      const f = novoTexto(pe, 'Uma frase que\n*ninguém* esquece', pe ? 112 : 148, { id: 'frase', alinha: 'centro', lh: 1.2, realce: p.a, enf: 'marca', ent: 'sobe', quando: 0.15 })
      const l = novaForma('linha', 260, 12, { id: 'linha', cor: naSombra(p), ent: 'abre', quando: 0.5 })
      return { camadas: [veu, em(f, Q.w / 2, Q.h * 0.46, 0.5, 0.5), em(l, Q.w / 2, Q.h * 0.46 + alto(f) / 2 + 44, 0.5)], saida: 'some', som: 'cinema', dur: 5 }
    },
  },
]
/** As letras que os modelos usam. */
export const letrasDasPartidas = () => Promise.all(([['montserrat', 600], ['montserrat', 700], ['montserrat', 800], ['poppins', 600], ['poppins', 700], ['anton', 400], ['caveat', 700]] as const).map(([f, w]) => carregarFonte(fonteMo(f), w)))
/** Um modelo no formato e nas cores do vídeo. frase = o que a pessoa marcou no roteiro: entra no texto principal. */
export function fazerPartida(x: Partida, c: Cenario, frase = ''): DesenhoLivre {
  const d = numerar({ pe: c.pe, ...x.faz(c) })
  return frase.trim() ? comoEsta(d, camposDoDesenho(d, frase)) : d
}
export const emBranco = (pe: boolean): DesenhoLivre => ({ pe, camadas: [], saida: 'some', som: 'suave', dur: 5 })
