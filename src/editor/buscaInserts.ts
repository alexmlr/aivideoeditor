// Inserts: buscas (pela função "inserts" do Supabase, que guarda as chaves) e as ações da célula VÍDEO do roteiro.
// O insert fica em it.v; as buscas assíncronas só gravam o resultado se o insert ainda for o mesmo (v.bid).
import { campoCamada, insRange, selRange, selTexto, termoBusca, textoMantido, buscarPixabay, TRANSICAO_PADRAO, type Efeito, type HitPixabay, type HitYoutube, type Transicao } from '../core/inserts'
import type { Fala, InsertFala } from '../core/tipos'
import { SUPABASE_CHAVE_PUBLICA, SUPABASE_URL, supabase } from '../lib/supabase'
import { sondar, temAudio } from '../media/ler'
import { projetoAtual, somarCustoIA } from './consumo'
import type { EdicaoImagem } from './edicaoImagem'
import { fmtDur } from './formato'
import { previaAtual } from './previa'
import { useEditor } from './store'
import { semMarcas } from './papel'
import { SemChave } from './transcricao'

/** Insert como a tela usa (os campos dependem do tipo). */
export interface Insert extends InsertFala {
  /** Nº da busca: resultados de uma busca antiga não sobrescrevem a nova. */
  bid?: number
  q?: string
  idx?: number
  alts?: string[] | null
  pt?: boolean
  cena?: string
  aviso?: string | null
  qUsada?: string | null
  preparando?: boolean
  loading?: boolean
  err?: string | null
  semChave?: boolean
  hits?: (HitPixabay | HitYoutube)[] | null
  semPt?: boolean
  /** YouTube: início do trecho em cada vídeo (por id). */
  ini0?: Record<string, number>
  // enviado do computador
  name?: string
  size?: number
  isVideo?: boolean
  thumb?: string | null
  url?: string
  file?: File
  t?: string
  dur?: number
  w?: number
  h?: number
  /** Vídeo: de onde a mídia começa a tocar, em segundos (a 2ª parte de um clipe cortado). Sem ele: do começo. */
  mi?: number
  /** Mídia do pool que originou o insert (id). */
  pool?: string
  /** Editar mídia: o arquivo original, o nome dele e os ajustes; "file" passa a ser a imagem (ou o vídeo) editada. */
  orig?: File
  origNome?: string
  /** Miniatura do original (vídeo: a do vídeo editado é outra). */
  origThumb?: string | null
  edicao?: EdicaoImagem
  /** Enquadramento da mídia no quadro (zoom e deslocamento, como o das partes do vídeo). */
  enq?: { z: number; ox: number; oy: number; c?: [number, number, number, number]; r?: number }
  /** Transição na entrada (e) e na saída (d) da mídia. Sem ela, corte seco. */
  tr?: { e?: Transicao; d?: Transicao }
  /** Opacidade (0 a 1). Sem ela: 100%. */
  op?: number
  /** Efeito durante a mídia (zoom lento). Sem ele: parada. */
  ef?: Efeito
  /** Áudio da mídia de vídeo ligado (sem o campo: mudo). Ao entrar, um vídeo com som já vem ligado. */
  aud?: boolean
  /** O vídeo não tem faixa de áudio (sem botão nem opções de áudio). */
  semAud?: boolean
  /** Volume do áudio da mídia (0 a 1). Sem ele: 100%. */
  vol?: number
}

async function chamar<T>(corpo: Record<string, unknown>): Promise<T> {
  const { data: sessao } = await supabase.auth.getSession()
  const token = sessao.session?.access_token
  if (!token) throw new Error('Entre na sua conta de novo.')
  const r = await fetch(SUPABASE_URL + '/functions/v1/inserts', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token, apikey: SUPABASE_CHAVE_PUBLICA },
    body: JSON.stringify({ ...corpo, ...projetoAtual() }),
  })
  const j = await r.json().catch(() => ({}))
  somarCustoIA(j.custo)
  if (!r.ok) {
    const msg = semMarcas(j.erro || 'A busca respondeu ' + r.status + '.')
    if (j.codigo === 'sem_chave') throw new SemChave(msg)
    throw new Error(msg)
  }
  return j as T
}

