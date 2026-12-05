// Gera src/core/__gabaritos__/*.json rodando as funções ORIGINAIS do protótipo em casos aleatórios (semente fixa).
// Uso: node scripts/gerar-gabaritos.mjs
import { mkdirSync, writeFileSync } from 'node:fs'
import { carregarPrototipo } from './prototipo.mjs'

const DESTINO = new URL('../src/core/__gabaritos__/', import.meta.url)
mkdirSync(DESTINO, { recursive: true })
const p = carregarPrototipo()

function mulberry32(semente) {
  return () => {
    semente |= 0
    semente = (semente + 0x6d2b79f5) | 0
    let t = Math.imul(semente ^ (semente >>> 15), 1 | semente)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rnd = mulberry32(20261205)
const entre = (a, b) => a + rnd() * (b - a)
const sorteio = (lista) => lista[Math.floor(rnd() * lista.length)]
const chance = (p) => rnd() < p
const r3 = (x) => Math.round(x * 1000) / 1000

const PALAVRAS = ['então', 'a', 'máquina', 'corta', 'o', 'material', 'com', 'precisão', 'né', 'tipo', 'aqui', 'vamos', 'ver', 'como', 'funciona', 'isso', 'peça', 'eixo', 'ferramenta', 'velocidade']
const FINAIS = ['', '', '', '', '', ',', ',', '.', '.', '?', '!', ':', '…', ';', '."', '.”', "?'"]

/** Palavras no formato do ElevenLabs, começando em `t0` (tempo local ou T). */
function palavras(n, t0) {
  const out = []
  let t = t0
  let spk = 'speaker_0'
  for (let i = 0; i < n; i++) {
    const gap = chance(0.04) ? entre(1.6, 3.5) : chance(0.08) ? entre(0.7, 1.4) : entre(0.02, 0.3)
    t += gap
    if (chance(0.03)) spk = spk === 'speaker_0' ? 'speaker_1' : 'speaker_0'
    const dur = entre(0.12, 0.6)
    if (chance(0.06)) {
      out.push({ text: sorteio(['risos', '(tosse)', 'música']), start: r3(t), end: r3(t + dur), type: 'audio_event', speaker_id: spk })
    } else {
      const w = { text: sorteio(PALAVRAS) + sorteio(FINAIS), start: r3(t), end: r3(t + dur), type: 'word', speaker_id: chance(0.05) ? null : spk }
      if (chance(0.02)) w.end = null
      if (chance(0.01)) w.start = null
      out.push(w)
    }
    if (chance(0.5)) out.push({ text: ' ', start: r3(t + dur), end: r3(t + dur + 0.01), type: 'spacing' })
    t += dur
  }
  return out
}

// ---- segmentar ----
const casosSeg = []
for (let k = 0; k < 120; k++) {
  const words = palavras(Math.floor(entre(0, 220)), entre(0, 5))
  const ver = k % 6 === 5 ? 1 : 2
  casosSeg.push({ ver, words, saida: p.segmentar(structuredClone(words), ver) })
}
writeFileSync(new URL('segmentar.json', DESTINO), JSON.stringify(casosSeg))

// ---- fontes (partes) ----
function fontesAleatorias() {
  const n = sorteio([0, 1, 1, 2, 3])
  const fontes = []
  let off = 0
  for (let i = 0; i < n; i++) {
    const dur = r3(entre(20, 90))
    fontes.push({ off: r3(off), dur: chance(0.05) ? undefined : dur })
    off += dur + 2
  }
  // às vezes a ordem na linha de tempo não é a ordem dos arquivos
  if (n > 1 && chance(0.4)) {
    const offs = fontes.map((f) => f.off).reverse()
    fontes.forEach((f, i) => (f.off = offs[i]))
  }
  return fontes
}

const casosPartes = []
for (let k = 0; k < 150; k++) {
  const fontes = fontesAleatorias()
  const tempos = Array.from({ length: 12 }, () => r3(entre(-1, 300)))
  const ordem = fontes.map((_, i) => i).sort(() => rnd() - 0.5)
  p.definir({ fontes: structuredClone(fontes), vid: { dur: 123.4 } })
  const fonteDe = tempos.map((T) => p.fonteDe(T))
  const ordemPartes = p.ordemPartes()
  const fim = p.fimTotal()
  const gaps = tempos.map((a, i) => p.gapsEntre(Math.min(a, tempos[(i + 1) % 12]), Math.max(a, tempos[(i + 1) % 12])))
  const limites = [null, { parte: null }, ...fontes.map((_, i) => ({ parte: i })), { parte: 9 }].map((it) => {
    const L = p.limitesParte(it)
    return [L[0], L[1] === Infinity ? 'Infinity' : L[1]]
  })
  p.definir({ fontes: structuredClone(fontes) })
  p.recalcOffsets(ordem)
  const offsets = p.fontes.map((f) => f.off)
  casosPartes.push({ fontes, tempos, ordem, saida: { fonteDe, ordemPartes, fimTotal: fim, gapsEntre: gaps, limites, offsets } })
}
writeFileSync(new URL('partes.json', DESTINO), JSON.stringify(casosPartes))

// ---- trechos: keptGroups, calcRanges, src2ed, ed2src ----
function roteiro(fontes) {
  const itens = []
  const partes = fontes.length ? fontes.map((_, i) => i) : [null]
  for (const parte of partes) {
    const base = parte == null ? 0 : fontes[parte].off
    const words = palavras(Math.floor(entre(5, 120)), base + entre(0, 2))
    const segs = p.segmentar(words)
    if (chance(0.3)) itens.push({ type: 'band' })
    let prevFim = base
    for (const s of segs) {
      if (s.start - prevFim > 1.5 && chance(0.7)) {
        itens.push({ type: 'row', start: prevFim, end: s.start, cut: chance(0.8), parte, silencio: true })
      }
      const fala = {
        type: 'row', start: s.start, end: s.end, parte, cut: chance(0.2),
        words: chance(0.08) ? [] : s.words.map((w) => ({ ...w, cut: chance(0.12) })),
      }
      if (chance(0.15)) fala.padIniF = Math.floor(entre(1, 12))
      if (chance(0.15)) fala.padFimF = Math.floor(entre(1, 12))
      if (chance(0.1)) fala.quebra = true
      if (chance(0.03)) fala.start = null
      itens.push(fala)
      if (chance(0.1)) itens.push({ type: 'band' })
      prevFim = s.end
    }
  }
  // a ordem do roteiro nem sempre é a ordem do tempo (calcRanges ordena)
  if (chance(0.3)) itens.reverse()
  return itens
}

const casosTrechos = []
for (let k = 0; k < 120; k++) {
  const fontes = fontesAleatorias()
  const items = roteiro(fontes)
  const fps = sorteio([29.97, 29.97, 25, 30, 23.976, 59.94, undefined])
  p.definir({ fontes: structuredClone(fontes), vid: fps ? { fps } : null, items: structuredClone(items) })
  const grupos = items.map((it) => (it.type === 'row' ? p.keptGroups(it) : null))
  const durs = items.map((it) => (it.type === 'row' ? p.rowKeepDur(it) : null))
  p.calcRanges()
  const ranges = structuredClone(p.ranges)
  const edDur = p.edDur
  const fim = ranges.length ? ranges[ranges.length - 1].e : 10
  const tempos = Array.from({ length: 25 }, () => r3(entre(-1, fim + 2)))
  const tEd = Array.from({ length: 25 }, () => r3(entre(-1, edDur + 2)))
  casosTrechos.push({
    fps, fontes, items,
    saida: {
      grupos, durs, ranges, edDur,
      tempos, src2ed: tempos.map((t) => p.src2ed(t)),
      emRange: tempos.map((t) => { const r = p.emRange(t); return r ? ranges.findIndex((x) => x.s === r.s) : -1 }),
      tEd, ed2src: tEd.map((x) => p.ed2src(x)),
    },
  })
}
writeFileSync(new URL('trechos.json', DESTINO), JSON.stringify(casosTrechos))

// ---- montar: transcrição (trechos de todas as partes) + decupagem da IA → roteiro ----
// (sorteado depois dos outros para não mudar os gabaritos anteriores)
const MOTIVOS = ['tomada descartada', 'repetição', 'fora do conteúdo', 'vício', 'começo falso']
const AVISOS = ['Cortar "assim," do início.', 'Corte o "né" do fim.', 'cortar "tipo" no meio.', 'Fala um pouco rápida.', 'Ótima explicação!', '  "Cortar" a palavra repetida.']
const casosMontar = []
for (let k = 0; k < 70; k++) {
  const fontes = fontesAleatorias()
  const partes = fontes.length ? fontes.map((_, i) => i) : [null]
  const segs = []
  for (const parte of partes) {
    const base = parte == null ? 0 : fontes[parte].off
    // às vezes a fala começa logo (sem pausa) e às vezes depois de uma pausa longa
    const words = palavras(Math.floor(entre(0, 50)), base + (chance(0.5) ? entre(0, 1) : entre(1.4, 4)))
    for (const s of p.segmentar(words)) segs.push({ ...s, parte: parte == null && chance(0.5) ? undefined : parte })
  }
  segs.forEach((s, i) => (s.id = i))
  let res = null
  if (chance(0.8)) {
    const ids = segs.map((s) => s.id)
    res = {
      titulo: chance(0.7) ? sorteio(['Introdução ao torno', 'Aula 3', '']) : '',
      blocos: ids.filter(() => chance(0.15)).map((id, i) => ({ nome: `Bloco ${i + 1}`, primeiro_trecho: id })),
      cortes: ids.filter(() => chance(0.2)).map((id) => ({ trecho: id, motivo: sorteio(MOTIVOS) })),
      avisos: ids.filter(() => chance(0.15)).map((id) => ({ trecho: id, texto: sorteio(AVISOS) })),
      sugestoes: ids.filter(() => chance(0.1)).map((id) => ({ trecho: id, tipo: sorteio(['broll', 'caixa', 'lettering']), texto: 'texto\nlinha 2', termo_busca_en: chance(0.5) ? 'lathe' : '' })),
    }
    if (chance(0.5)) res.comparacao = [{ tipo: 'faltou', trecho: 0, roteiro: 'x', gravado: '', explicacao: 'y' }]
    if (chance(0.5)) res._roteiro = sorteio(['', 'Roteiro do vídeo'])
    // trecho repetido em dois cortes/avisos: vale o último (Map)
    if (ids.length && chance(0.2)) res.cortes.push({ trecho: ids[0], motivo: 'repetição' })
  }
  const blocosAuto = chance(0.75)
  p.definir({ fontes: structuredClone(fontes), items: [], blocosAuto, vinTitle: '' })
  p.montar(structuredClone(segs), structuredClone(res))
  casosMontar.push({ fontes, segs, res, blocosAuto, saida: { items: structuredClone(p.items), titulo: p.vinTitle, comparacao: p.comparacao, roteiroUsado: p.roteiroUsado } })
}
writeFileSync(new URL('montar.json', DESTINO), JSON.stringify(casosMontar))

console.log(`gabaritos: segmentar ${casosSeg.length}, partes ${casosPartes.length}, trechos ${casosTrechos.length}, montar ${casosMontar.length}`)
