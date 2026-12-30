// A letra dos textos traduzidos: a do template quando ela tem aquela escrita; se não, a parecida dela.
import { describe, expect, it } from 'vitest'
import { IDIOMAS } from './legendasIdiomas'
import { MO_FONTES, TODAS_FONTES, altoDaLinha, fonteMo, fonteNo } from './fontesMo'

const FRASE: Record<string, string> = {
  pl: 'Zażółć gęślą jaźń', tr: 'Şimdi değiş', cs: 'Příliš žluťoučký kůň', ro: 'Știre și țară', hu: 'Árvíztűrő tükörfúrógép', vi: 'Tiếng Việt đẹp', ru: 'Привет, мир', uk: 'Їжак і ґанок', el: 'Γειά σου κόσμε',
  hi: 'नमस्ते दुनिया', th: 'สวัสดีชาวโลก', he: 'שלום עולם', ar: 'مرحبا بالعالم', ja: 'こんにちは世界', zh: '你好世界', ko: '안녕하세요 세계',
}

describe('a letra em cada idioma', () => {
  it('sem tradução, ou só com as letras do português, a do template fica', () => {
    for (const f of MO_FONTES) {
      expect(fonteNo(f.id, 700, undefined, FRASE.ja)).toEqual({ id: f.id, peso: 700 })
      for (const { id } of IDIOMAS) expect(fonteNo(f.id, 400, id, 'Información útil: 85% “más”…')).toEqual({ id: f.id, peso: 400 })
    }
  })
  it('todas as fontes dos templates têm uma que existe, em todas as escritas', () => {
    const ids = new Set(TODAS_FONTES.map((f) => f.id))
    for (const [idioma, t] of Object.entries(FRASE)) for (const f of MO_FONTES) expect(ids.has(fonteNo(f.id, 700, idioma, t).id), f.id + ' em ' + idioma).toBe(true)
  })
  it('a que já tem a escrita não é trocada', () => {
    expect(fonteNo('montserrat', 800, 'ru', FRASE.ru)).toEqual({ id: 'montserrat', peso: 800 })
    expect(fonteNo('poppins', 600, 'hi', FRASE.hi).id).toBe('poppins')
    expect(fonteNo('dela', 400, 'ja', FRASE.ja).id).toBe('dela')
  })
  it('a parecida é do mesmo jeito dela, e a que só tem um peso, grossa, continua grossa', () => {
    expect(fonteNo('inter', 500, 'ar', FRASE.ar)).toEqual({ id: 'cairo', peso: 500 })
    expect(fonteNo('playfair', 700, 'ar', FRASE.ar)).toEqual({ id: 'amiri', peso: 700 })
    expect(fonteNo('jetbrains', 400, 'ja', FRASE.ja).id).toBe('notojp')
    expect(fonteNo('anton', 400, 'zh', FRASE.zh)).toEqual({ id: 'notosc', peso: 900 })
    // as estreitas continuam estreitas onde dá
    expect(fonteMo(fonteNo('bebas', 400, 'ru', FRASE.ru).id).id).toBe('sofiaxc')
  })
  it('nenhuma linha fica mais baixa do que a de sempre', () => {
    expect(altoDaLinha(undefined)).toBe(1)
    for (const { id } of IDIOMAS) expect(altoDaLinha(id), id).toBeGreaterThanOrEqual(1)
  })
})