// ---------- estado ----------

const itemPorUid = (uid: number) => {
  const items = useEditor.getState().items
  const i = items.findIndex((x) => x.uid === uid)
  return { items, i, it: (i >= 0 ? items[i] : null) as Fala | null }
}

/** Troca o insert da fala (uid). Com `bid`, só se o insert atual ainda for o daquela busca. */
function mudarV(uid: number, fn: (v: Insert) => Insert | null, bid?: number, camada = 0): boolean {
  const { items, i, it } = itemPorUid(uid)
  if (!it || it.type !== 'row') return false
  const campo = campoCamada(camada)
  const v = (it[campo] || { kind: 'ap' }) as Insert
  if (bid != null && v.bid !== bid) return false
  const nv = fn(v)
  if (!nv) return false
  const out = items.slice()
  const n: Fala = { ...it, [campo]: nv }
  // camadas de cima: sem mídia, o campo some
  if (camada > 0 && nv.kind === 'ap') delete n[campo]
  out[i] = n
  useEditor.getState().setItems(out)
  return true
}

/** A mídia de um insert como está agora no estado (a prévia guarda a do último desenho, que pode estar atrasada). */
export function insertAtual(uid: number, camada = 0): Insert | null {
  const { it } = itemPorUid(uid)
  if (!it || it.type !== 'row') return null
  return (it[campoCamada(camada)] as Insert | undefined) || null
}

function mudarFala(uid: number, fn: (it: Fala) => Fala) {
  const { items, i, it } = itemPorUid(uid)
  if (!it) return
  const out = items.slice()
  out[i] = fn(it)
  useEditor.getState().setItems(out)
}

let proxBid = 1
export const novoBid = () => proxBid++
const trechoSel = (it: Fala) => {
  const rg = selRange(it)
  return { ini: rg ? rg[0] : null, fim: rg ? rg[1] : null }
}

/** Seleção de palavras (só as não cortadas). */
export function marcarPalavra(uid: number, wi: number, marcar: boolean) {
  mudarFala(uid, (it) => {
    if (!it.words || !it.words[wi] || it.words[wi].cut) return it
    const s = new Set(it.sel || [])
    if (marcar === s.has(wi)) return it
    if (marcar) s.add(wi)
    else s.delete(wi)
    return { ...it, sel: [...s] }
  })
}
export const limparSelecao = (uid: number) => mudarFala(uid, (it) => ({ ...it, sel: [] }))

/** Leva a agulha (parada) ao começo do insert, para ver como ele fica. false = sem prévia. */
export function verInsert(uid: number, camada = 0): boolean {
  const { it } = itemPorUid(uid)
  const p = previaAtual.p
  if (!it || !p || !p.pronto) return false
  const { fontes } = useEditor.getState()
  const rg = insRange(it, fontes, fontes[0]?.fps, camada)
  if (!rg) return false
  p.irPara(rg[0] + 0.02, true)
  return true
}

// ---------- banco de vídeos (Pixabay) ----------

const buscaCache = new Map<string, { q: string; alts: string[]; cena: string }>()

/** A IA já montou o termo desta seleção (a próxima busca reaproveita, sem chamar a IA de novo). */
export const termoEmCache = (it: Fala) => buscaCache.has(selTexto(it) + '|' + textoMantido(it))

