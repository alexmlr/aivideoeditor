// Gera src/core/__gabaritos__/plano.json rodando o exportar() ORIGINAL do protótipo (com motionsParaPlano) em casos
// aleatórios com semente fixa: vídeo em 1 ou 2 partes, falas cortadas, inserts (enviados, do banco baixados ou não,
// YouTube baixado ou não) e motions com e sem som. Uso: node scripts/gerar-gabaritos-plano.mjs
import { writeFileSync } from 'node:fs'
import { carregarExportacao } from './prototipo.mjs'

const DESTINO = new URL('../src/core/__gabaritos__/plano.json', import.meta.url)
const p = carregarExportacao()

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
const copia = (x) => JSON.parse(JSON.stringify(x))

const PALAVRAS = ['Então', 'a', 'máquina', 'corta', 'o', 'material', 'com', 'precisão', 'aqui', 'vamos', 'ver', 'pressão', '85%',
  'Segurança', 'três', 'etapas', 'disjuntor', 'circuito', 'proteção', 'você', '"luvas"', '(óculos)', 'porta', 'que']
const NOMES = ['aula.mp4', 'Gravação 01.MOV', 'parte_2.mp4', 'vídeo (final).mkv', 'cena#3.webm']
const TPLS = ['let', 'cx', 'tt', 'nb', 'ls', 'nc', 'en', 'hl', 'co', 'pb', 'vs', 'et', 'qt', 'ck', 'al', 'qz', 'tw']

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
      const nw = chance(0.08) ? 0 : inteiro(1, 16)
      const words = []
      for (let w = 0; w < nw; w++) {
        t += entre(0.02, 0.4)
        const d = entre(0.1, 0.6)
        words.push({ t: sorteio(PALAVRAS), s: r3(t), e: r3(t + d), cut: chance(0.15) })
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
      const tipo = sorteio(['ap', 'ap', 'stock', 'up', 'yt'])
      it.v = { kind: tipo }
      if (tipo === 'up') {
        Object.assign(it.v, { name: sorteio(['foto.jpg', 'clipe.mp4', 'tela (2).png']), size: inteiro(1000, 9e6), isVideo: chance(0.6) })
        if (chance(0.8)) Object.assign(it.v, { w: sorteio([1280, 1920, 3840, 1080]), h: sorteio([720, 1080, 2160, 1920]) })
        if (it.v.isVideo && chance(0.8)) it.v.dur = r3(entre(0.5, 12))
      } else if (tipo === 'stock') {
        it.v.q = 'termo ' + k
        if (chance(0.85)) {
          it.v.hits = Array.from({ length: inteiro(1, 4) }, (_, n) => ({ id: 1000 + k * 10 + n, pageURL: 'https://pixabay.com/videos/' + n, videos: { large: chance(0.7) ? { url: 'https://cdn/l' + n + '.mp4' } : {}, medium: { url: 'https://cdn/m' + n + '.mp4' } } }))
          it.v.idx = inteiro(0, 5)
          if (chance(0.5)) {
            const h = it.v.hits[it.v.idx % it.v.hits.length]
            it.v.arquivo = { id: chance(0.9) ? h.id : 1, nome: 'pixabay_' + h.id + '_termo.mp4', tamanho: inteiro(1e5, 9e7), largura: 1920, altura: 1080, duracao: chance(0.8) ? r3(entre(1, 20)) : 0 }
          }
        } else it.v.hits = chance(0.5) ? [] : null
      } else if (tipo === 'yt') {
        it.v.q = 'busca ' + k
        if (chance(0.85)) {
          it.v.hits = Array.from({ length: inteiro(1, 4) }, (_, n) => ({ id: 'yt' + k + n, titulo: 'Título ' + n, canal: 'Canal ' + n }))
          it.v.idx = inteiro(0, 5)
          const h = it.v.hits[it.v.idx % it.v.hits.length]
          if (chance(0.5)) it.v.ini0 = { [h.id]: r3(entre(0, 300)) }
          if (chance(0.5)) {
            const ch = h.id + ':' + Math.round(((it.v.ini0 && it.v.ini0[h.id]) || 0) * 10)
            it.v.arquivo = { id: chance(0.9) ? ch : 'x', nome: 'youtube_' + h.id + '.mp4', tamanho: inteiro(1e5, 9e7), largura: 1280, altura: 720, duracao: r3(entre(1, 20)) }
          }
        }
      }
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
    const f = { name: sorteio(NOMES), size: inteiro(1e6, 4e9), off, dur: r3(t - off + 1) }
    if (chance(0.85)) Object.assign(f, sorteio([{ w: 1920, h: 1080 }, { w: 3840, h: 2160 }, { w: 1080, h: 1920 }, { w: 1280, h: 720 }]))
    if (chance(0.6)) f.enq = { z: r3(entre(1, 2)), ox: entre(-0.2, 0.2), oy: entre(-0.2, 0.2) }
    if (chance(0.5)) f.assin = 'abc' + pi
    fontes.push(f)
    off = r3(t + 1 + 2)
  }
  return { fontes, items, vid: { name: 'v.mp4', fps: sorteio([25, 29.97, 30, 60]) } }
}

