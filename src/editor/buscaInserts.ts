// As mídias por cima da gravação (inserts) e o que se faz com cada uma: pôr, mover, cortar, trocar o arquivo, a transição, o efeito, o som…
// O insert fica em it.v (camada 1) e nos campos das camadas de cima. O que chega depois (o som, o tamanho) só é gravado se o insert ainda for
// o mesmo (v.bid).
import { SOBE_COM, type SobeTrilha } from '../core/audio/sons'
import { efeitoVideo } from '../core/efeitosVideo'
import { campoCamada, insRange, selRange, TRANSICAO_PADRAO, ZOOM_EFEITO, type Efeito, type Transicao } from '../core/inserts'
import type { EfeitoFala, Fala, InsertFala } from '../core/tipos'
import { sondar, temAudio } from '../media/ler'
import type { EdicaoImagem } from './edicaoImagem'
import { fmtDur } from './formato'
import { previaAtual } from './previa'
import { useEditor } from './store'

/** Insert como a tela usa. */
export interface Insert extends InsertFala {
  /** Nº da mídia: o que chega depois, de uma que já foi trocada, não vale para a nova. */
  bid?: number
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
  /** O zoom lento com que as imagens da IA entram. Na aba Controle de Efeitos ele é um efeito como os outros (fxDaMidia). */
  ef?: Efeito
  /** Os efeitos escolhidos para a mídia (core/efeitosVideo.ts). Nunca junto com o ef. */
  fx?: EfeitoFala[]
  /** Áudio da mídia de vídeo ligado (sem o campo: mudo). Ao entrar, um vídeo com som já vem ligado. */
  aud?: boolean
  /** O vídeo não tem faixa de áudio (sem botão nem opções de áudio). */
  semAud?: boolean
  /** Volume do áudio da mídia (0 a 1). Sem ele: 100%. */
  vol?: number
  /** A trilha sonora sobe enquanto a mídia aparece, e volta ao normal quando ela acaba. */
  sobe?: SobeTrilha
}

// ---------- estado ----------

const itemPorUid = (uid: number) => {
  const items = useEditor.getState().items
  const i = items.findIndex((x) => x.uid === uid)
  return { items, i, it: (i >= 0 ? items[i] : null) as Fala | null }
}

/** Troca o insert da fala (uid). Com `bid`, só se o insert atual ainda for aquele. */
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

let proxBid = 1
export const novoBid = () => proxBid++
const trechoSel = (it: Fala) => {
  const rg = selRange(it)
  return { ini: rg ? rg[0] : null, fim: rg ? rg[1] : null }
}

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

export function removerInsert(uid: number, camada = 0) {
  mudarV(uid, () => ({ kind: 'ap' }), undefined, camada)
}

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
  if (!v || v.kind !== 'up' || v.ini == null || v.fim == null) return false
  // (tocou = quem chamou já viu, no vídeo editado, que o ponto está dentro dela)
  if (tocou == null && (t <= v.ini + 0.05 || t >= v.fim - 0.05)) return false
  const ini = v.ini
  const { e, d } = v.tr || {}
  const dois: Insert = { ...v, ini: t, fim: v.fim, bid: proxBid++ }
  if (v.isVideo) dois.mi = (v.mi || 0) + (tocou ?? t - ini)
  if (d) dois.tr = { d }
  else delete dois.tr
  // (o que só acontece na entrada não se repete na 2ª parte)
  if (v.fx) comFx(dois, v.fx.filter((e) => !efeitoVideo(e.id)?.entrada))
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

/** Leva o insert para outra fala/camada, no trecho [ini, fim] (tempo T). */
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
export const insRotulo = (v: Insert): string => v.name || 'Mídia'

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

/** A trilha sobe com estas mídias (null = segue como sempre). Muda só o que veio em `mud`, a partir do que cada uma já tem. */
export function definirSubida(refs: readonly { uid: number; camada: number }[], mud: Partial<SobeTrilha> | null) {
  for (const { uid, camada } of refs)
    mudarV(uid, (v) => {
      if (v.kind !== 'up') return null
      const nv = { ...v }
      if (mud) nv.sobe = { ...SOBE_COM.padrao, ...v.sobe, ...mud }
      else delete nv.sobe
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

/** Do meio da mídia: é dele que a câmera dos efeitos se aproxima. */
const MEIO: [number, number] = [0.5, 0.5]
export const fxNovo = (id: string): EfeitoFala => ({ id, c: MEIO })
/** Os efeitos da mídia. O zoom lento da IA (ef) é um deles, com a força que dá a mesma aproximação. */
export const fxDaMidia = (v: Insert): EfeitoFala[] => v.fx ?? (v.ef ? [{ ...fxNovo(v.ef === 'zoomIn' ? 'zoomin' : 'zoomout'), f: Math.round(((ZOOM_EFEITO - 0.05) / 0.3) * 1000) / 1000 }] : [])
/** Põe os efeitos nela (o ef vira um deles). */
function comFx(v: Insert, fx: EfeitoFala[]): Insert {
  delete v.ef
  if (fx.length) v.fx = fx
  else delete v.fx
  return v
}
/** Muda os efeitos destas mídias, a partir dos que cada uma já tem. */
export function mudarEfeitosMidia(refs: readonly { uid: number; camada: number }[], muda: (fx: EfeitoFala[]) => EfeitoFala[]) {
  for (const { uid, camada } of refs) mudarV(uid, (v) => (v.kind === 'up' ? comFx({ ...v }, muda(fxDaMidia(v))) : null), undefined, camada)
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