/** "🔍 Buscar vídeo": a IA transforma a seleção (com o contexto da fala) num termo visual em inglês; sem IA, busca em português. */
export async function buscarSelecao(uid: number) {
  const { items, i, it } = itemPorUid(uid)
  if (!it) return
  const bid = proxBid++
  mudarV(uid, () => ({ kind: 'stock', q: '', idx: 0, preparando: true, bid, ...trechoSel(it) }))
  const sel = selTexto(it)
  let bloco = ''
  for (let k = 0; k < i; k++) {
    const x = items[k]
    if (x.type === 'band') bloco = x.name || ''
  }
  const fala = textoMantido(it)
  const chave = sel + '|' + fala
  try {
    let t = buscaCache.get(chave)
    if (!t) {
      const ed = useEditor.getState()
      t = await chamar<{ q: string; alts: string[]; cena: string }>({ acao: 'termo', video: ed.titulo || ed.fontes[0]?.name || '', bloco, fala, selecao: sel })
      buscaCache.set(chave, t)
    }
    const r = t
    mudarV(uid, (v) => ({ ...v, q: r.q, alts: r.alts, cena: r.cena, preparando: false }), bid)
  } catch (e) {
    mudarV(uid, (v) => ({ ...v, q: termoBusca(sel), pt: true, preparando: false, aviso: 'IA indisponível (' + ((e as Error)?.message || e) + '): busca em português' }), bid)
  }
}

/** Busca no Pixabay o termo do insert (com as tentativas e o filtro pelas tags); ao achar, mostra o 1º vídeo. */
export async function carregarPixabay(uid: number) {
  const { it } = itemPorUid(uid)
  const v0 = it?.v as Insert | undefined
  if (!v0 || v0.kind !== 'stock' || v0.hits || v0.loading || v0.preparando || !v0.q) return
  const bid = proxBid++
  mudarV(uid, (v) => ({ ...v, bid, loading: true, err: null, semChave: false }))
  let patch: Partial<Insert>
  try {
    const r = await buscarPixabay<HitPixabay>({ q: v0.q, alts: v0.alts, pt: v0.pt }, (q) => chamar<{ hits: HitPixabay[] }>({ acao: 'pixabay', q, pt: !!v0.pt }).then((x) => x.hits || []))
    patch = { hits: r.hits, qUsada: r.qUsada }
  } catch (e) {
    patch = { hits: [], err: String((e as Error)?.message || e), semChave: e instanceof SemChave }
  }
  if (mudarV(uid, (v) => ({ ...v, ...patch, loading: false }), bid) && patch.hits?.length) verInsert(uid)
}

// ---------- YouTube (só Creative Commons) ----------

export async function carregarYoutube(uid: number) {
  const { it } = itemPorUid(uid)
  const v0 = it?.v as Insert | undefined
  if (!v0 || v0.kind !== 'yt' || v0.hits || v0.loading || !v0.q) return
  const bid = proxBid++
  mudarV(uid, (v) => ({ ...v, bid, loading: true, err: null, semChave: false }))
  let patch: Partial<Insert>
  try {
    const r = await chamar<{ hits: HitYoutube[]; semPt: boolean }>({ acao: 'youtube', q: v0.q })
    patch = { hits: r.hits || [], semPt: !!r.semPt }
  } catch (e) {
    patch = { hits: [], err: String((e as Error)?.message || e), semChave: e instanceof SemChave }
  }
  if (mudarV(uid, (v) => ({ ...v, ...patch, loading: false }), bid) && patch.hits?.length) verInsert(uid)
}

export function hitAtual<H>(v: Insert): H | null {
  return v.hits && v.hits.length ? (v.hits[(v.idx || 0) % v.hits.length] as H) : null
}

/** Início do trecho dentro do vídeo do YouTube escolhido. */
export function ytInicio(v: Insert): number {
  const h = hitAtual<HitYoutube>(v)
  return h ? (v.ini0 || {})[h.id] || 0 : 0
}
export function definirYtInicio(uid: number, s: number) {
  mudarV(uid, (v) => {
    const h = hitAtual<HitYoutube>(v)
    if (!h) return null
    return { ...v, ini0: { ...(v.ini0 || {}), [h.id]: Math.max(0, Math.min(s, h.dur - 1)) } }
  })
  verInsert(uid)
}