const casos = []
for (let c = 0; c < 150; c++) {
  const cen = cenario()
  // motions: alguns renderizados (com .mov da versão atual), outros com .mov velho (chave diferente) ou sem .mov
  const falas = cen.items.filter((it) => it.type === 'row' && it.words)
  const motions = []
  for (let k = 0; k < inteiro(0, 6) && falas.length; k++) {
    const it = sorteio(falas)
    const tpl = sorteio(TPLS)
    const m = { id: 'm' + k, tpl, campos: { titulo: 'T ' + k, texto: 'linha 1\nlinha 2', pos: 'esq' }, srcT: it.words[0].s, dur: r3(entre(0.5, 8)) }
    if (chance(0.3)) m.xf = { x: 10, y: 20, s: 0.8 }
    if (chance(0.2)) m.som = false
    if (chance(0.85)) {
      m._arq = { nome: tpl + '_' + k + '.mov', tamanho: inteiro(1e5, 5e7), caminho: 'C:/Motion/' + tpl + '_' + k + '.mov' }
      motions.push({ m, ok: chance(0.9), som: chance(0.7) })
    } else motions.push({ m, ok: false, som: false })
  }
  const moSomOn = chance(0.8)
  const moList = motions.map(({ m, ok, som }) => {
    const x = copia(m)
    if (x._arq) x._arq.chave = ok ? p.moChave(x) : 'velha'
    if (som) x._som = { nome: x.tpl + '_som.wav', caminho: 'C:/Motion/' + x.tpl + '_som.wav', tamanho: 1234, duracao: r3(entre(1, 3)) }
    return x
  })
  p.definir({ fontes: copia(cen.fontes), vid: cen.vid, items: copia(cen.items), moList, moSomOn })
  p.exportar()
  const plano = p.plano
  casos.push({
    ...cen,
    moList,
    moSomOn,
    mensagem: plano ? null : p.mensagem,
    plano: plano && {
      nome: plano.nome, inicioConteudo: plano.inicioConteudo, camera: plano.camera, cameras: plano.cameras, cortes: plano.cortes, broll: plano.broll,
      brollDissolveQuadros: plano.brollDissolveQuadros, motions: plano.motions,
      pendentes: plano.plataforma.brollPixabayPendentes, creditosYoutube: plano.plataforma.creditosYoutube,
    },
  })
}

writeFileSync(DESTINO, JSON.stringify(casos))
const ok = casos.filter((c) => c.plano)
console.log('plano.json:', casos.length, 'casos,', ok.length, 'com plano,', ok.reduce((a, c) => a + c.plano.broll.length, 0), 'inserts,',
  ok.reduce((a, c) => a + c.plano.pendentes.length, 0), 'pendentes,', ok.reduce((a, c) => a + c.plano.motions.length, 0), 'motions,',
  ok.reduce((a, c) => a + c.plano.motions.filter((m) => m.som).length, 0), 'com som')
