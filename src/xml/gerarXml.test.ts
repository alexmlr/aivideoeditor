// Compara o gerador de XML portado com o gerador original (gerar_video_ct.ps1) nos gabaritos de
// src/xml/__gabaritos__ (gerados por scripts/gerar-gabaritos-xml.mjs). O XML precisa ser idêntico,
// elemento por elemento, atributo por atributo e texto por texto.
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { DOMParser } from '@xmldom/xmldom'
import { describe, expect, it } from 'vitest'
import { filho, filhos, limparEspacos, serializarXmeml, texto } from './dom'
import { gerarXml, type PlanoXml } from './gerarXml'

const raiz = new URL('../../', import.meta.url)
const ler = (rel: string) => readFileSync(new URL(rel, raiz), 'utf8')
const parse = (xml: string): Document => {
  const d = new DOMParser().parseFromString(xml, 'text/xml') as unknown as Document
  limparEspacos(d)
  return d
}

const REFERENCIA = ler('Prototipo/Videos_CT/video_01.xml')
const LUMETRI = ler('Prototipo/Videos_CT/scripts/lumetri_padrao.xml')
const casos: { nome: string; plano: PlanoXml & { semLumetri?: boolean } }[] = JSON.parse(ler('src/xml/__gabaritos__/planos.json'))

/** Forma canônica: uma linha por elemento (caminho, atributos em ordem alfabética, texto). */
function canonico(el: Element, rota = '', out: string[] = []): string[] {
  const aqui = `${rota}/${el.tagName}`
  const attrs = Array.from(el.attributes).map((a) => `${a.name}=${a.value}`).sort().join(' ')
  const els = filhos(el)
  out.push(`${aqui} [${attrs}]${els.length ? '' : ' = ' + JSON.stringify(el.textContent ?? '')}`)
  els.forEach((c, i) => canonico(c, `${aqui}[${i}]`, out))
  return out
}

describe('gerarXml × gerar_video_ct.ps1', () => {
  it('tem gabaritos', () => expect(casos.length).toBeGreaterThan(10))
  for (const { nome, plano } of casos) {
    it(nome, () => {
      const esperado = parse(gunzipSync(readFileSync(new URL(`src/xml/__gabaritos__/${nome}.xml.gz`, raiz))).toString('utf8'))
      const uuid = texto(filho(filho(esperado.documentElement, 'sequence')!, 'uuid'))
      const lumetri = plano.semLumetri ? null : parse(LUMETRI).documentElement
      const doc = gerarXml(plano, { doc: parse(REFERENCIA), lumetri }, uuid)
      const obtido = parse(serializarXmeml(doc)) // passa também pelo serializador
      const a = canonico(obtido.documentElement)
      const b = canonico(esperado.documentElement)
      const i = a.findIndex((l, k) => l !== b[k])
      if (i >= 0 || a.length !== b.length) {
        const k = i >= 0 ? i : Math.min(a.length, b.length)
        expect({ linha: k, obtido: a.slice(k, k + 3), esperado: b.slice(k, k + 3) }).toEqual(null)
      }
    })
  }
})
