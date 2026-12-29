// O banco dos projetos salvos, neste navegador (IndexedDB "ed-projetos"). Nada disto vai para o servidor.
//   resumos:  um por projeto, leve: é o que a lista mostra.
//   dados:    a edição (falas, cortes, mídias, motions, ajustes), sem nada pesado dentro.
//   arquivos: o que é pesado (o som extraído, a transcrição, a voz da IA, as imagens). Cada coisa é gravada uma vez só, com a chave
//             "projeto|coisa", e por isso salvar de novo é rápido.
// O vídeo gravado nunca é copiado para cá: do arquivo fica só o caminho que o navegador deixa guardar (projetosDados.ts).
import type { DadosProjeto, ResumoProjeto } from './projetosDados'

const RESUMOS = 'resumos'
const DADOS = 'dados'
const ARQUIVOS = 'arquivos'
const TABELAS = [RESUMOS, DADOS, ARQUIVOS]

let banco: Promise<IDBDatabase> | null = null
function abrir(): Promise<IDBDatabase> {
  return (banco ??= new Promise((ok, falhou) => {
    const r = indexedDB.open('ed-projetos', 1)
    r.onupgradeneeded = () => {
      r.result.createObjectStore(RESUMOS, { keyPath: 'id' })
      r.result.createObjectStore(DADOS)
      r.result.createObjectStore(ARQUIVOS)
    }
    r.onsuccess = () => {
      // uma versão nova do app em outra aba não espera por esta
      r.result.onversionchange = () => {
        r.result.close()
        banco = null
      }
      ok(r.result)
    }
    r.onerror = () => {
      banco = null
      falhou(r.error)
    }
  }))
}

const semEspaco = (e: DOMException | null) =>
  e?.name === 'QuotaExceededError' ? new Error('Falta espaço no disco para salvar o projeto. Apague um projeto antigo ou libere espaço.') : (e ?? new Error('A gravação foi cancelada.'))

/** Tudo de uma vez ou nada: se a gravação parar no meio, o que já estava salvo continua inteiro. */
async function transacao<T>(tabelas: string[], modo: IDBTransactionMode, fazer: (t: (nome: string) => IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const t = (await abrir()).transaction(tabelas, modo)
  const r = fazer((nome) => t.objectStore(nome))
  return new Promise((ok, falhou) => {
    t.oncomplete = () => ok(r ? r.result : undefined)
    t.onerror = t.onabort = () => falhou(semEspaco(t.error))
  })
}

/** Tudo o que é de um projeto em "arquivos". */
const doProjeto = (id: string) => IDBKeyRange.bound(id + '|', id + '|\uffff')

/** Os projetos salvos, do mexido por último ao mais antigo. */
export const listarResumos = async (): Promise<ResumoProjeto[]> =>
  ((await transacao<ResumoProjeto[]>([RESUMOS], 'readonly', (t) => t(RESUMOS).getAll())) ?? []).sort((a, b) => b.mudou - a.mudou)

/** Um deles, como está guardado agora (undefined = não está mais: outra aba apagou, ou os dados do site foram limpos). */
export const lerResumo = (id: string) => transacao<ResumoProjeto | undefined>([RESUMOS], 'readonly', (t) => t(RESUMOS).get(id))

export const lerDados = (id: string) => transacao<DadosProjeto | undefined>([DADOS], 'readonly', (t) => t(DADOS).get(id))

/** O que é pesado, pelas chaves pedidas (as que não existem mais ficam de fora). */
export async function lerPesos(id: string, chaves: string[]): Promise<Map<string, unknown>> {
  const out = new Map<string, unknown>()
  if (chaves.length)
    await transacao([ARQUIVOS], 'readonly', (t) => {
      for (const c of chaves) {
        const r = t(ARQUIVOS).get(id + '|' + c)
        r.onsuccess = () => r.result !== undefined && out.set(c, r.result)
      }
    })
  return out
}

/** Grava a edição e o que ainda não estava guardado dela. */
export const gravarProjeto = (resumo: ResumoProjeto, dados: DadosProjeto, novos: [string, unknown][]) =>
  transacao(TABELAS, 'readwrite', (t) => {
    for (const [c, v] of novos) t(ARQUIVOS).put(v, resumo.id + '|' + c)
    t(DADOS).put(dados, resumo.id)
    t(RESUMOS).put(resumo)
  })

/** Só o nome, sem tocar na edição. */
export async function gravarResumo(resumo: ResumoProjeto) {
  await transacao([RESUMOS], 'readwrite', (t) => t(RESUMOS).put(resumo))
}

export const apagarDoBanco = (id: string) =>
  transacao(TABELAS, 'readwrite', (t) => {
    t(ARQUIVOS).delete(doProjeto(id))
    t(DADOS).delete(id)
    t(RESUMOS).delete(id)
  })

/** Tira o que a edição não usa mais (uma imagem trocada, uma voz refeita). */
export async function soltarPesos(id: string, emUso: Set<string>) {
  const todas = (await transacao<IDBValidKey[]>([ARQUIVOS], 'readonly', (t) => t(ARQUIVOS).getAllKeys(doProjeto(id)))) ?? []
  const sobra = todas.filter((k) => !emUso.has(String(k).slice(id.length + 1)))
  if (sobra.length)
    await transacao([ARQUIVOS], 'readwrite', (t) => {
      for (const k of sobra) t(ARQUIVOS).delete(k)
    })
}