/** "▶ YouTube CC" com as palavras selecionadas. */
export function buscarYoutubeSelecao(uid: number) {
  const { it } = itemPorUid(uid)
  if (!it) return
  mudarV(uid, () => ({ kind: 'yt', q: termoBusca(selTexto(it)), idx: 0, bid: proxBid++, ...trechoSel(it) }))
}

// ---------- menu, troca e remoção ----------

/** Menu "+ Inserir imagem ou vídeo" / "Trocar": banco de vídeos ou YouTube (o envio do computador abre o seletor de arquivo). */
export function escolherBanco(uid: number, tipo: 'stock' | 'yt') {
  const { it } = itemPorUid(uid)
  if (!it) return
  const st = selTexto(it)
  // sem palavras selecionadas o termo fica vazio: a pessoa digita o que procurar
  const q = st ? termoBusca(st) : ''
  if (tipo === 'stock') mudarV(uid, () => ({ kind: 'stock', q, idx: 0, bid: proxBid++ }))
  else mudarV(uid, () => ({ kind: 'yt', q, idx: 0, bid: proxBid++, ...trechoSel(it) }))
  verInsert(uid)
}

export function removerInsert(uid: number, camada = 0) {
  mudarV(uid, () => ({ kind: 'ap' }), undefined, camada)
}

/** Novo termo digitado na célula: busca de novo. */
export function trocarTermo(uid: number, q: string) {
  mudarV(uid, (v) => {
    const nq = q.trim() || (v.kind === 'yt' ? v.q || '' : '')
    if (nq === v.q) return null
    return { ...v, q: nq, idx: 0, hits: null, loading: false, err: null, semChave: false, alts: null, qUsada: null, aviso: null, pt: false, bid: proxBid++ }
  })
}

/** "↻ Buscar outra" / "↻ Outro": o próximo vídeo da lista. */
export function proximoVideo(uid: number) {
  mudarV(uid, (v) => ({ ...v, idx: (v.idx || 0) + 1 }))
  verInsert(uid)
}

// ---------- enviado do computador ----------

/**
 * Troca só o arquivo da mídia (Regenerar com Zivo IA): o trecho, as transições, o efeito e o enquadramento continuam.
 */
export function trocarMidiaGerada(uid: number, camada: number, f: File, pronta: MidiaPronta) {
  const video = !!pronta.video
  const url = URL.createObjectURL(f)
  const bid = proxBid++
  const ok = mudarV(
    uid,
    (v) => {
      if (v.kind !== 'up') return v
      // a edição (Editar mídia) era da mídia antiga: a nova entra limpa
      const resto = { ...v }
      delete resto.orig
      delete resto.origNome
      delete resto.origThumb
      delete resto.edicao
      return {
        ...resto, name: f.name, size: f.size, isVideo: video, url, file: f, bid, pool: pronta.pool, thumb: video ? pronta.thumb || null : url, w: pronta.w, h: pronta.h,
        ...(video ? { dur: pronta.dur, t: fmtDur(Math.min(Math.max(1, (pronta.dur || 10) * 0.1), pronta.dur || 1)) } : {}),
      }
    },
    undefined,
    camada,
  )
  if (ok && video) void audioPadrao(uid, f, bid, camada)
  return ok
}

/** Mídia já lida (pool): dados para não ler o arquivo de novo. */
export interface MidiaPronta {
  pool?: string
  video?: boolean
  thumb?: string | null
  dur?: number
  w?: number
  h?: number
}

/**
 * Vídeo que acabou de entrar: com som, o áudio já vem ligado (mudo = entra sem ele, e a pessoa liga se quiser); sem faixa de áudio, fica
 * marcado (sem botão de áudio).
 */
