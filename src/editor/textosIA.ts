// As chamadas à função "textos-ia", que atende as legendas, os títulos, os cortes e a dublagem. Só sobe o texto das falas. Os pedidos
// longos vão em lotes, poucos ao mesmo tempo; se um falhar, os seguintes não saem, e vale o que já chegou.
import { somarCustoIA } from './consumo'
import { andamento, chamarIA } from './funcaoIA'
import { useGerar } from './geracaoIA'

export async function pedirTexto<T>(dados: { acao: string; falas: object[]; pedido: string; antes?: string; depois?: string }): Promise<T> {
  const j = (await (await chamarIA('textos-ia', dados)).json()) as T & { custo?: number }
  somarCustoIA(j.custo)
  return j
}
/** Uns poucos pedidos ao mesmo tempo. */
export const JUNTOS = 4
/** Faz os pedidos e junta o andamento deles num só. `segundos` = quanto cada um costuma levar. */
export async function emFila<T, R>(lista: T[], segundos: (x: T) => number, aoMudar: (pct: number) => void, fazer: (x: T) => Promise<R>, juntos = JUNTOS): Promise<{ rs: R[]; erro: string }> {
  const pcts = lista.map(() => 0)
  const andou = (i: number, p: number) => {
    pcts[i] = p
    aoMudar(pcts.reduce((a, b) => a + b, 0) / lista.length)
  }
  const rs: R[] = []
  let erro = ''
  let k = 0
  const um = async () => {
    while (k < lista.length && !erro) {
      const i = k++
      const parar = andamento(segundos(lista[i]), (p) => andou(i, p))
      try {
        rs.push(await fazer(lista[i]))
        andou(i, 1)
      } catch (e) {
        erro ||= (e as Error).message || 'A Zivo IA não respondeu.'
      } finally {
        parar()
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(juntos, lista.length) }, um))
  return { rs, erro }
}
export const letras = (l: { t: string }[]) => l.reduce((a, x) => a + x.t.length, 0)
/** O que a pessoa contou do vídeo ajuda em todas. */
export const sobreVideo = () => {
  const s = useGerar.getState().sobre.trim()
  return s ? 'O que o criador contou sobre o vídeo: ' + s : ''
}
export const juntar = (...ls: (string | false)[]) => ls.filter(Boolean).join('\n')
export const plural = (n: number, um: string, varios: string) => n + ' ' + (n === 1 ? um : varios)
