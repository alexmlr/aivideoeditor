// A lista de ferramentas da conexão: nomes que todos os programas aceitam e um esquema que diz o que cada campo é.
import { describe, expect, it } from 'vitest'
import { FERRAMENTAS, INSTRUCOES } from './ponte'

type No = { type?: string; description?: string; properties?: Record<string, No>; required?: string[]; items?: No; additionalProperties?: unknown }
/** Todos os campos, com o caminho deles. */
function campos(n: No, onde: string): [string, No][] {
  return [...Object.entries(n.properties ?? {}).flatMap(([k, x]): [string, No][] => [[onde + '.' + k, x], ...campos(x, onde + '.' + k)]), ...(n.items ? campos(n.items, onde + '[]') : [])]
}

describe('as ferramentas da conexão', () => {
  it('têm nomes únicos, curtos e sem acento', () => {
    const nomes = FERRAMENTAS.map((f) => f.nome)
    expect(new Set(nomes).size).toBe(nomes.length)
    for (const n of nomes) expect(n).toMatch(/^[a-z][a-z_]{2,40}$/)
  })
  it('dizem o que fazem e o que é cada campo', () => {
    for (const f of FERRAMENTAS) {
      expect(f.titulo.length, f.nome).toBeGreaterThan(3)
      expect(f.descricao, f.nome).toMatch(/\.$/)
      expect(f.entrada.type).toBe('object')
      expect(f.entrada.additionalProperties).toBe(false)
      for (const [onde, x] of campos(f.entrada as No, f.nome)) {
        expect(x.type, onde).toBeTruthy()
        expect(x.description, onde).toBeTruthy()
      }
    }
  })
  it('só pedem como obrigatório o que existe', () => {
    const conferir = (n: No, onde: string) => {
      for (const k of n.required ?? []) expect(Object.keys(n.properties ?? {}), onde).toContain(k)
      for (const [k, x] of Object.entries(n.properties ?? {})) conferir(x, onde + '.' + k)
      if (n.items) conferir(n.items, onde + '[]')
    }
    for (const f of FERRAMENTAS) conferir(f.entrada as No, f.nome)
  })
  it('as citadas nos textos existem', () => {
    const nomes = new Set(FERRAMENTAS.map((f) => f.nome))
    const txt = INSTRUCOES + JSON.stringify(FERRAMENTAS)
    for (const [n] of txt.matchAll(/\b(ver|ler|cortar|corrigir|mover|mudar|criar|tirar|usar|inserir|guardar|ir)_[a-z_]+\b/g)) expect(nomes, n).toContain(n)
  })
})
