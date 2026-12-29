// Vídeo de teste (só administradores): guarda no navegador (IndexedDB) um vídeo já transcrito e decupado, com os
// arquivos, para testar as etapas seguintes sem pagar transcrição e decupagem de novo.
// É uma ferramenta explícita de teste, não um cache: nada é reaproveitado sozinho; o envio normal continua refazendo
// tudo. Fica só neste navegador (o vídeo nunca vai para o servidor) e há um vídeo de teste por formato (horizontal e vertical).
import { montar, type Decupagem } from '../core/montar'
import type { Trecho } from '../core/tipos'
import { enqPadrao } from './enquadramento'
import { souAdmin } from './quemVe'
import { iniciarCopiaLeve, lerComAndamento, novoIdFonte } from './processar'
import { outrosLugares, semSalvar } from './projetos'
import { comIds, ehVertical, useEditor, type Enquadramento, type FonteVideo } from './store'
import type { Idioma, Motor, Transcricao } from './transcricao'

const BANCO = 'ed-video-teste'
const TABELA = 'teste'
/** A chave de antes, de quando havia um vídeo de teste só: passa para o espaço do formato dele na primeira leitura. */
const CHAVE_ANTIGA = 'atual'

export type FormatoTeste = 'horizontal' | 'vertical'
export const FORMATOS_TESTE: FormatoTeste[] = ['horizontal', 'vertical']

/** O formato do vídeo aberto agora (o mesmo critério do resto do editor). */
export const formatoAtual = (): FormatoTeste => (ehVertical(useEditor.getState().fontes) ? 'vertical' : 'horizontal')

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

const ler = (f: FormatoTeste | typeof CHAVE_ANTIGA) => pedido<VideoTeste | undefined>('readonly', (t) => t.get(f))

// um projeto feito a partir de um vídeo de teste reabre com o arquivo que já está aqui, sem pedir para mostrar onde ele está
async function oArquivo(p: { name: string; size: number }): Promise<File | null> {
  if (!souAdmin()) return null
  for (const f of FORMATOS_TESTE) {
    const parte = (await ler(f).catch(() => undefined))?.partes?.find((x) => x.size === p.size && x.name === p.name)
    if (parte) return parte.file
  }
  return null
}
outrosLugares.add(oArquivo)
import.meta.hot?.dispose(() => outrosLugares.delete(oArquivo))

let migrado = false
/** Move o vídeo de teste da chave antiga para o espaço do formato dele (se esse espaço estiver vazio). */
async function migrar() {
  if (migrado) return
  migrado = true
  const v = await ler(CHAVE_ANTIGA).catch(() => undefined)
  if (!v) return
  const f: FormatoTeste = ehVertical(v.partes as FonteVideo[]) ? 'vertical' : 'horizontal'
  if (!(await ler(f).catch(() => undefined))) await pedido('readwrite', (t) => t.put(v, f))
  await pedido('readwrite', (t) => t.delete(CHAVE_ANTIGA))
}

/** O que está salvo em cada formato (sem abrir os arquivos). */
export async function resumosVideoTeste(): Promise<Record<FormatoTeste, ResumoVideoTeste | null>> {
  await migrar().catch(() => {})
  const [horizontal, vertical] = await Promise.all(FORMATOS_TESTE.map(resumo))
  return { horizontal, vertical }
}

async function resumo(f: FormatoTeste): Promise<ResumoVideoTeste | null> {
  const v = await ler(f).catch(() => undefined)
  if (!v || v.versao !== 1 || !v.partes?.length) return null
  return {
    nome: v.partes.length > 1 ? `${v.partes[0].name} + ${v.partes.length - 1}` : v.partes[0].name,
    partes: v.partes.length,
    tamanho: v.partes.reduce((a, p) => a + p.size, 0),
    salvoEm: v.salvoEm,
  }
}

/** Salva o vídeo aberto (já processado) como vídeo de teste do formato dele, no lugar do anterior desse formato. */
export async function salvarVideoTeste(f: FormatoTeste): Promise<void> {
  const s = useEditor.getState()
  if (!s.pronto || !s.segs || !s.fontes.length) throw new Error('Processe o vídeo antes de salvar.')
  if (formatoAtual() !== f) throw new Error('O vídeo aberto é ' + formatoAtual() + '.')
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
  await pedido('readwrite', (t) => t.put(v, f))
}

export async function apagarVideoTeste(f: FormatoTeste): Promise<void> {
  await pedido('readwrite', (t) => t.delete(f))
}

/** Abre o vídeo de teste como se tivesse acabado de ser processado (pronto para os cortes). */
export async function usarVideoTeste(f: FormatoTeste): Promise<void> {
  const v = await ler(f)
  if (!v || v.versao !== 1 || !v.partes?.length) throw new Error('Nenhum vídeo de teste ' + f + ' salvo neste navegador.')
  useEditor.getState().limpar()
  // (abrir para testar não enche a lista de projetos: só vira um quando a pessoa edita)
  await semSalvar(() => porVideoTeste(v, f))
}
async function porVideoTeste(v: VideoTeste, f: FormatoTeste): Promise<void> {
  const ED = useEditor.getState
  const tk = ED().token
  // como num envio normal, o vídeo abre em 100% e centralizado, mesmo que tenha sido salvo com outro enquadramento
  const fontes: FonteVideo[] = v.partes.map((p) => ({ ...p, id: novoIdFonte(), enq: enqPadrao() }))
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
  // (com o andamento na barra e na linha do tempo, como num envio normal)
  if (!(await lerComAndamento(fontes, tk, (f, r) => ED().atualizarFonte(f.id, { url: r.url, ok: r.ok, thumb: r.thumb })))) return
  for (const f of ED().fontes) if (!f.ok) iniciarCopiaLeve(f, tk)
  const m = montar(v.segs, v.decupagem, { blocosAuto: ED().blocosAuto, fontes: ED().fontes })
  const msgs = [...v.msgs]
  msgs[3] = (msgs[3] || 'pronto') + ' · vídeo de teste ' + f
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