async function audioPadrao(uid: number, f: File, bid: number, camada: number, mudo = false) {
  const tem = await temAudio(f)
  if (tem == null || (tem && mudo)) return
  mudarV(uid, (v) => (tem ? { ...v, aud: true } : { ...v, semAud: true }), bid, camada)
}
/** O insert de uma mídia já lida, neste trecho (tempo T). url = a de outro pedaço da mesma mídia: um vídeo que continua não recarrega. */
export function insertDeMidia(f: File, m: MidiaPronta, faixa: { ini: number | null; fim: number | null }, url = URL.createObjectURL(f)): Insert {
  const video = !!m.video
  return {
    kind: 'up', name: f.name, size: f.size, isVideo: video, url, file: f, bid: proxBid++, pool: m.pool, ...faixa,
    thumb: video ? m.thumb || null : url, w: m.w, h: m.h,
    ...(video ? { dur: m.dur, t: fmtDur(Math.min(Math.max(1, (m.dur || 10) * 0.1), m.dur || 1)) } : {}),
  }
}
/** Vários inserts prontos de uma vez, na Camada 1 das falas (uid → insert). mudos = os vídeos entram sem som. */
export function porInserts(novos: Map<number, Insert>) {
  const { items, setItems } = useEditor.getState()
  setItems(items.map((it) => (it.uid != null && novos.has(it.uid) ? { ...it, v: novos.get(it.uid) } : it)))
  // (um arquivo só, em vários pedaços, é lido uma vez)
  const arquivos = new Map<File, [number, number][]>()
  for (const [uid, v] of novos) if (v.isVideo && v.file) arquivos.set(v.file, [...(arquivos.get(v.file) ?? []), [uid, v.bid!]])
  for (const [f, usos] of arquivos)
    void temAudio(f).then((tem) => {
      if (tem === false) for (const [uid, bid] of usos) mudarV(uid, (v) => ({ ...v, semAud: true }), bid)
    })
}

/**
 * Editar mídia: troca a imagem do insert pela versão editada (f, com o tamanho dela), guardando o original e os ajustes
 * para reabrir. Sem f, volta ao original. A prévia, a linha do tempo, o MP4 e o XML usam o arquivo novo.
 */
export function trocarArquivoInsert(
  uid: number,
  camada: number,
  f: File | null,
  w: number,
  h: number,
  edicao: EdicaoImagem | null,
  /** Vídeo: miniatura do quadro editado (imagem usa o próprio arquivo). */
  thumbVideo?: string,
) {
  return mudarV(
    uid,
    (v) => {
      if (v.kind !== 'up') return null
      const orig = v.orig || v.file
      const origNome = v.origNome || v.name
      const origThumb = v.orig ? v.origThumb : v.thumb
      if (!orig) return null
      if (!f) {
        if (!v.orig) return null
        const url = URL.createObjectURL(orig)
        const resto = { ...v }
        delete resto.orig
        delete resto.origNome
        delete resto.origThumb
        delete resto.edicao
        return { ...resto, file: orig, name: origNome, size: orig.size, url, thumb: v.isVideo ? origThumb ?? null : url, w, h }
      }
      const url = URL.createObjectURL(f)
      const thumb = v.isVideo ? thumbVideo ?? v.thumb : url
      return { ...v, file: f, name: f.name, size: f.size, url, thumb, w, h, orig, origNome, origThumb, edicao: edicao || undefined }
    },
    undefined,
    camada,
  )
}

