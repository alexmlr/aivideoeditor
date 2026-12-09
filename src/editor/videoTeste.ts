// Vídeo de teste (só administradores): guarda no navegador (IndexedDB) um vídeo já transcrito e decupado, com os
// arquivos, para testar as etapas seguintes sem pagar transcrição e decupagem de novo.
// É uma ferramenta explícita de teste, não um cache: nada é reaproveitado sozinho; o envio normal continua refazendo
// tudo. Fica só neste navegador (o vídeo nunca vai para o servidor) e há um vídeo de teste por vez.
import { montar, type Decupagem } from '../core/montar'
import type { Trecho } from '../core/tipos'
import { sondar } from '../media/ler'
import { iniciarCopiaLeve, novoIdFonte } from './processar'
import { comIds, useEditor, type Enquadramento, type FonteVideo } from './store'
import type { Idioma, Motor, Transcricao } from './transcricao'

const BANCO = 'ed-video-teste'
const TABELA = 'teste'
const CHAVE = 'atual'

interface ParteSalva {
  file: File
  name: string
  size: number
  off: number
  dur?: number
  w?: number
  h?: number
  fps?: number
  tr?: Transcricao | null
  assin?: string
  enq: Enquadramento
  enqOk?: Enquadramento
  enqT?: number
}

interface VideoTeste {
  versao: 1
  salvoEm: string
  partes: ParteSalva[]
  segs: Trecho[]
  decupagem: Decupagem | null
  idioma: Idioma
  falantes: number
  motor: Motor
  roteiro: string
  roteiroInfo: string
  decExemplo: boolean
  msgs: string[]
}

export interface ResumoVideoTeste {
  nome: string
  partes: number
  tamanho: number
  salvoEm: string
}

function abrir(): Promise<IDBDatabase> {
  return new Promise((ok, falhou) => {
    const r = indexedDB.open(BANCO, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(TABELA)
    r.onsuccess = () => ok(r.result)
    r.onerror = () => falhou(r.error)
  })
}

async function pedido<T>(modo: IDBTransactionMode, fazer: (t: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await abrir()
  try {
    return await new Promise<T>((ok, falhou) => {
      const tx = db.transaction(TABELA, modo)
      const r = fazer(tx.objectStore(TABELA))
      tx.oncomplete = () => ok(r.result as T)
      tx.onerror = () => falhou(tx.error)
      tx.onabort = () => falhou(tx.error || new Error('A gravação foi cancelada (falta espaço no disco?).'))
    })
  } finally {
    db.close()
  }
}

const ler = () => pedido<VideoTeste | undefined>('readonly', (t) => t.get(CHAVE))

/** O que está salvo (sem abrir os arquivos), ou null. */
export async function resumoVideoTeste(): Promise<ResumoVideoTeste | null> {
  const v = await ler().catch(() => undefined)
  if (!v || v.versao !== 1 || !v.partes?.length) return null
  return {
    nome: v.partes.length > 1 ? `${v.partes[0].name} + ${v.partes.length - 1}` : v.partes[0].name,
    partes: v.partes.length,
    tamanho: v.partes.reduce((a, p) => a + p.size, 0),
    salvoEm: v.salvoEm,
  }
}

/** Salva o vídeo aberto (já processado) como vídeo de teste, no lugar do anterior. */
export async function salvarVideoTeste(): Promise<void> {
  const s = useEditor.getState()
  if (!s.pronto || !s.segs || !s.fontes.length) throw new Error('Processe o vídeo antes de salvar.')
  const v: VideoTeste = {
    versao: 1,
    salvoEm: new Date().toISOString(),
    partes: s.fontes.map((f) => ({
      file: f.file,
      name: f.name,
      size: f.size,
      off: f.off,
      dur: f.dur,
      w: f.w,
      h: f.h,
      fps: f.fps,
      tr: f.tr,
      assin: f.assin,
      enq: f.enq,
      enqOk: f.enqOk,
      enqT: f.enqT,
    })),
    segs: s.segs,
    decupagem: s.decupagem,
    idioma: s.idioma,
    falantes: s.falantes,
    motor: s.motor,
    roteiro: s.roteiro,
    roteiroInfo: s.roteiroInfo,
    decExemplo: s.decExemplo,
    msgs: s.proc?.msgs ?? [],
  }
  await pedido('readwrite', (t) => t.put(v, CHAVE))
}

export async function apagarVideoTeste(): Promise<void> {
  await pedido('readwrite', (t) => t.delete(CHAVE))
}

/** Abre o vídeo de teste como se tivesse acabado de ser processado (pronto para os cortes). */
export async function usarVideoTeste(): Promise<void> {
  const v = await ler()
  if (!v || v.versao !== 1 || !v.partes?.length) throw new Error('Nenhum vídeo de teste salvo neste navegador.')
  const ED = useEditor.getState
  ED().limpar()
  const tk = ED().token
  const fontes: FonteVideo[] = v.partes.map((p) => ({ ...p, id: novoIdFonte() }))
  ED().set({
    fontes,
    fonteSel: fontes[0].id,
    idioma: v.idioma,
    falantes: v.falantes,
    motor: v.motor,
    roteiro: v.roteiro,
    roteiroInfo: v.roteiroInfo,
  })
  // o arquivo é aberto de novo no navegador (endereço, miniatura, se toca direto); a duração e o tamanho são os salvos
  for (const f of fontes) {
    const r = await sondar(f.file)
    if (tk !== ED().token) return
    ED().atualizarFonte(f.id, { url: r.url, ok: r.ok, thumb: r.thumb })
  }
  for (const f of ED().fontes) if (!f.ok) iniciarCopiaLeve(f, tk)
  const m = montar(v.segs, v.decupagem, { blocosAuto: ED().blocosAuto, fontes: ED().fontes })
  const msgs = [...v.msgs]
  msgs[3] = (msgs[3] || 'pronto') + ' · vídeo de teste'
  ED().set({
    segs: v.segs,
    decupagem: v.decupagem,
    items: comIds(m.items),
    titulo: m.titulo,
    comparacao: m.comparacao,
    roteiroUsado: m.roteiroUsado,
    decExemplo: v.decExemplo,
    proc: { estados: ['ok', 'ok', 'ok', 'ok'], pct: [100, 100, 100, 100], msgs },
    enviado: true,
    pronto: true,
  })
}
