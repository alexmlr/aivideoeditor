import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { AcaoSem, IDS_ACAO } from './AcoesSem'
import type { CenaDados } from './cenaDados'
import { COMO } from './cenas'
import { CENA_ENVIO, CENA_PROJETOS, FALAS_SEM, semMascote } from './cenasSem'
import { DICAS } from './dicas'
import { EXEMPLO_TIPO, exemploDe } from './exemplos'
import { ABAS } from './escolhasIA'
import { ImagemPorta, IDS_PORTA } from './ImagensPorta'
import { IDS_IMAGEM } from './ImagensSem'
import { quadrosDe } from './movimento'

/** O tom de uma cor "#rrggbb", de 0 a 360 (null = branco, preto ou cinza). */
const tom = (cor: string): number | null => {
  const [r, g, b] = (cor.length === 4 ? cor.slice(1).split('').map((c) => c + c) : cor.slice(1).match(/../g)!).map((x) => parseInt(x, 16) / 255)
  const [max, d] = [Math.max(r, g, b), Math.max(r, g, b) - Math.min(r, g, b)]
  return d < 0.03 ? null : (60 * (max === r ? (g - b) / d : max === g ? 2 + (b - r) / d : 4 + (r - g) / d) + 360) % 360
}
/** (Zivo IA é o nome da IA, e fica) */
const temZivo = (t: string) => /zivo/i.test(t.replace(/Zivo IA/g, ''))
const textos = (c: CenaDados) => c.pecas.flatMap((p) => [p.txt, p.de.txt, ...Object.values(p.em ?? {}).map((e) => e.txt)]).filter((t): t is string => !!t)
const mundos = (c: CenaDados) => c.pecas.flatMap((p) => [p.de.mundo, ...Object.values(p.em ?? {}).map((e) => e.mundo)]).filter((m) => !!m)
const soltas: [string, CenaDados][] = [['envio', CENA_ENVIO], ['projetos', CENA_PROJETOS]]
const dosDois: [string, CenaDados][] = [
  ...Object.entries(COMO).map(([k, c]) => [k, c.cena] as [string, CenaDados]),
  ...ABAS.map((a) => [a.id, exemploDe(a.id).cena] as [string, CenaDados]),
  ...Object.entries(EXEMPLO_TIPO).map(([k, x]) => [k, x.cena] as [string, CenaDados]),
]

describe('explicações sem o mascote', () => {
  it('toda dica tem a cena dela, sem o Zivo e sem ninguém falando em primeira pessoa', () => {
    expect([...IDS_ACAO].sort()).toEqual(Object.keys(DICAS).sort())
    for (const k of IDS_ACAO) {
      const fala = FALAS_SEM[k] ?? semMascote(DICAS[k].fala)
      // (desenhar já confere se todo movimento está bem escrito)
      expect(temZivo(renderToStaticMarkup(createElement(AcaoSem, { k }))), k).toBe(false)
      expect(temZivo(fala), k).toBe(false)
      expect(/\beu\b|\bminhas\b|^me /i.test(fala), k + ': ' + fala).toBe(false)
      expect(fala.length, k).toBeLessThanOrEqual(100)
    }
  })
  it('no Upload as imagens são paradas, sem o Zivo, e cada cartão tem também a versão pequena', () => {
    for (const [k, c] of soltas) expect(c.quadros, k).toHaveLength(1)
    expect(IDS_PORTA).toEqual(['tudo', 'modelo'])
    for (const k of IDS_PORTA) {
      const html = renderToStaticMarkup(createElement(ImagemPorta, { k }))
      expect(temZivo(html), k).toBe(false)
      expect(html, k).toContain('chimg parada')
      expect(html, k).toContain('class="mini"')
    }
  })
  it('os dois cartões da Zivo IA se explicam sem nenhuma palavra e só nos tons de roxo', () => {
    for (const k of IDS_PORTA) {
      const html = renderToStaticMarkup(createElement(ImagemPorta, { k }))
      expect(html, k).not.toContain('<text')
      expect(html.replace(/<[^>]*>/g, '').trim(), k).toBe('')
      for (const cor of html.match(/#[\da-f]{6}\b|#[\da-f]{3}\b/gi) ?? []) {
        const t = tom(cor)
        expect(t === null || (t >= 235 && t <= 285), k + ': ' + cor).toBe(true)
      }
    }
  })
  it('o movimento escrito curto vira os quadros do navegador', () => {
    const q = quadrosDe('10 o0 y8 b|20 o1 y0', 5)
    expect(q.map((x) => x.offset)).toEqual([0, 0.15, 0.25, 1])
    expect(q[0]).toMatchObject({ opacity: 0, transform: 'translate(0px,8px) rotate(0deg) skewX(0deg) scale(1,1)' })
    expect(q[3]).toMatchObject({ opacity: 1, transform: 'translate(0px,0px) rotate(0deg) skewX(0deg) scale(1,1)' })
    expect(() => quadrosDe('0 z3')).toThrow()
    expect(() => quadrosDe('20 x1|10 x0')).toThrow()
  })
  it('em nenhuma cena sobra o nome dele, e toda imagem tem a versão sem ele', () => {
    for (const [k, c] of [...soltas, ...dosDois]) {
      for (const t of textos(c)) expect(temZivo(semMascote(t)), k + ': ' + t).toBe(false)
      for (const m of mundos(c)) expect(IDS_IMAGEM, k).toContain(m)
    }
    for (const c of Object.values(COMO)) for (const f of c.falas) expect(/\beu\b/i.test(semMascote(f)), f).toBe(false)
  })
  it('nada muda num quadro que não existe', () => {
    for (const [k, c] of soltas) {
      for (const p of c.pecas) for (const q of Object.keys(p.em ?? {})) expect(+q, k).toBeLessThanOrEqual(c.quadros.length)
      for (const [q, m] of Object.entries(c.mouse ?? {})) {
        expect(+q, k).toBeLessThan(c.quadros.length)
        for (const v of [m.x, m.y]) expect(v >= 0 && v <= 100, k).toBe(true)
      }
    }
  })
})
