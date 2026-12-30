// Gera src/core/__gabaritos__/inserts.json rodando as funções ORIGINAIS da etapa Inserts do protótipo (selRange,
// insRange, textoMantido, insFaixas e insArrasta), em casos aleatórios com semente fixa.
// Uso: node scripts/gerar-gabaritos-inserts.mjs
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

/** Vídeo em 1 ou 2 partes e o roteiro com e sem mídia nas falas (com e sem trecho). */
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
      const tipo = sorteio(['ap', 'ap', 'up', 'up', 'up'])
      it.v = { kind: tipo }
      if (tipo !== 'ap' && chance(0.55) && nw) {
        const ws = words.filter((w) => !w.cut)
        if (ws.length) {
          const a = inteiro(0, ws.length)
          const b = Math.min(ws.length - 1, a + inteiro(0, 4))
          it.v.ini = ws[a].s
          it.v.fim = ws[b].e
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
    return { i, sel: p.selRange(x), ins: p.insRange(x), tm: p.textoMantido(x) }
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

writeFileSync(DESTINO, JSON.stringify({ casos }))
console.log('inserts.json:', casos.length, 'casos,', casos.reduce((a, c) => a + c.falas.length, 0), 'falas,',
  casos.reduce((a, c) => a + c.faixas.length, 0), 'faixas,', casos.reduce((a, c) => a + c.arrastes.length, 0), 'arrastes')
