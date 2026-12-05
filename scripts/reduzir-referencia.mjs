// Gera src/xml/referencia_premiere.xml: o XML de referência do Premiere (Prototipo/Videos_CT/video_01.xml)
// só com o que o gerador usa: o esqueleto da sequência (formato, faixas e atributos), os clipes-modelo,
// os arquivos-modelo e uma transição Cross Dissolve. Sai sem filtros de cor (Lumetri).
// Uso: node scripts/reduzir-referencia.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { DOMParser, XMLSerializer } from '@xmldom/xmldom'

const ORIGEM = new URL('../Prototipo/Videos_CT/video_01.xml', import.meta.url)
const DESTINO = new URL('../src/xml/referencia_premiere.xml', import.meta.url)

// clipes-modelo do gerador + clipitem-1, que traz a descrição completa do file-1 (câmera)
const MANTER = new Set(['clipitem-1', 'clipitem-2', 'clipitem-117', 'clipitem-135', 'clipitem-21', 'clipitem-24'])

const doc = new DOMParser().parseFromString(readFileSync(ORIGEM, 'utf8'), 'text/xml')
const elementos = (el, ...nomes) => Array.from(el.childNodes).filter((n) => n.nodeType === 1 && (!nomes.length || nomes.includes(n.tagName)))
const texto = (el) => el?.textContent ?? ''

function limparEspacos(n) {
  for (let c = n.firstChild; c; ) {
    const prox = c.nextSibling
    if (c.nodeType === 3 && !/\S/.test(c.nodeValue)) n.removeChild(c)
    else if (c.nodeType === 1) limparEspacos(c)
    c = prox
  }
}
limparEspacos(doc)

const seq = elementos(doc.documentElement, 'sequence')[0]
const media = elementos(seq, 'media')[0]
let temDissolve = false
for (const tipo of ['video', 'audio']) {
  for (const track of elementos(elementos(media, tipo)[0], 'track')) {
    for (const c of elementos(track, 'clipitem', 'transitionitem', 'generatoritem')) {
      const efeito = texto(elementos(elementos(c, 'effect')[0] ?? c, 'effectid')[0])
      const fica =
        (c.tagName === 'clipitem' && MANTER.has(c.getAttribute('id'))) ||
        (tipo === 'video' && c.tagName === 'transitionitem' && efeito === 'Cross Dissolve' && !temDissolve)
      if (c.tagName === 'transitionitem' && fica) temDissolve = true
      if (!fica) track.removeChild(c)
    }
  }
}
for (const mk of elementos(seq, 'marker')) seq.removeChild(mk)
// filtros de cor: o app não aplica correção de cor
for (const f of Array.from(doc.getElementsByTagName('filter'))) {
  const id = texto(elementos(elementos(f, 'effect')[0] ?? f, 'effectid')[0])
  if (id === 'Lumetri') f.parentNode.removeChild(f)
}

// nomes e caminhos do projeto de onde a referência saiu: o gerador sobrescreve todos, mas não vão para o app
const GENERICO = { 'C6489.MP4': 'camera.mp4', 'Ilustra_01.jpeg': 'imagem.jpeg', 'minivideo_01.mp4': 'insert.mp4', 'lose-51465.mp3': 'audio.mp3' }
for (const n of Array.from(doc.getElementsByTagName('name'))) {
  if (GENERICO[n.textContent]) n.textContent = GENERICO[n.textContent]
}
for (const p of Array.from(doc.getElementsByTagName('pathurl'))) {
  const arq = decodeURIComponent(p.textContent.split('/').pop())
  p.textContent = `file://localhost/C%3a/modelo/${GENERICO[arq] ?? 'arquivo'}`
}
elementos(seq, 'name')[0].textContent = 'modelo'

const xml = new XMLSerializer().serializeToString(doc)
for (const proibido of [/gabri/i, /senai/i, /videos_ct/i, /cowork/i]) {
  if (proibido.test(xml)) throw new Error(`a referência ainda tem ${proibido}`)
}
writeFileSync(DESTINO, xml, 'utf8')
console.log(`referencia_premiere.xml: ${(xml.length / 1024).toFixed(0)} KB (original ${(readFileSync(ORIGEM).length / 1024).toFixed(0)} KB)`)
