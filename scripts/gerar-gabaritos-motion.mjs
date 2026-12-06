// Gera src/core/__gabaritos__/motion.json rodando as funções ORIGINAIS da etapa Motion do protótipo (motion.js):
// campos a partir da fala, template automático, trecho citado pela IA, sugestões por regras, aplicação das respostas
// da IA (falas marcadas e roteiro inteiro, com e sem resposta) e as alças da faixa. Casos aleatórios com semente fixa.
// Uso: node scripts/gerar-gabaritos-motion.mjs
import { writeFileSync } from 'node:fs'
import { carregarMotion } from './prototipo.mjs'

const DESTINO = new URL('../src/core/__gabaritos__/motion.json', import.meta.url)
const p = carregarMotion()

function mulberry32(semente) {
  return () => {
    semente |= 0
    semente = (semente + 0x6d2b79f5) | 0
    let t = Math.imul(semente ^ (semente >>> 15), 1 | semente)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rnd = mulberry32(20261210)
const entre = (a, b) => a + rnd() * (b - a)
const inteiro = (a, b) => Math.floor(entre(a, b))
const sorteio = (lista) => lista[Math.floor(rnd() * lista.length)]
const chance = (q) => rnd() < q
const r3 = (x) => Math.round(x * 1000) / 1000
const copia = (x) => JSON.parse(JSON.stringify(x))

const TPLS = ['let', 'cx', 'tt', 'nb', 'ls', 'nc', 'en', 'hl', 'co', 'pb', 'vs', 'et', 'qt', 'ck', 'al', 'qz', 'tw']
const PALAVRAS = ['Então', 'a', 'máquina', 'corta', 'o', 'material', 'com', 'precisão', 'né', 'aqui', 'vamos', 'ver', 'e', 'mas',
  'ÁGUA', 'pressão', '220V', 'é', 'de', 'para', 'Segurança', 'três', 'etapas', 'disjuntor', 'circuito', 'proteção', 'você',
  '"luvas"', '(óculos)', 'porta', 'que', '85%', '12,5', 'cuidado', 'nunca', 'atenção', 'metade', 'por', 'cento', 'obrigado',
  'tchau', 'enquanto', 'já', 'porém', 'mil', 'dez', 'perigo', '3', 'antes', 'depois']
const FINAIS = ['', '', '', '', '', ',', ',', '.', '?', '!', '…', ';', ':']
const BLOCOS = ['Introdução', 'Segurança', ' Montagem ', '', 'Teste final', 'Conclusão']

function cenario() {
  const nPartes = chance(0.25) ? 2 : 1
  const fontes = []
  const items = chance(0.85) ? [{ type: 'band', name: sorteio(BLOCOS) }] : []
  let off = 0
  for (let pi = 0; pi < nPartes; pi++) {
    let t = off + entre(0, 2)
    const n = inteiro(1, 10)
    for (let k = 0; k < n; k++) {
      if (chance(0.18)) items.push({ type: 'band', name: sorteio(BLOCOS) })
      const nw = chance(0.06) ? 0 : inteiro(1, 22)
      const words = []
      for (let w = 0; w < nw; w++) {
        t += entre(0.02, 0.4)
        const d = entre(0.1, 0.6)
        words.push({ t: sorteio(PALAVRAS) + sorteio(FINAIS), s: r3(t), e: r3(t + d), cut: chance(0.12) })
        t += d
      }
      const it = { type: 'row', parte: nPartes > 1 ? pi : null, cut: chance(0.1), padIniF: chance(0.2) ? inteiro(-15, 30) : 0, padFimF: chance(0.2) ? inteiro(-15, 30) : 0 }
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
      items.push(it)
      t += chance(0.2) ? entre(1.6, 4) : entre(0.05, 0.5)
    }
    fontes.push({ off, dur: r3(t - off + 1) })
    off = r3(t + 1 + 2)
  }
  items.forEach((it, i) => (it.uid = i + 1))
  return { fontes, items, vid: { fps: sorteio([25, 29.97, 30]) } }
}

/** O protótipo só olha as falas que estão na tela (it.el). */
const naTela = (items) => items.map((it) => (it.type === 'row' ? { ...it, el: {} } : it))

/** Texto qualquer (às vezes com palavras do roteiro) para os campos. */
function textoSolto() {
  const n = inteiro(0, 40)
  return Array.from({ length: n }, () => sorteio(PALAVRAS) + sorteio(FINAIS)).join(' ')
}

/** Resposta da IA para um motion: template válido ou não, campos às vezes vazios ou faltando. */
function respostaMotion(extra) {
  const r = { ...extra, template: chance(0.9) ? sorteio(TPLS) : 'xx' }
  for (const c of ['titulo', 'texto', 'rotulo', 'numero', 'legenda', 'itens', 'nome', 'cargo', 'subtitulo', 'destaque', 'rotulo2', 'texto2']) {
    if (chance(0.05)) continue
    r[c] = chance(0.3) ? '' : chance(0.5) ? ' ' + textoSolto().slice(0, 60) + ' ' : textoSolto().slice(0, 30)
  }
  return r
}

const uma = []
for (let k = 0; k < 300; k++) {
  const s = chance(0.1) ? sorteio(['', '  ', null, undefined, 'á', '"x"']) : textoSolto().slice(0, inteiro(0, 80))
  uma.push({ s: s ?? null, r: p.moUmaPalavra(s) })
}

const casos = []
for (let c = 0; c < 150; c++) {
  const cen = cenario()
  const tela = naTela(copia(cen.items))
  p.definir({ fontes: cen.fontes, vid: cen.vid, items: tela, moList: [] })
  p.calcRanges()
  const edDur = p.edDur
  const falasIdx = tela.map((it, i) => (it.type === 'row' ? i : -1)).filter((i) => i >= 0)
  const comPalavras = falasIdx.filter((i) => tela[i].words && tela[i].words.length)

  // campos padrão de cada template (na palavra wi)
  const padrao = []
  for (let k = 0; k < 4 && comPalavras.length; k++) {
    const i = sorteio(comPalavras)
    const wi = inteiro(0, tela[i].words.length)
    padrao.push({ i, wi, r: Object.fromEntries(TPLS.map((t) => [t, p.moCamposPadrao(t, tela[i], wi)])) })
  }
  // campos a partir de texto solto
  const novos = []
  for (let k = 0; k < 3 && falasIdx.length; k++) {
    const i = sorteio(falasIdx)
    const txt = textoSolto()
    novos.push({ i, txt, r: Object.fromEntries(TPLS.map((t) => [t, p.moCamposDeTexto(t, txt, tela[i])])) })
  }
  // palavras marcadas: info, template automático e campos do rascunho
  const marcas = []
  for (let k = 0; k < 5 && comPalavras.length; k++) {
    const i = sorteio(comPalavras)
    const nw = tela[i].words.length
    const a = inteiro(0, nw)
    const sel = []
    for (let w = a; w < Math.min(nw, a + inteiro(1, 14)); w++) sel.push(w)
    if (chance(0.2)) sel.push(inteiro(0, nw))
    const ped = { sel: new Set(sel), dur: chance(0.3) ? r3(entre(0.5, 8)) : null, tpl: 'auto' }
    const inf = p.moPedInfo(tela[i], ped)
    const tpl = inf ? p.moTplAuto(inf) : null
    marcas.push({
      i, sel, dur: ped.dur, inf: inf ? { ...inf } : null, tpl, pedDur: p.moPedDur(tela[i], ped),
      campos: inf ? p.moCamposDeTexto(tpl, inf.texto, tela[i]) : null,
    })
  }
  // trecho citado pela IA
  const trechos = []
  for (let k = 0; k < 4 && comPalavras.length; k++) {
    const i = sorteio(comPalavras)
    const ws = tela[i].words.filter((w) => !w.cut).map((w) => w.t)
    let tr
    const modo = inteiro(0, 5)
    if (modo === 0) tr = textoSolto().slice(0, 40)
    else if (modo === 1) tr = ''
    else {
      const a = inteiro(0, Math.max(1, ws.length))
      const pal = ws.slice(a, a + inteiro(1, 9))
      if (modo === 3 && pal.length > 2) pal[pal.length - 1] = 'trocada'
      if (modo === 4) pal.push('extra', 'mais')
      tr = pal.map((w) => (chance(0.3) ? w.toUpperCase() : w)).join(' ')
    }
    trechos.push({ i, tr, r: p.moAcharTrecho(tela[i], tr) })
  }
  // motions que já existem (às vezes vindos de sugestões)
  const lista = () => {
    const out = []
    const n = inteiro(0, 4)
    for (let k = 0; k < n && comPalavras.length; k++) {
      const i = sorteio(comPalavras)
      const w = sorteio(tela[i].words)
      const tpl = sorteio(TPLS)
      const m = { id: 'x' + k, tpl, campos: { texto: 'a' }, srcT: w.s, dur: r3(entre(1, 6)) }
      if (chance(0.3)) m.chave = tpl + ':' + Math.round(w.s * 100)
      out.push(m)
    }
    return out
  }
  const lst0 = lista()
  p.definir({ moList: copia(lst0) })
  const sugs = p.moCalcSugs().map((s) => ({ chave: s.chave, tpl: s.tpl, srcT: s.srcT, dur: s.dur, campos: s.campos, motivo: s.motivo }))
  const caso = { ...cen, edDur, padrao, novos, marcas, trechos, lst0, sugs, pedidos: [], autos: [], arrastes: [] }

  // "Gerar com a IA" com falas marcadas
  for (let k = 0; k < 2 && comPalavras.length; k++) {
    const its = naTela(copia(cen.items))
    p.definir({ items: its })
    p.calcRanges()
    const lstA = lista()
    const peds = []
    const usadas = new Set()
    for (let q = 0; q < inteiro(1, 5); q++) {
      const i = sorteio(falasIdx)
      if (usadas.has(i)) continue
      usadas.add(i)
      const nw = its[i].words ? its[i].words.length : 0
      const a = inteiro(0, Math.max(1, nw))
      const sel = []
      for (let w = a; w < Math.min(nw, a + inteiro(0, 10)); w++) sel.push(w)
      peds.push({ uid: its[i].uid, sel, dur: chance(0.3) ? r3(entre(0.5, 8)) : null, tpl: chance(0.3) ? sorteio(TPLS) : 'auto' })
    }
    let resposta = null
    if (chance(0.75)) resposta = { motions: peds.filter(() => chance(0.85)).map((_, q) => respostaMotion({ pedido: chance(0.9) ? q : 99 })) }
    if (resposta && chance(0.2)) resposta.motions.forEach((r, q) => (r.pedido = q))
    p.definir({
      moList: copia(lstA),
      resposta,
      peds: peds.map((x) => [its.find((it) => it.uid === x.uid), { sel: new Set(x.sel), dur: x.dur, tpl: x.tpl }]),
    })
    await p.moGerarIA()
    caso.pedidos.push({ lst: lstA, peds, resposta, enviado: p.enviado, novos: copia(p.moList.slice(lstA.length)) })
  }
  // "Gerar com a IA" sem nada marcado (roteiro inteiro)
  for (let k = 0; k < 2; k++) {
    const its = naTela(copia(cen.items))
    p.definir({ items: its })
    p.calcRanges()
    const lstA = lista()
    const nf = its.filter((it) => it.type === 'row' && !it.cut && it.start != null && it.words && it.words.some((w) => !w.cut)).length
    let resposta = null
    if (chance(0.75)) {
      resposta = { motions: [] }
      for (let q = 0; q < inteiro(0, 6); q++) {
        const f = chance(0.9) ? inteiro(0, Math.max(1, nf)) : nf + 2
        const its2 = its.filter((it) => it.type === 'row' && !it.cut && it.start != null && it.words && it.words.some((w) => !w.cut))
        const ws = its2[f] ? its2[f].words.filter((w) => !w.cut).map((w) => w.t) : []
        const a = inteiro(0, Math.max(1, ws.length))
        const tr = chance(0.8) ? ws.slice(a, a + inteiro(1, 8)).join(' ') : textoSolto().slice(0, 30)
        resposta.motions.push(respostaMotion({ fala: f, trecho: tr }))
      }
    }
    p.definir({ moList: copia(lstA), resposta })
    p.definir({ peds: [] })
    await p.moGerarIAAuto()
    caso.autos.push({ lst: lstA, resposta, enviado: p.enviado, novos: copia(p.moList.slice(lstA.length)) })
  }
  // alças da faixa
  for (let k = 0; k < 3 && comPalavras.length && edDur > 0; k++) {
    const i = sorteio(comPalavras)
    const w = sorteio(tela[i].words)
    const m = { id: 'a', tpl: sorteio(TPLS), campos: {}, srcT: w.s, dur: r3(entre(0.5, 12)) }
    const m0 = copia(m)
    const lado = sorteio(['e', 'd'])
    const x1 = entre(-50, 1050)
    p.definir({ items: naTela(copia(cen.items)) })
    p.calcRanges()
    p.arrastar(m, lado, x1)
    caso.arrastes.push({ m: m0, lado, t: Math.max(0, Math.min(edDur, (x1 / 1000) * edDur)), srcT: m.srcT, dur: m.dur })
  }
  casos.push(caso)
}

writeFileSync(DESTINO, JSON.stringify({ uma, casos }))
const soma = (f) => casos.reduce((a, c) => a + f(c), 0)
console.log('motion.json:', casos.length, 'casos,', soma((c) => c.marcas.length), 'marcas,', soma((c) => c.sugs.length), 'sugestões,',
  soma((c) => c.pedidos.reduce((a, x) => a + x.novos.length, 0)), 'motions de pedidos,', soma((c) => c.autos.reduce((a, x) => a + x.novos.length, 0)),
  'motions automáticos,', soma((c) => c.arrastes.length), 'arrastes')
