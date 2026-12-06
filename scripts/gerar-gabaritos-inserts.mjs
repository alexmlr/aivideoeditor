// Gera src/core/__gabaritos__/inserts.json rodando as funções ORIGINAIS da etapa Inserts do protótipo (selRange,
// insRange, selTexto, termoBusca, textoMantido, insFaixas, insArrasta, pixHits e as do YouTube), em casos aleatórios
// com semente fixa. Uso: node scripts/gerar-gabaritos-inserts.mjs
import { writeFileSync } from 'node:fs'
import { carregarInserts } from './prototipo.mjs'

const DESTINO = new URL('../src/core/__gabaritos__/inserts.json', import.meta.url)
const p = carregarInserts()

function mulberry32(semente) {
  return () => {
    semente |= 0
    semente = (semente + 0x6d2b79f5) | 0
    let t = Math.imul(semente ^ (semente >>> 15), 1 | semente)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rnd = mulberry32(20261208)
const entre = (a, b) => a + rnd() * (b - a)
const inteiro = (a, b) => Math.floor(entre(a, b))
const sorteio = (lista) => lista[Math.floor(rnd() * lista.length)]
const chance = (q) => rnd() < q
const r3 = (x) => Math.round(x * 1000) / 1000
const copia = (x) => JSON.parse(JSON.stringify(x))

const PALAVRAS = ['Então', 'a', 'máquina', 'corta', 'o', 'material', 'com', 'precisão', 'né', 'tipo', 'aqui', 'vamos', 'ver',
  'ÁGUA', 'pressão', '220V', 'é', 'de', 'para', 'Segurança', 'três', 'etapas', 'disjuntor', 'circuito', 'proteção', 'você',
  '"luvas"', '(óculos)', 'porta', 'que', 'isso']
const FINAIS = ['', '', '', '', ',', '.', '?', '!', '…', ';', ':']

/** Vídeo em 1 ou 2 partes e o roteiro com inserts variados (sem insert, do banco, enviado, YouTube; com e sem trecho). */
function cenario() {
  const nPartes = chance(0.3) ? 2 : 1
  const fontes = []
  const items = [{ type: 'band', name: 'Início' }]
  let off = 0
  for (let pi = 0; pi < nPartes; pi++) {
    let t = off + entre(0, 2)
    const n = inteiro(1, 9)
    for (let k = 0; k < n; k++) {
      if (chance(0.15)) items.push({ type: 'band', name: 'Bloco' })
      const nw = chance(0.08) ? 0 : inteiro(1, 18)
      const words = []
      for (let w = 0; w < nw; w++) {
        t += entre(0.02, 0.4)
        const d = entre(0.1, 0.6)
        words.push({ t: sorteio(PALAVRAS) + sorteio(FINAIS), s: r3(t), e: r3(t + d), cut: chance(0.15) })
        t += d
      }
      const it = { type: 'row', parte: nPartes > 1 ? pi : null, cut: chance(0.12), padIniF: chance(0.2) ? inteiro(-15, 30) : 0, padFimF: chance(0.2) ? inteiro(-15, 30) : 0 }
      if (nw) {
        it.words = words
        it.start = words[0].s
        it.end = words[nw - 1].e
        it.t = words.map((w) => w.t).join(' ')
      } else {
        it.t = '[ pausa 2,0 s ]'
        it.start = r3(t)
        it.end = r3(t + 2)
        t += 2
      }
      it.d = Math.max(0.1, it.end - it.start)
      // seleção de palavras (às vezes inclui palavras cortadas e índices fora da fala)
      if (nw && chance(0.5)) {
        const a = inteiro(0, nw)
        const sel = []
        for (let w = a; w < Math.min(nw, a + inteiro(1, 6)); w++) sel.push(w)
        if (chance(0.15)) sel.push(nw + 3)
        it.sel = sel.sort(() => rnd() - 0.5)
      }
      const tipo = sorteio(['ap', 'ap', 'stock', 'up', 'yt'])
      it.v = { kind: tipo }
      if (tipo !== 'ap') {
        if (tipo !== 'up') it.v.q = 'termo'
        if (chance(0.55) && nw) {
          const ws = words.filter((w) => !w.cut)
          if (ws.length) {
            const a = inteiro(0, ws.length)
            const b = Math.min(ws.length - 1, a + inteiro(0, 4))
            it.v.ini = ws[a].s
            it.v.fim = ws[b].e
          }
        }
      }
      items.push(it)
      t += chance(0.2) ? entre(1.6, 4) : entre(0.05, 0.5)
    }
    fontes.push({ off, dur: r3(t - off + 1) })
    off = r3(t + 1 + 2)
  }
  return { fontes, items, vid: { fps: sorteio([25, 29.97, 30, 60]) } }
}

const casos = []
for (let c = 0; c < 120; c++) {
  const cen = cenario()
  // o protótipo guarda a seleção num Set
  const comSet = (items) => items.map((it) => (it.sel ? { ...it, sel: new Set(it.sel) } : it))
  p.definir({ fontes: cen.fontes, vid: cen.vid, items: comSet(copia(cen.items)) })
  p.calcRanges()
  const falas = cen.items.map((it, i) => {
    if (it.type !== 'row') return null
    const x = comSet([it])[0]
    const st = p.selTexto(x)
    return { i, sel: p.selRange(x), ins: p.insRange(x), st, termo: st ? p.termoBusca(st) : null, tm: p.textoMantido(x) }
  }).filter(Boolean)
  const itemsP = comSet(copia(cen.items))
  p.definir({ items: itemsP })
  p.calcRanges()
  const faixas = p.insFaixas().map((f) => ({ i: itemsP.indexOf(f.it), a: f.a, b: f.b }))
  const edDur = p.edDur
  // arrastes: mover, puxar o começo e o fim, cada um num roteiro novo
  const arrastes = []
  for (let k = 0; k < Math.min(4, faixas.length); k++) {
    const f = sorteio(faixas)
    const lado = sorteio(['m', 'e', 'd'])
    const pa = (f.a / edDur) * 1000
    const pb = (f.b / edDur) * 1000
    const x0 = lado === 'm' ? entre(pa, pb) : lado === 'e' ? pa : pb
    let x1 = entre(-50, 1050)
    if (Math.abs(x1 - x0) < 3) x1 = x0 + 10
    const its = comSet(copia(cen.items))
    p.definir({ items: its })
    p.calcRanges()
    p.arrastar(its[f.i], lado, x0, x1)
    arrastes.push({ i: f.i, lado, t0: Math.max(0, Math.min(edDur, (x0 / 1000) * edDur)), t: Math.max(0, Math.min(edDur, (x1 / 1000) * edDur)), ini: its[f.i].v.ini, fim: its[f.i].v.fim })
  }
  casos.push({ ...cen, falas, faixas, edDur, arrastes })
}

// Pixabay: as tentativas (termo, alternativas, palavras mais longas) e o filtro pelas tags
const TAGS = ['factory', 'machine', 'machines', 'worker', 'industry', 'safety', 'glove', 'gloves', 'door', 'water', 'pressure',
  'factory machine', 'safety gloves', 'circuit', 'electricity', 'running', 'people', 'máquina', 'segurança', 'água']
const QS = ['factory machine', 'safety gloves', 'water pressure', 'machine', 'electric circuit board', 'máquina segurança porta',
  'luvas proteção', 'água', 'a é de', 'industry worker safety']
const pix = []
for (let k = 0; k < 80; k++) {
  const v = { q: sorteio(QS), idx: 0 }
  if (chance(0.4)) v.alts = Array.from({ length: inteiro(1, 4) }, () => sorteio(QS))
  if (chance(0.4)) v.pt = true
  const respostas = {}
  const termos = [v.q, ...(v.alts || []), ...QS.flatMap((q) => q.split(' '))]
  for (const q of new Set(termos)) {
    if (chance(0.35)) continue
    respostas[q] = Array.from({ length: inteiro(0, 7) }, (_, n) => ({
      id: k * 100 + n,
      tags: Array.from({ length: inteiro(1, 5) }, () => sorteio(TAGS)).join(', '),
      duration: inteiro(5, 40),
    }))
  }
  // os pares de 2 palavras também
  for (const q of QS) for (const a of q.split(' ')) for (const b of q.split(' ')) if (a !== b && chance(0.3)) respostas[a + ' ' + b] = [{ id: k * 100 + 50, tags: sorteio(TAGS) + ', ' + sorteio(TAGS), duration: 9 }]
  const vv = copia(v)
  p.definir({ respostas })
  await p.pixHits(vv)
  pix.push({ v, respostas, pedidos: [...p.pedidos], hits: vv.hits.map((h) => h.id), qUsada: vv.qUsada ?? null, err: vv.err ?? null })
}

const yt = {
  dur: ['PT1M30S', 'PT45S', 'PT2H3M', 'P1DT1H', 'PT0S', '', 'xyz', 'PT10M', 'PT1H0M5S', null].map((s) => ({ s, r: p.ytDurSeg(s) })),
  fmt: [0, 5, 59.4, 59.6, 61, 3599, 3600, 3725, -3, null, 7322.5].map((s) => ({ s, r: p.ytFmt(s) })),
  ler: ['1:30', '0:05', '90', '1:02:03', '1,5', 'a:10', '', ' 2:00 ', '1:', '-1:00'].map((s) => ({ s, r: p.ytLerTempo(s) })),
}

writeFileSync(DESTINO, JSON.stringify({ casos, pix, yt }))
console.log('inserts.json:', casos.length, 'casos,', casos.reduce((a, c) => a + c.falas.length, 0), 'falas,',
  casos.reduce((a, c) => a + c.faixas.length, 0), 'faixas,', casos.reduce((a, c) => a + c.arrastes.length, 0), 'arrastes,',
  pix.length, 'buscas no Pixabay (', pix.filter((x) => x.hits.length).length, 'com resultado,', pix.filter((x) => x.qUsada).length, 'com outra busca )')
