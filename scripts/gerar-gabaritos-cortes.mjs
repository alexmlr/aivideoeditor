// Gera src/core/__gabaritos__/cortes.json rodando as funções ORIGINAIS da etapa Cortes do protótipo
// (setWord, quebrarFala, juntarFalas, aplicarOrdem, removidoEntre, inicioFala) em casos aleatórios (semente fixa).
// Uso: node scripts/gerar-gabaritos-cortes.mjs
import { writeFileSync } from 'node:fs'
import { carregarCortes, carregarPrototipo } from './prototipo.mjs'

const DESTINO = new URL('../src/core/__gabaritos__/cortes.json', import.meta.url)
const p = carregarCortes()
const base = carregarPrototipo()

function mulberry32(semente) {
  return () => {
    semente |= 0
    semente = (semente + 0x6d2b79f5) | 0
    let t = Math.imul(semente ^ (semente >>> 15), 1 | semente)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rnd = mulberry32(20261206)
const entre = (a, b) => a + rnd() * (b - a)
const inteiro = (a, b) => Math.floor(entre(a, b))
const sorteio = (lista) => lista[Math.floor(rnd() * lista.length)]
const chance = (q) => rnd() < q
const r3 = (x) => Math.round(x * 1000) / 1000

const PALAVRAS = ['então', 'a', 'máquina', 'corta', 'o', 'material', 'com', 'precisão', 'né', 'tipo', 'aqui', 'vamos', 'ver']
const FINAIS = ['', '', '', '', ',', '.', '.', '?', '!', '…', ';']

function palavras(n, t0) {
  const out = []
  let t = t0
  for (let i = 0; i < n; i++) {
    t += chance(0.05) ? entre(1.6, 3) : entre(0.02, 0.4)
    const dur = entre(0.12, 0.6)
    out.push({ text: sorteio(PALAVRAS) + sorteio(FINAIS), start: r3(t), end: r3(t + dur), type: 'word', speaker_id: 'speaker_0' })
    t += dur
  }
  return out
}

function fontesAleatorias(n) {
  const fontes = []
  let off = 0
  for (let i = 0; i < n; i++) {
    const dur = r3(entre(20, 60))
    fontes.push({ off: r3(off), dur })
    off += dur + 2
  }
  return fontes
}

/** Roteiro parecido com o do montar: bloco de abertura, falas com palavras, pausas cortadas, blocos no meio. */
function roteiro(fontes) {
  const itens = [{ type: 'band', name: 'Início', alvo: null }]
  const partes = fontes.length ? fontes.map((_, i) => i) : [null]
  let sid = 0
  for (const parte of partes) {
    const ini = parte == null ? 0 : fontes[parte].off
    let prevFim = ini
    for (const s of base.segmentar(palavras(inteiro(5, 60), ini + entre(0, 2)))) {
      if (s.start - prevFim > 1.5) itens.push({ type: 'row', t: '[ pausa ]', d: s.start - prevFim, start: prevFim, end: s.start, cut: true, silencio: true, parte, tag: ['silêncio', 'danger'], v: { kind: 'ap' } })
      if (chance(0.12)) itens.push({ type: 'band', name: 'Bloco ' + sid, alvo: null })
      const fala = {
        type: 'row', t: s.text, d: Math.max(0.1, s.end - s.start), sid: sid++, parte, start: s.start, end: s.end, cut: chance(0.1),
        v: { kind: 'ap' }, words: s.words.map((w) => ({ t: w.t, s: w.s, e: w.e, cut: chance(0.08) })),
      }
      if (chance(0.15)) fala.tag = ['vício', 'danger']
      if (chance(0.2)) fala.padIniF = sorteio([-6, 3, 6, 15])
      if (chance(0.2)) fala.padFimF = sorteio([-3, 3, 9, 30])
      if (chance(0.1)) fala.v = { kind: 'up', ini: s.start, fim: s.end }
      itens.push(fala)
      prevFim = s.end
    }
  }
  return itens
}

const elFalso = () => ({ classList: { add() {}, remove() {}, toggle() {} }, querySelector: () => null, querySelectorAll: () => [] })
/** Estado do roteiro sem o que é da tela (el, vcEl, sel) nem das sugestões removidas (sug); tag null = sem tag. */
const limpo = (items) =>
  items.map((it) => {
    const { el: _e, vcEl: _v, sel: _s, sug: _g, ...r } = it
    if (r.tag === null) delete r.tag
    return structuredClone(r)
  })
const linhas = (items) => items.map((it, i) => (it.type === 'row' ? i : -1)).filter((i) => i >= 0)

const casos = []
for (let k = 0; k < 60; k++) {
  const fontes = fontesAleatorias(sorteio([0, 1, 1, 2, 3]))
  const items = roteiro(fontes)
  const fps = sorteio([29.97, 25, undefined])
  const inicial = limpo(items)
  p.definir({ fontes: structuredClone(fontes), vid: fps ? { fps } : null, items })
  const ops = []
  for (let n = 0; n < 25; n++) {
    p.items.forEach((it) => { if (it.type === 'row' && !it.el) it.el = elFalso() })
    const rows = linhas(p.items)
    const tipo = sorteio(['w', 'w', 'w', 'w', 'q', 'q', 'j'])
    // juntar: quase sempre uma fala que veio de uma quebra
    const quebradas = rows.filter((x) => p.items[x].quebra)
    const i = tipo === 'j' && quebradas.length && chance(0.85) ? sorteio(quebradas) : sorteio(rows)
    const it = p.items[i]
    if (tipo === 'w' && it.words && it.words.length) {
      // como na tela: arrastar sobre várias palavras com o mesmo modo (cortar ou devolver)
      const wi = inteiro(0, it.words.length)
      const v = !it.words[wi].cut
      const ate = Math.min(it.words.length - 1, wi + inteiro(0, 4))
      const ws = []
      for (let x = wi; x <= ate; x++) { ws.push(x); p.setWord(it, x, v) }
      ops.push({ op: 'w', i, ws, v })
    } else if (tipo === 'q' && it.words && !it.cut) {
      const wi = inteiro(-1, it.words.length + 1)
      p.quebrarFala(it, wi)
      ops.push({ op: 'q', i, wi })
    } else if (tipo === 'j') {
      // "Juntar com a fala de cima": a fala de cima mais próxima, do mesmo trecho
      let a = -1
      for (let j = i - 1; j >= 0; j--) if (p.items[j].type === 'row') { a = j; break }
      if (a < 0 || p.items[a].sid !== it.sid || !it.words || !p.items[a].words) continue
      p.juntarFalas(p.items[a], it)
      ops.push({ op: 'j', a, i })
    } else continue
    // o estado inteiro depois de algumas edições (o final é comparado sempre)
    if (ops.length % 6 === 0) ops[ops.length - 1].depois = limpo(p.items)
  }
  // removidoEntre e inicioFala no estado final
  p.calcRanges()
  const ranges = structuredClone(p.ranges)
  const fim = ranges.length ? ranges[ranges.length - 1].e : 30
  const janelas = Array.from({ length: 10 }, () => { const a = r3(entre(-1, fim)); return [a, r3(a + entre(0, 8))] })
  const removidos = janelas.map(([a, b]) => p.removidoEntre(a, b))
  const inicios = p.items.map((it) => (it.type === 'row' ? p.inicioFala(it) : null))
  const final = limpo(p.items)
  // nova ordem das partes
  let ordem = null, ordemSaida = null
  if (fontes.length > 1) {
    ordem = fontes.map((_, i) => i).sort(() => rnd() - 0.5)
    p.aplicarOrdem(ordem)
    ordemSaida = { fontes: p.fontes.map((f) => f.off), items: limpo(p.items) }
  }
  casos.push({ fontes, fps, inicial, ops, final, ranges, janelas, removidos, inicios, ordem, ordemSaida })
}
writeFileSync(DESTINO, JSON.stringify(casos))
console.log(`gabaritos dos cortes: ${casos.length} casos, ${casos.reduce((a, c) => a + c.ops.length, 0)} edições`)
