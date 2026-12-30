// Quanto o editor ocupa neste navegador (Configurações → Armazenamento).
import { carregarPool, usePool } from './pool'
import { carregarProjetos, useProjetos } from './projetos'

export interface Parte {
  id: 'projetos' | 'midias' | 'sons' | 'outros'
  n: string
  /** Quantos. */
  qt: number
  bytes: number
}
export interface Espaco {
  partes: Parte[]
  total: number
  /** Quanto o navegador deixa usar. */
  cota: number
  /** O navegador não apaga nada sozinho, nem com o disco cheio. */
  protegido: boolean
}

/** O tamanho de um valor guardado no banco: o que pesa são os arquivos e os sons dentro dele. */
export function pesoDe(v: unknown): number {
  if (v == null) return 0
  if (typeof v === 'string') return v.length
  if (typeof v !== 'object') return 8
  if (v instanceof Blob) return v.size
  if (v instanceof ArrayBuffer) return v.byteLength
  if (ArrayBuffer.isView(v)) return v.byteLength
  if (Array.isArray(v)) return v.reduce((a: number, x) => a + pesoDe(x), 0)
  return Object.values(v).reduce((a: number, x) => a + pesoDe(x), 0)
}

/** Soma uma tabela inteira, um valor de cada vez. Banco que ainda não existe não é criado. */
async function somar(banco: string, tabela: string): Promise<{ qt: number; bytes: number }> {
  const nada = { qt: 0, bytes: 0 }
  try {
    if (!(await indexedDB.databases()).some((b) => b.name === banco)) return nada
    const db = await new Promise<IDBDatabase>((ok, falhou) => {
      const r = indexedDB.open(banco)
      r.onsuccess = () => ok(r.result)
      r.onerror = () => falhou(r.error)
    })
    try {
      return await new Promise((ok, falhou) => {
        const soma = { qt: 0, bytes: 0 }
        const r = db.transaction(tabela).objectStore(tabela).openCursor()
        r.onerror = () => falhou(r.error)
        r.onsuccess = () => {
          const c = r.result
          if (!c) return ok(soma)
          soma.qt++
          soma.bytes += pesoDe(c.value)
          c.continue()
        }
      })
    } finally {
      db.close()
    }
  } catch {
    return nada
  }
}

export async function medirEspaco(): Promise<Espaco> {
  const [e, protegido, sons] = await Promise.all([navigator.storage?.estimate?.() ?? {}, navigator.storage?.persisted?.() ?? false, somar('ed-sons', 'sons'), carregarProjetos(), carregarPool()])
  const { lista } = useProjetos.getState()
  const { midias } = usePool.getState()
  const partes: Parte[] = [
    { id: 'projetos', n: 'Projetos salvos', qt: lista.length, bytes: lista.reduce((a, r) => a + r.tamanho, 0) },
    { id: 'midias', n: 'Minhas mídias', qt: midias.length, bytes: midias.reduce((a, m) => a + m.tamanho, 0) },
    { id: 'sons', n: 'Meus sons', ...sons },
  ]
  const contado = partes.reduce((a, p) => a + p.bytes, 0)
  const total = Math.max(e.usage ?? 0, contado)
  return { partes: [...partes, { id: 'outros', n: 'Outros', qt: 0, bytes: total - contado }], total, cota: e.quota ?? 0, protegido }
}

/** Pede ao navegador para não apagar nada sozinho. Ele responde na hora, sem perguntar à pessoa; pode recusar num site pouco usado. */
export const proteger = async () => (await navigator.storage?.persist?.()) ?? false