export async function enviarArquivo(uid: number, f: File, trecho?: { ini: number; fim: number } | null, pronta?: MidiaPronta, camada = 0, op: { mudo?: boolean; mi?: number } = {}) {
  const { it } = itemPorUid(uid)
  if (!it) return
  const faixa = trecho || trechoSel(it)
  if (pronta && (pronta.video ? pronta.dur : true)) {
    // do pool: já tem miniatura e tamanho
    const v = insertDeMidia(f, pronta, faixa)
    mudarV(uid, () => (op.mi ? { ...v, mi: op.mi } : v), undefined, camada)
    if (pronta.video) void audioPadrao(uid, f, v.bid!, camada, op.mudo)
    return
  }
  const bid = proxBid++
  const url = URL.createObjectURL(f)
  if (f.type.startsWith('image/')) {
    mudarV(uid, () => ({ kind: 'up', name: f.name, size: f.size, isVideo: false, thumb: url, url, file: f, bid, ...faixa }), undefined, camada)
    const im = new Image()
    im.onload = () => mudarV(uid, (v) => ({ ...v, w: im.naturalWidth, h: im.naturalHeight }), bid, camada)
    im.src = url
    verInsert(uid, camada)
    return
  }
  mudarV(uid, () => ({ kind: 'up', name: f.name, size: f.size, isVideo: true, thumb: null, t: '--', url, file: f, bid, ...faixa }), undefined, camada)
  void audioPadrao(uid, f, bid, camada)
  const r = await sondar(f)
  URL.revokeObjectURL(r.url)
  const ok = mudarV(uid, (v) => ({
    ...v, dur: r.dur, w: r.w, h: r.h,
    ...(r.thumb ? { thumb: r.thumb, t: fmtDur(Math.min(Math.max(1, (r.dur || 10) * 0.1), r.dur || 1)) } : {}),
  }), bid, camada)
  if (ok && r.thumb) verInsert(uid, camada)
}

/**
 * "Cortar clipe": divide a mídia do insert no tempo t (da fonte). A 1ª parte fica onde está, com a transição de entrada;
 * a 2ª (com a de saída, e o vídeo continuando do ponto do corte) vai para o destino (outra fala, na mesma camada ou não).
 * tocou = os segundos do vídeo editado entre o começo da mídia e t (com um corte do vídeo no meio, é menos do que na fonte).
 */
export function dividirInsert(uid: number, camada: number, t: number, destino: { uid: number; camada: number }, tocou?: number): boolean {
  const { it } = itemPorUid(uid)
  if (!it || it.type !== 'row') return false
  const v = it[campoCamada(camada)] as Insert | undefined
  if (!v || v.kind !== 'up' || v.ini == null || v.fim == null || t <= v.ini + 0.05 || t >= v.fim - 0.05) return false
  const ini = v.ini
  const { e, d } = v.tr || {}
  const dois: Insert = { ...v, ini: t, fim: v.fim, bid: proxBid++ }
  if (v.isVideo) dois.mi = (v.mi || 0) + (tocou ?? t - ini)
  if (d) dois.tr = { d }
  else delete dois.tr
  mudarV(uid, (v0) => {
    const n: Insert = { ...v0, fim: t }
    if (e) n.tr = { e }
    else delete n.tr
    return n
  }, undefined, camada)
  mudarV(destino.uid, () => dois, undefined, destino.camada)
  return true
}

/** "Duplicar": uma cópia da mídia (mesmo enquadramento, transições e áudio) no destino, no trecho [ini, fim] da fonte. */
export function copiarInsert(uid: number, camada: number, destino: { uid: number; camada: number }, ini: number, fim: number): boolean {
  const { it } = itemPorUid(uid)
  if (!it || it.type !== 'row') return false
  const v = it[campoCamada(camada)] as Insert | undefined
  if (!v || v.kind !== 'up') return false
  return mudarV(destino.uid, () => ({ ...v, ini, fim, bid: proxBid++ }), undefined, destino.camada)
}

/** Leva o insert (de qualquer tipo) para outra fala/camada, no trecho [ini, fim] (tempo T). */
export function moverInsert(uid: number, camada: number, destino: { uid: number; camada: number }, ini: number, fim: number): boolean {
  const { it } = itemPorUid(uid)
  if (!it || it.type !== 'row') return false
  const v = it[campoCamada(camada)] as Insert | undefined
  if (!v || v.kind === 'ap') return false
  if (!mudarV(destino.uid, () => ({ ...v, ini, fim, bid: proxBid++ }), undefined, destino.camada)) return false
  removerInsert(uid, camada)
  return true
}

