// Gera src/core/__gabaritos__/validacao.json rodando as funções ORIGINAIS da Validação do protótipo
// (normTok, acharTrecho, avaliarComparacao) e da legenda do preview (moLegLinhas, moLegMontar), em casos aleatórios
// com semente fixa. Uso: node scripts/gerar-gabaritos-validacao.mjs
import { writeFileSync } from 'node:fs'
import { carregarValidacao } from './prototipo.mjs'

const DESTINO = new URL('../src/core/__gabaritos__/validacao.json', import.meta.url)
const p = carregarValidacao()

function mulberry32(semente) {
  return () => {
    semente |= 0
    semente = (semente + 0x6d2b79f5) | 0
    let t = Math.imul(semente ^ (semente >>> 15), 1 | semente)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rnd = mulberry32(20261207)
const entre = (a, b) => a + rnd() * (b - a)
const inteiro = (a, b) => Math.floor(entre(a, b))
const sorteio = (lista) => lista[Math.floor(rnd() * lista.length)]
const chance = (q) => rnd() < q
const r3 = (x) => Math.round(x * 1000) / 1000

const PALAVRAS = ['Então', 'a', 'máquina', 'corta', 'o', 'material', 'com', 'precisão', 'né', 'tipo', 'aqui', 'vamos', 'ver',
  'ÁGUA', 'pressão', '220V', 'é', 'é,', 'Segurança', 'três', 'etapas', 'disjuntor', 'circuito', 'proteção', 'São', 'Paulo']
const FINAIS = ['', '', '', '', ',', '.', '.', '?', '!', '…', ';', ':']

/** Roteiro: blocos e falas (algumas cortadas, algumas sem palavras, metades de quebra com o mesmo sid). */
function roteiro() {
  const itens = [{ type: 'band', name: 'Início' }]
  let t = entre(0, 3)
  const n = inteiro(1, 14)
  for (let sid = 0; sid < n; sid++) {
    if (chance(0.2)) itens.push({ type: 'band', name: 'Bloco ' + sid })
    const partes = chance(0.15) ? 2 : 1
    for (let q = 0; q < partes; q++) {
      const nw = chance(0.06) ? 0 : inteiro(1, 34)
      const words = []
      for (let k = 0; k < nw; k++) {
        t += chance(0.05) ? entre(0.8, 2.5) : entre(0.02, 0.3)
        const d = entre(0.1, 0.6)
        words.push({ t: sorteio(PALAVRAS) + sorteio(FINAIS), s: r3(t), e: r3(t + d), cut: chance(0.18) })
        t += d
      }
      const it = { type: 'row', sid, cut: chance(0.15), el: true }
      if (nw) {
        it.words = words
        it.start = words[0].s
        it.end = words[nw - 1].e
        it.t = words.map((w) => w.t).join(' ')
      } else {
        it.t = '[pausa]'
        if (chance(0.5)) {
          it.start = r3(t)
          it.end = r3(t + 1)
          t += 1
        }
      }
      if (chance(0.1)) it.el = undefined // fala fora da tela: a legenda ignora
      itens.push(it)
    }
  }
  return itens
}

/** Trecho "gravado" que a IA apontaria: cópia exata, com pontuação/maiúsculas trocadas, parecida, ou sem relação. */
function gravadoDe(it) {
  const ws = it.words || []
  if (!ws.length || chance(0.15)) return Array.from({ length: inteiro(0, 6) }, () => sorteio(PALAVRAS)).join(' ')
  const a = inteiro(0, ws.length)
  const L = Math.min(ws.length - a, inteiro(1, 16))
  let sel = ws.slice(a, a + L).map((w) => w.t)
  const r = rnd()
  if (r < 0.3) sel = sel.map((w) => w.toUpperCase().replace(/[.,!?]/g, ''))
  else if (r < 0.55) sel = sel.map((w) => (chance(0.3) ? sorteio(PALAVRAS) : w))
  else if (r < 0.65) sel = sel.reverse()
  return chance(0.1) ? '  ' + sel.join('   ') + ' ' : sel.join(' ')
}

const casos = []
for (let c = 0; c < 80; c++) {
  const items = roteiro()
  const falas = items.filter((x) => x.type === 'row')
  const sids = [...new Set(falas.map((x) => x.sid))]
  const comparacao = []
  const nc = inteiro(0, 12)
  for (let k = 0; k < nc; k++) {
    const tipo = sorteio(['faltou', 'diverge', 'diverge', 'a_mais'])
    const trecho = chance(0.12) ? sorteio([-1, 999]) : sids.length ? sorteio(sids) : -1
    const alvo = falas.find((x) => x.sid === trecho)
    comparacao.push({
      tipo, trecho,
      roteiro: tipo === 'a_mais' ? '' : 'Texto do roteiro ' + k,
      gravado: tipo === 'faltou' ? '' : alvo ? gravadoDe(alvo) : 'sem fala',
      explicacao: 'Explicação ' + k,
    })
  }
  const comp = chance(0.08) ? null : comparacao
  p.definir({ items, comparacao: comp })
  const avaliado = p.avaliarComparacao().map((x) => ({ k: comparacao.indexOf(x.c), row: items.indexOf(x.row), st: x.st, idx: x.idx === undefined ? 'ausente' : x.idx }))
  // também acharTrecho isolado, em textos variados
  const achados = falas.slice(0, 6).map((it) => {
    const txt = gravadoDe(it)
    return { fala: items.indexOf(it), txt, r: p.acharTrecho(it, txt) }
  })
  const legenda = p.moLegMontar().map((b) => ({ s: b.s, e: b.e, l: b.l }))
  casos.push({ items, comparacao: comp, avaliado, achados, legenda })
}

const linhas = []
for (let k = 0; k < 60; k++) {
  const ws = Array.from({ length: inteiro(1, 14) }, () => sorteio(PALAVRAS) + (chance(0.3) ? sorteio(FINAIS) : ''))
  linhas.push({ ws, l: p.moLegLinhas(ws) })
}
const toks = ['Ação!', 'São Paulo', '220V', 'é,', '"aspas"', 'Über', 'çÇãÃ', '—', '', '12,5%'].map((s) => ({ s, r: p.normTok(s) }))

writeFileSync(DESTINO, JSON.stringify({ casos, linhas, toks }))
console.log('validacao.json:', casos.length, 'casos,', casos.reduce((a, c) => a + c.avaliado.length, 0), 'apontamentos,',
  casos.reduce((a, c) => a + c.avaliado.filter((x) => x.st === 'resolvida').length, 0), 'resolvidos,',
  casos.reduce((a, c) => a + c.avaliado.filter((x) => Array.isArray(x.idx)).length, 0), 'com palavras achadas,',
  casos.reduce((a, c) => a + c.legenda.length, 0), 'blocos de legenda')
