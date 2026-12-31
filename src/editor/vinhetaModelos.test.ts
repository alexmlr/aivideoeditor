// Os modelos da abertura e do encerramento: todos desenham em qualquer momento, duração, formato, idioma e texto; a galeria os acha; e as
// cores da pessoa valem em todos.
import { afterAll, describe, expect, it, vi } from 'vitest'
import type { ModeloVinheta } from '../core/vinheta'

vi.mock('../lib/supabase', () => ({
  SUPABASE_URL: 'https://exemplo.supabase.co',
  SUPABASE_CHAVE_PUBLICA: 'chave-publica',
  supabase: { auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } },
}))

// ---------- um canvas de mentira que desconfia de tudo ----------
const erros: string[] = []
const letras: string[] = []
let onde = ''
const ruim = (x: string) => {
  if (erros.length < 40) erros.push(onde + ': ' + x)
}
const COR = /^(#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})|rgba?\(\s*[\d.]+[\s,]+[\d.]+[\s,]+[\d.]+([\s,/]+[\d.]+(e-\d+)?%?)?\s*\)|hsla?\([\d.\s,%/deg]+\)|transparent|black|white|none)$/i
const tintas = new Set<unknown>()
const cor = (nome: string, x: unknown) => {
  tintas.add(x)
  if (typeof x === 'string' && !COR.test(x)) ruim(nome + ' ' + x)
  else if (x == null) ruim(nome + ' sem cor')
}
const degrade = () => ({ addColorStop: (o: number, c: string) => (!(o >= 0 && o <= 1) && ruim('parada em ' + o), cor('parada', c)) })
/** Os métodos que recebem só números, e quais deles são raios. */
const NUMEROS: Record<string, number[]> = {
  translate: [], scale: [], rotate: [], transform: [], setTransform: [], fillRect: [2, 3], clearRect: [], strokeRect: [], rect: [], moveTo: [], lineTo: [], arc: [2], ellipse: [2, 3], arcTo: [4], quadraticCurveTo: [], bezierCurveTo: [],
}
function pincel(w: number, h: number) {
  let dentro = 0
  let fonte = '10px sans-serif'
  const pontos = () => Number(/([\d.]+)px/.exec(fonte)?.[1] ?? NaN)
  const c: Record<string, unknown> = {
    canvas: { width: w, height: h },
    globalAlpha: 1, lineWidth: 1, lineJoin: 'miter', lineCap: 'butt', miterLimit: 10, lineDashOffset: 0, letterSpacing: '0px', filter: 'none', shadowBlur: 0, fillStyle: '#000', strokeStyle: '#000', imageSmoothingEnabled: true,
    save: () => dentro++,
    restore: () => --dentro < 0 && ruim('restore a mais'),
    beginPath() {}, closePath() {}, clip() {}, fill() {}, stroke() {},
    setLineDash: (xs: number[]) => xs.some((x) => !(x >= 0)) && ruim('tracejado ' + xs),
    getLineDash: () => [],
    roundRect: (...xs: unknown[]) => xs.flat().some((x) => typeof x !== 'number' || !Number.isFinite(x)) && ruim('roundRect ' + xs),
    createLinearGradient: (...xs: number[]) => (xs.some((x) => !Number.isFinite(x)) && ruim('degradê ' + xs), degrade()),
    createRadialGradient: (...xs: number[]) => ((xs.some((x) => !Number.isFinite(x)) || xs[2] < 0 || xs[5] < 0) && ruim('degradê redondo ' + xs), degrade()),
    createConicGradient: (...xs: number[]) => (xs.some((x) => !Number.isFinite(x)) && ruim('degradê cônico ' + xs), degrade()),
    createPattern: () => ({ setTransform() {} }),
    getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
    getImageData: () => ({ data: new Uint8ClampedArray(32 * 18 * 4).fill(120) }),
    createImageData: (a: number, b: number) => ({ data: new Uint8ClampedArray(a * b * 4) }),
    putImageData() {},
    drawImage: (_: unknown, ...xs: number[]) => xs.some((x) => !Number.isFinite(x)) && ruim('imagem ' + xs),
    measureText: (s: string) => {
      const px = pontos()
      if (!(px > 0)) ruim('letra ' + fonte)
      return { width: [...s].length * px * 0.56, actualBoundingBoxAscent: px * 0.75, actualBoundingBoxDescent: px * 0.2, actualBoundingBoxLeft: 0, actualBoundingBoxRight: [...s].length * px * 0.56, fontBoundingBoxAscent: px, fontBoundingBoxDescent: px * 0.25 }
    },
  }
  for (const nome of ['fillText', 'strokeText']) c[nome] = (s: string, x: number, y: number) => {
    if (typeof s !== 'string' || /undefined|NaN|null/.test(s)) ruim('texto ' + s)
    if (!Number.isFinite(x) || !Number.isFinite(y)) ruim(nome + ' em ' + x + ',' + y)
    if (!(pontos() > 0)) ruim('letra ' + fonte)
    letras.push(s)
  }
  for (const [nome, raios] of Object.entries(NUMEROS)) c[nome] = (...xs: number[]) => {
    const ns = xs.filter((x) => typeof x !== 'boolean')
    if (ns.some((x) => typeof x !== 'number' || !Number.isFinite(x))) ruim(nome + ' ' + xs)
    if (['arc', 'ellipse', 'arcTo'].includes(nome) && raios.some((i) => xs[i] < 0)) ruim(nome + ' com raio negativo ' + xs)
  }
  const usado = new Proxy(c, {
    get: (o, k) => (k === 'font' ? fonte : k in o ? o[k as string] : (ruim('sem ' + String(k)), () => undefined)),
    set: (o, k, v) => {
      if (k === 'font') fonte = v
      else o[k as string] = v
      if ((k === 'globalAlpha' || k === 'lineWidth' || k === 'shadowBlur') && !(Number.isFinite(v) && v >= 0)) ruim(String(k) + ' ' + v)
      if (k === 'fillStyle' || k === 'strokeStyle' || k === 'shadowColor') cor(String(k), v)
      if (k === 'font' && !(pontos() > 0 && !/undefined|NaN/.test(v))) ruim('letra ' + v)
      return true
    },
  }) as unknown as CanvasRenderingContext2D
  return { c: usado, fim: () => dentro && ruim(dentro + ' save sem restore') }
}
vi.stubGlobal('OfflineAudioContext', class {})
vi.stubGlobal('Path2D', class {
  constructor(d?: string) {
    if (d !== undefined && (typeof d !== 'string' || /NaN|undefined/.test(d))) ruim('caminho ' + d)
  }
  moveTo() {}
  lineTo() {}
  closePath() {}
  addPath() {}
})
vi.stubGlobal('document', { createElement: () => { const tela: Record<string, unknown> = { width: 1, height: 1 }; tela.getContext = () => pincel(1, 1).c; return tela }, addEventListener() {}, querySelector: () => null, documentElement: { dataset: {} } })
afterAll(() => vi.unstubAllGlobals())

const { desenharModelo, FAMILIAS, modeloDe, MODELOS } = await import('./vinhetaDesenho')
const B = await import('./vinhetaBase')
const { coresDoFundo } = B
const { FILTROS, filtrarModelos, filtroCom, filtrosDe } = await import('./modelosFiltro')
const { descreve, SERVE } = await import('./modelosServe')
const { contraste } = await import('../core/kits')
const { PALETAS } = await import('./PainelCores')
const { partitura, BIBLIOTECA } = await import('./vinhetaSintese')
const { MOEDAS } = await import('./vinhetaRetro')
const { tempoElastica } = await import('./vinhetaLetras')

const TITULO = 'Como editar vídeos com IA'
const ficha = (id: string, o: Partial<ModeloVinheta> = {}): ModeloVinheta => {
  const [c1, c2] = modeloDe(id).cores
  return { id, titulo: TITULO, sub: 'Do bruto ao final em minutos', c1, c2, ...o }
}
const foto = { naturalWidth: 1200, naturalHeight: 800, width: 1200, height: 800 } as unknown as HTMLImageElement
const desenha = (m: ModeloVinheta, em: { v?: boolean; t: number; D: number; img?: object }) => {
  onde = [m.id, em.v ? 'em pé' : 'deitado', em.t.toFixed(2) + ' de ' + em.D, m.idioma ?? '', m.titulo.slice(0, 12)].join(' · ')
  const [w, h] = em.v ? [270, 480] : [480, 270]
  const p = pincel(w, h)
  desenharModelo(p.c, w, h, em.t, em.D, m, em.img ?? {})
  p.fim()
}
const abre = MODELOS.filter((m) => m.lado === 'abre')

describe('todo modelo desenha sem erro', () => {
  it.each(MODELOS.map((m) => m.id))('%s', (id) => {
    erros.length = 0
    for (const v of [false, true]) {
      for (const D of [1, 4, 15]) for (const p of [0, 0.004, 0.02, 0.06, 0.13, 0.22, 0.34, 0.5, 0.75, 0.97, 1]) desenha(ficha(id), { v, t: p * D, D })
      for (const p of [0.05, 0.3, 0.8])
        for (const [o, img] of [
          [{ titulo: '', sub: '' }], [{ titulo: '   ' }], [{ titulo: 'Oi', sub: '' }], [{ titulo: 'Um título com sete palavras bem compridas que não acaba nunca e segue até o limite do campo' }],
          [{ cf: '#ffffff', ct: '#111111' }], [{ cf: '#000000', c1: '#000000', c2: '#ffffff' }], [{}, { foto }], [{}, { logo: foto }], [{ cf: '#fff4e0' }, { foto, logo: foto }],
          [{ titulo: 'كيف تحرر الفيديو بالذكاء', sub: 'من الخام إلى النهائي', idioma: 'ar', de: { titulo: TITULO, sub: 'Do bruto ao final' } }],
          [{ titulo: 'AIで動画を編集する方法', sub: '素材から完成まで', idioma: 'ja', de: { titulo: TITULO, sub: 'Do bruto ao final' } }],
          [{ titulo: 'एआई से वीडियो कैसे एडिट करें', sub: 'कच्चे से अंतिम', idioma: 'hi', de: { titulo: TITULO, sub: 'Do bruto ao final' } }],
        ] as [Partial<ModeloVinheta>, object?][]) desenha(ficha(id, o), { v, t: p * 4, D: 4, img })
    }
    expect(erros).toEqual([])
  })
  it('aos três quartos, o título inteiro já está na tela', () => {
    const falta: string[] = []
    for (const m of abre)
      for (const v of [false, true])
        for (const titulo of [TITULO, 'Oi', 'Três dicas para gravar melhor']) {
          letras.length = 0
          desenha(ficha(m.id, { titulo, sub: '' }), { v, t: 3, D: 4 })
          const na = letras.join('').toLocaleLowerCase('pt-BR')
          if (![...titulo.toLocaleLowerCase('pt-BR').replace(/\s/g, '')].every((l) => na.includes(l))) falta.push(m.id + (v ? ' em pé' : '') + ' ' + titulo)
        }
    expect(falta).toEqual([])
  })
})

describe('a galeria', () => {
  it('tem mais de 30 aberturas, cada uma na sua família, e nenhum nome repetido', () => {
    expect(abre.length).toBeGreaterThanOrEqual(45)
    expect(new Set(MODELOS.map((m) => m.id)).size).toBe(MODELOS.length)
    expect(new Set(abre.map((m) => m.n)).size).toBe(abre.length)
    for (const [f] of FAMILIAS) expect(abre.filter((m) => m.fam === f).length, f).toBeGreaterThanOrEqual(5)
    expect(abre.every((m) => FAMILIAS.some(([f]) => f === m.fam))).toBe(true)
  })
  it('cada filtro traz os seus; "Em alta" é uma escolha, e não quase tudo', () => {
    expect(filtrarModelos('abre', 'todos')).toEqual(abre)
    for (const [f] of FILTROS) expect(filtrarModelos('abre', f).length, f).toBeGreaterThanOrEqual(5)
    expect(filtrarModelos('abre', 'alta').length).toBeLessThan(abre.length / 2)
    // (os do encerramento só aparecem nele)
    expect(filtrarModelos('abre', 'todos').some((m) => m.lado === 'fecha')).toBe(false)
  })
  it('no encerramento, primeiro os que são dele, e os de abertura também servem', () => {
    const finais = MODELOS.filter((m) => m.lado === 'fecha')
    expect(filtrarModelos('fecha', 'fim')).toEqual(finais)
    expect(filtrarModelos('fecha', 'todos')).toEqual([...finais, ...abre])
    expect(filtrosDe('abre')).toBe(FILTROS)
    expect(filtrosDe('fecha').map(([f]) => f)).toEqual(['fim', 'todos', ...FAMILIAS.map(([f]) => f)])
    for (const [f] of filtrosDe('fecha')) expect(filtrarModelos('fecha', f).length, f).toBeGreaterThanOrEqual(4)
    expect(filtrarModelos('fecha', 'fim', 'vhs').map((m) => m.id)).toEqual(['vhs'])
    expect([filtroCom('vhs', 'fim', 'fecha'), filtroCom('obrigado', 'cinema', 'fecha'), filtroCom('obrigado', 'fim', 'fecha')]).toEqual(['retro', 'fim', 'fim'])
  })
  it('a busca acha pelo nome, pelo que se vê e pelo assunto, com ou sem acento', () => {
    const acha = (x: string) => filtrarModelos('abre', 'alta', x).map((m) => m.id)
    expect(acha('vhs')).toEqual(['vhs'])
    expect(acha('avião')).toContain('viagem')
    expect(acha('receita')).toEqual(expect.arrayContaining(['lousa', 'super8']))
    expect(acha('JOGOS')).toEqual(expect.arrayContaining(['pixel', 'arena', 'glitch']))
    expect(acha('jogos retro')).toContain('pixel')
    expect(acha('MUSICA')).toEqual(acha('música'))
    expect(acha('zzz')).toEqual([])
  })
  it('o filtro acompanha o modelo escolhido', () => {
    expect(filtroCom('vhs', 'alta')).toBe('alta')
    expect(filtroCom('zine', 'cinema')).toBe('papel')
    expect(filtroCom('viagem', 'todos')).toBe('todos')
  })
  it('todo modelo diz para que serve, e a linha dele cabe no pedido da IA', () => {
    expect(Object.keys(SERVE).sort()).toEqual(MODELOS.map((m) => m.id).sort())
    for (const m of MODELOS) {
      expect(m.id).toMatch(/^[a-z][a-z0-9]{1,23}$/)
      expect(descreve(m).length, m.id).toBeLessThan(190)
    }
  })
})

describe('as cores', () => {
  it('sem escolher nada, o texto de cada modelo se lê sobre o fundo dele, também com outras duas cores', () => {
    for (const m of MODELOS)
      for (const [c1, c2] of [m.cores, ['#ff0000', '#00ff88'], ['#ffffff', '#ffe600'], ['#000000', '#1a1a2e'], ['#7a5cff', '#19b4ff']]) {
        const { cf, ct } = coresDoFundo(m, { c1, c2 })
        expect(cf, m.id).toMatch(/^#[0-9a-f]{6}$/i)
        expect(contraste(ct, cf), m.id + ' ' + c1 + ' ' + c2).toBeGreaterThanOrEqual(2.9)
      }
  })
  it('a terciária pinta alguma coisa em todo modelo, deitado e em pé, com e sem a linha menor', () => {
    const usadas = (m: ModeloVinheta, v: boolean) => {
      tintas.clear()
      for (const t of [0.4, 0.9, 1.6, 2.4, 3.4]) desenha(m, { v, t, D: 4 })
      return [...tintas].join('|')
    }
    const semEla: string[] = []
    for (const { id } of MODELOS)
      for (const v of [false, true]) for (const sub of ['Do bruto ao final', '']) if (usadas(ficha(id, { sub, c3: '#12fe34' }), v) === usadas(ficha(id, { sub, c3: '#ed01cb' }), v)) semEla.push(id + (v ? ' em pé' : '') + (sub ? '' : ' sem a linha menor'))
    expect(semEla.join(', ')).toBe('')
  })
  it('com o fundo escolhido pela pessoa, o texto muda para se ler nele', () => {
    for (const m of MODELOS) for (const cf of ['#ffffff', '#000000', '#ff4d9d', '#ffe600', '#123456']) {
      const r = coresDoFundo(m, { c1: m.cores[0], c2: m.cores[1], cf })
      expect(r.cf).toBe(cf)
      expect(contraste(r.ct, cf), m.id + ' ' + cf).toBeGreaterThanOrEqual(3)
    }
  })
  it('as paletas prontas têm nomes diferentes, cores válidas e texto que se lê', () => {
    expect(PALETAS.length).toBeGreaterThanOrEqual(16)
    expect(new Set(PALETAS.map((p) => p.n)).size).toBe(PALETAS.length)
    for (const p of PALETAS) {
      for (const x of [p.c1, p.c2, p.c3, p.cf, p.ct]) if (x !== undefined) expect(x, p.n).toMatch(/^#[0-9a-f]{6}$/i)
      if (p.cf && p.ct) expect(contraste(p.ct, p.cf), p.n).toBeGreaterThanOrEqual(4.5)
      expect(new Set([p.c1, p.c2, p.c3]).size, p.n).toBe(3)
    }
  })
})

describe('o logo e as cores da pessoa', () => {
  /** Um logo de w×h: `cor` no meio de uma volta transparente. */
  const logo = (cor: [number, number, number], w = 40, h = 20) => {
    const d = new Uint8ClampedArray(w * h * 4)
    for (let y = 4; y < h - 4; y++) for (let x = 4; x < w - 4; x++) d.set([...cor, 255], (y * w + x) * 4)
    return B.beiraDosPontos(d, w, h)
  }
  it('um logo branco some no papel claro, mas não no escuro; um colorido aparece nos dois', () => {
    const branco = logo([255, 255, 255])
    expect(branco.length).toBeGreaterThan(40)
    expect(B.someNela(branco, '#fffdf6')).toBe(1)
    expect(B.someNela(branco, '#17151f')).toBe(0)
    const preto = logo([10, 10, 14])
    expect(B.someNela(preto, '#17151f')).toBe(1)
    expect(B.someNela(preto, '#ffffff')).toBe(0)
    const vermelho = logo([230, 40, 40])
    for (const cor of ['#ffffff', '#17151f', '#0d9488']) expect(B.someNela(vermelho, cor), cor).toBe(0)
  })
  it('um logo que ocupa a imagem inteira, sem recorte, nunca pede placa', () => {
    const d = new Uint8ClampedArray(20 * 20 * 4).fill(255)
    expect(B.beiraDosPontos(d, 20, 20)).toEqual([])
    expect(B.someNela([], '#ffffff')).toBe(0)
  })
  it('o contorno de uma letra é sempre o oposto dela', () => {
    expect(B.contorno('#ffffff', '#121118')).toBe('#121118')
    expect(B.contorno('#ff3040', '#15121c')).toBe('#15121c')
    expect(B.contorno('#1c1917', '#121118')).toBe('#ffffff')
  })
})

describe('os sons', () => {
  const toca = (id: string, D = 4, titulo = TITULO) => partitura('auto', ficha(id, { titulo }), D)
  it('cada modelo tem o seu, diferente de todos os outros e dos da biblioteca', () => {
    const vistos = new Map<string, string>()
    for (const b of BIBLIOTECA) vistos.set(JSON.stringify(partitura('lib:' + b.id, null, 4)), 'lib:' + b.id)
    for (const m of MODELOS) {
      const k = JSON.stringify(toca(m.id))
      expect(vistos.get(k), m.id).toBeUndefined()
      vistos.set(k, m.id)
    }
  })
  it('toca do começo ao fim: nenhum passa muito tempo sem uma nota, e o fundo segue até acabar', () => {
    for (const m of abre)
      for (const D of [2, 4, 9, 20]) {
        const ns = toca(m.id, D).map(([t, , , j]) => [t, t + (j?.d ?? 0.4)]).sort((a, b) => a[0] - b[0])
        expect(ns[0][0], m.id + ' ' + D).toBeLessThan(0.35)
        let ate = 0
        for (const [a, b] of ns) {
          expect(a - ate, m.id + ' em ' + D + ' s, aos ' + a).toBeLessThan(0.8)
          ate = Math.max(ate, b)
        }
        expect(D - ate, m.id + ' ' + D).toBeLessThan(0.7)
      }
  })
  it('nenhuma nota tem duração ou ataque impossível', () => {
    // (um expect por nota deixaria o teste lento)
    const ruins: string[] = []
    for (const m of MODELOS) for (const D of [1, 2, 4, 15, 30]) for (const titulo of ['', 'Oi', TITULO])
      for (const [t, som, v, j] of toca(m.id, D, titulo)) {
        const ruim = (oque: string, valor?: number) => ruins.push([m.id, D, som, t, oque, valor].join(' '))
        // (o clique do "Inscreva-se" bate um pouco acima de 1: o som inteiro ainda é ajustado no fim)
        if (!(v > 0 && v <= 1.3)) ruim('força', v)
        if (j?.d !== undefined && !(j.d > 0)) ruim('duração', j.d)
        if (j?.a !== undefined && j.d !== undefined && !(j.a <= j.d + 1e-9)) ruim('ataque', j.a)
        for (const n of [...(j?.ns ?? []), ...(j?.n !== undefined && som !== 'falha' && som !== 'tecla' ? [j.n] : [])]) if (!(n >= 20 && n <= 115)) ruim('nota', n)
        for (const p of [j?.pan, j?.para]) if (p !== undefined && !(Math.abs(p) <= 1)) ruim('lado', p)
      }
    expect(ruins).toEqual([])
  })
  it('caem no tempo do desenho: a moeda que o corredor pega, a batida que estica a linha, a letra digitada', () => {
    const moedas = toca('pixel', 9).filter(([, som, , j]) => som === 'chip' && j?.n === 88 && j.d === 0.26).map(([t]) => t)
    expect(moedas).toEqual(moedas.map((_, i) => MOEDAS.ini + i * MOEDAS.cada + 0.06))
    expect(moedas.length).toBe(Math.floor((9 - MOEDAS.ini) / MOEDAS.cada) + 1)
    for (const D of [2, 4, 8]) {
      const { passo } = tempoElastica(D)
      const bate = toca('elastica', D).filter(([t, som]) => som === 'bumbo' && t <= passo * 4 + 1e-6).map(([t]) => t)
      expect(bate).toEqual(bate.map((_, i) => i * passo))
    }
    // (uma por letra e o enter)
    expect(toca('codigo').filter(([, som, forca]) => som === 'tecla' && forca > 0.5)).toHaveLength(TITULO.replace(/\s/g, '').length + 1)
  })
})