/** Nome do insert na faixa da linha do tempo. */
export function insRotulo(v: Insert): string {
  return v.kind === 'up' ? v.name || 'Enviado' : v.kind === 'yt' ? 'YouTube CC · ' + (v.q || '') : 'Banco · ' + (v.q || '')
}

/** Trecho arrastado na faixa da linha do tempo (tempo T, sempre dentro do que foi mantido). */
export function definirTrecho(uid: number, ini: number, fim: number, camada = 0) {
  mudarV(uid, (v) => ({ ...v, ini, fim }), undefined, camada)
}

/** Transição de entrada ('e') ou de saída ('d') do insert (null = corte seco). */
export function definirTransicao(uid: number, lado: 'e' | 'd', t: Transicao | null, camada = 0) {
  mudarV(uid, (v) => {
    const tr = { ...(v.tr || {}) }
    if (t) tr[lado] = t
    else delete tr[lado]
    const nv: Insert = { ...v, tr }
    if (!tr.e && !tr.d) delete nv.tr
    return nv
  }, undefined, camada)
}

/** Áudio da mídia de vídeo do insert: ligar/desligar (aud) e volume (vol, 0 a 1). */
export function definirAudioInsert(uid: number, mud: { aud?: boolean; vol?: number }, camada = 0) {
  mudarV(uid, (v) => {
    const nv = { ...v }
    if (mud.aud != null) {
      if (mud.aud) nv.aud = true
      else delete nv.aud
    }
    if (mud.vol != null) {
      if (mud.vol < 0.995) nv.vol = Math.max(0, Math.round(mud.vol * 100) / 100)
      else delete nv.vol
    }
    return nv
  }, undefined, camada)
}

/**
 * Como a mídia posta pela IA entra: dissolução padrão na entrada e na saída e, nas imagens, o zoom in lento
 * (tudo pode ser trocado depois no botão direito).
 */
export function estiloDaIA(uid: number, camada = 0) {
  const dis: Transicao = { tipo: 'dissolve', quadros: TRANSICAO_PADRAO }
  mudarV(uid, (v) => (v.kind !== 'up' ? null : { ...v, tr: { e: dis, d: dis }, ...(v.isVideo ? {} : { ef: 'zoomIn' as const }) }), undefined, camada)
}

/** Efeito da mídia do insert (null = sem efeito). */
export function definirEfeitoInsert(uid: number, ef: Efeito | null, camada = 0) {
  mudarV(uid, (v) => {
    const nv = { ...v }
    if (ef) nv.ef = ef
    else delete nv.ef
    return nv
  }, undefined, camada)
}

/** Opacidade da mídia do insert (0 a 1; null ou 1 = 100%, sem o campo). */
export function definirOpInsert(uid: number, op: number | null, camada = 0) {
  mudarV(uid, (v) => {
    const nv = { ...v }
    if (op != null && op < 0.995) nv.op = Math.max(0, Math.round(op * 100) / 100)
    else delete nv.op
    return nv
  }, undefined, camada)
}

/** Enquadramento da mídia do insert (null = volta ao padrão: preenche o quadro, centralizada). */
export function definirEnqInsert(uid: number, enq: { z: number; ox: number; oy: number; c?: [number, number, number, number]; r?: number } | null, camada = 0) {
  mudarV(uid, (v) => {
    const nv = { ...v }
    const temC = !!enq?.c && enq.c.some((x) => x > 1e-4)
    const temR = !!enq?.r && Math.abs(enq.r) > 0.05
    if (enq && (temC || temR || Math.abs(enq.z - 1) > 1e-3 || Math.abs(enq.ox) > 1e-4 || Math.abs(enq.oy) > 1e-4)) {
      const { c, r, ...resto } = enq
      nv.enq = { ...resto, ...(temC ? { c } : {}), ...(temR ? { r: Math.round(r! * 10) / 10 } : {}) }
    } else delete nv.enq
    return nv
  }, undefined, camada)
}
