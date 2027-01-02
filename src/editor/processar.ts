// Processamento do upload (mesma sequência do startUpload do protótipo):
//   1) ler cada vídeo (miniatura, duração, resolução) ao escolher os arquivos;
//   2) no Enviar: áudio de cada parte → transcrição de cada parte → trechos (linha de tempo T) → roteiro.
// Sem reaproveitamento entre envios (decisão do usuário): todo envio refaz tudo. Só dentro do mesmo envio a
// transcrição fica na memória (f.tr), para "Tentar de novo" não pagar a transcrição outra vez.
import { montar } from '../core/montar'
import { recalcOffsets } from '../core/partes'
import { resumoDoRoteiro } from '../core/roteiroTopicos'
import { segmentar } from '../core/segmentar'
import type { Trecho } from '../core/tipos'
import { assinaturaArquivo, copiaLeve, extrairAudio, sondar } from '../media/ler'
import { comIds, ETAPAS_PROC, useEditor, type EstadoEtapa, type FonteVideo } from './store'
import { projetoAtual, somarCustoIA } from './consumo'
import { decupagemExemplo, decupar } from './decupagem'
import { enqPadrao } from './enquadramento'
import { caboDe, ehVideo } from './escolherVideo'
import { estimarTranscricao } from './estimativaIA'
import { souAdmin } from './quemVe'
import { MOTORES, registrarTranscricao, SemChave, transcrever, transcricaoExemplo } from './transcricao'
import type { Decupagem } from '../core/montar'

export { fmtDur, fmtTamanho } from './formato'
import type { TipoProc } from './BarraViva'
import { fmtTamanho } from './formato'

const ED = () => useEditor.getState()

/** Sugestão automática de blocos pela IA: desligada por enquanto (tudo começa num bloco só, "Início"). */
export const BLOCOS_AUTO_LIGADO = false
const blocosAuto = () => BLOCOS_AUTO_LIGADO && ED().blocosAuto

function proc(estados: EstadoEtapa[], pct: number[], msgs: string[]) {
  ED().set({ proc: { estados: [...estados], pct: [...pct], msgs: [...msgs] } })
}

/** Ordem inicial das partes: pelo nome, com números naturais (parte 2 antes da parte 10). */
export function ordenarPorNome(files: File[]): File[] {
  return [...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }))
}

let proxId = 1
/** Id novo para uma parte (FonteVideo). */
export const novoIdFonte = () => proxId++

/** Tempo mínimo de leitura de cada parte (ms), para o andamento ser visto. */
const LER_MIN = 450
/** A leitura toda dura pelo menos isto (com um vídeo só, ler é quase instantâneo e a animação nem aparecia). */
const LER_TOTAL_MIN = 2200

/** Os vídeos de uma escolha de arquivos, na ordem dos nomes. */
const videosDe = (lista: File[]) => ordenarPorNome(lista.filter(ehVideo))
const novaFonte = (file: File): FonteVideo => ({ id: novoIdFonte(), file, name: file.name, size: file.size, off: 0, enq: enqPadrao(), cabo: caboDe(file) })

/** Escolheu (ou soltou) os vídeos: só lê cada arquivo. O processamento começa no Enviar. */
export async function escolherVideos(lista: File[]) {
  const fontes = videosDe(lista).map(novaFonte)
  if (!fontes.length) return
  ED().limpar()
  ED().set({ fontes, fonteSel: fontes[0].id })
  await lerNovas(fontes)
}
/** Junta mais vídeos aos que já estão aqui (só antes de decupar): eles entram no fim. */
export async function adicionarPartes(lista: File[]) {
  const ed = ED()
  if (!ed.fontes.length) return escolherVideos(lista)
  if (ed.enviado || ed.pronto) return
  const novas = videosDe(lista).map(novaFonte)
  if (!novas.length) return
  ed.set({ fontes: [...ed.fontes, ...novas], enqOk: false })
  await lerNovas(novas)
}
async function lerNovas(novas: FonteVideo[]) {
  const lido = await lerComAndamento(novas, ED().token, (f, r) => ED().atualizarFonte(f.id, r))
  if (!lido) return
  const { st, pc, ms } = lido
  const fs = ED().fontes
  ED().set({ fontes: recalcOffsets(fs, fs.map((_, i) => i)) })
  st[0] = 'ok'
  pc[0] = 100
  ms[0] = fs.length > 1 ? fs.length + ' vídeos' : 'pronto'
  proc(st, pc, ms)
}
/** Tira uma parte antes de decupar (o arquivo continua no computador). Sem nenhuma, o Upload volta ao começo. */
export function removerParte(id: number) {
  const { fontes, fonteSel, enviado, pronto, limpar, set } = ED()
  const i = fontes.findIndex((f) => f.id === id)
  if (i < 0 || enviado || pronto) return
  if (fontes.length === 1) return limpar()
  const fs = fontes.filter((f) => f.id !== id)
  set({ fontes: recalcOffsets(fs, fs.map((_, k) => k)), fonteSel: fonteSel === id ? fs[Math.min(i, fs.length - 1)].id : fonteSel })
  if (fontes[i].url) URL.revokeObjectURL(fontes[i].url)
}

/**
 * Lê cada parte (sondar) mostrando o andamento na barra e na linha do tempo. Usado ao escolher os vídeos e ao abrir
 * o vídeo de teste ou um projeto salvo (com a cópia leve já feita, é ela que se lê). `minimo` = quanto a leitura dura pelo menos (ms).
 * Devolve o estado da barra, ou null se o projeto foi trocado no meio.
 */
export async function lerComAndamento(fontes: FonteVideo[], tk: number, aplicar: (f: FonteVideo, r: Awaited<ReturnType<typeof sondar>>) => void, minimo = LER_TOTAL_MIN) {
  const st: EstadoEtapa[] = ['run', '', '', '']
  const pc = [2, 0, 0, 0]
  const ms: string[] = []
  proc(st, pc, ms)
  // o andamento corre sem parar: dentro de cada parte sobe pelo tempo (até 95% dela) e completa quando ela termina;
  // cada parte fica pelo menos LER_MIN ms, para a animação aparecer mesmo quando ler é instantâneo
  const n = fontes.length
  const minParte = Math.max(Math.min(LER_MIN, minimo), minimo / n)
  // a curva de cada parte chega perto do fim dela no tempo mínimo (sem ficar parada no meio)
  const tau = minParte / 2.65
  let feitas = 0
  let t0 = performance.now()
  const tique = window.setInterval(() => {
    if (tk !== ED().token) return
    const f = 1 - Math.exp(-(performance.now() - t0) / tau)
    pc[0] = Math.max(pc[0], ((feitas + 0.95 * f) / n) * 100)
    proc(st, pc, ms)
  }, 60)
  try {
    for (let i = 0; i < n; i++) {
      t0 = performance.now()
      const r = await sondar(fontes[i].leve ?? fontes[i].file)
      const falta = minParte - (performance.now() - t0)
      if (falta > 0) await new Promise((ok) => setTimeout(ok, falta))
      if (tk !== ED().token) return null
      aplicar(fontes[i], r)
      feitas = i + 1
      pc[0] = (feitas / n) * 100
      proc(st, pc, ms)
    }
  } finally {
    window.clearInterval(tique)
  }
  return { st, pc, ms }
}

/** Troca a ordem das partes antes do Enviar. */
export function moverParte(de: number, para: number) {
  const fs = [...ED().fontes]
  if (para < 0 || para >= fs.length || de === para) return
  const [x] = fs.splice(de, 1)
  fs.splice(para, 0, x)
  ED().set({ fontes: recalcOffsets(fs, fs.map((_, i) => i)) })
}

export function iniciarCopiaLeve(f: FonteVideo, tk: number) {
  const px = (pxmsg: string, extra: Partial<FonteVideo> = {}) => {
    if (tk === ED().token) ED().atualizarFonte(f.id, { pxmsg, ...extra })
  }
  px('Preparando uma cópia leve para a prévia: 0%', { proxying: true, pxpct: 0 })
  copiaLeve(f.file, (p) => px('Preparando uma cópia leve para a prévia: ' + Math.round(p * 100) + '%', { pxpct: p }))
    .then(async (arq) => {
      if (tk !== ED().token) return
      const r = await sondar(arq)
      const atual = ED().fontes.find((x) => x.id === f.id)
      px(r.ok ? '✓ Cópia leve da prévia pronta (' + fmtTamanho(arq.size) + ')' : 'A cópia leve foi criada, mas o navegador não conseguiu abri-la.', {
        url: r.url, ok: r.ok, proxy: true, leve: r.ok ? arq : undefined, thumb: atual?.thumb || r.thumb, proxying: false,
      })
    })
    .catch((e) => px('Não deu para criar a cópia leve da prévia: ' + (e?.message || e), { proxying: false }))
}

/** Enviar (e Tentar de novo): áudio → transcrição → trechos → roteiro. */
export async function enviar(opcoes: { exemplo?: boolean; decExemplo?: boolean } = {}) {
  const ed = ED()
  if (!ed.fontes.length) return
  const tk = ed.token
  ed.set({ enviado: true, pronto: false, podeExemplo: false, podeSemIA: false, podeDecExemplo: false })
  const anterior = ed.proc
  const st: EstadoEtapa[] = ['ok', 'run', '', '']
  const pc = [100, 0, 0, 0]
  const ms: string[] = [anterior?.msgs[0] || 'pronto']
  const falha = (i: number, e: unknown, extra: { podeExemplo?: boolean; podeSemIA?: boolean; podeDecExemplo?: boolean } = {}) => {
    st[i] = 'err'
    ms[i] = String((e as Error)?.message || e)
    proc(st, pc, ms)
    ED().set(extra)
  }
  const N = ed.fontes.length
  const deN = (i: number) => (N > 1 ? ` (${i + 1} de ${N})` : '')
  proc(st, pc, ms)

  // 2) áudio de cada parte
  const t0 = performance.now()
  for (let i = 0; i < N; i++) {
    const f = ED().fontes[i]
    if (f.audio) continue
    try {
      const res = await extrairAudio(f.file, (p) => {
        if (tk === ED().token) {
          pc[1] = ((i + p) / N) * 100
          ms[1] = 'parte' + deN(i)
          proc(st, pc, ms)
        }
      })
      if (tk !== ED().token) return
      ED().atualizarFonte(f.id, {
        audio: res.buf,
        dur: f.dur && f.dur > 0 ? f.dur : res.info.dur,
        w: f.w || res.info.w,
        h: f.w ? f.h : res.info.h,
        fps: res.info.fps,
      })
    } catch (e) {
      falha(1, new Error((N > 1 ? f.name + ': ' : '') + ((e as Error)?.message || e)))
      return
    }
  }
  const fs = ED().fontes
  ED().set({ fontes: recalcOffsets(fs, fs.map((_, i) => i)) })
  ms[1] = fmtTamanho(ED().fontes.reduce((a, f) => a + (f.audio?.byteLength || 0), 0)) + ' em ' + Math.round((performance.now() - t0) / 1000) + ' s'
  st[1] = 'ok'
  pc[1] = 100
  proc(st, pc, ms)
  for (const f of ED().fontes) if (!f.ok && !f.proxying && !f.proxy) iniciarCopiaLeve(f, tk)

  // 3) transcrição de cada parte
  st[2] = 'run'
  pc[2] = 3
  proc(st, pc, ms)
  const { idioma, falantes, motor } = ED()
  const projeto = projetoAtual()
  for (let i = 0; i < N; i++) {
    const f = ED().fontes[i]
    if (!f.assin) {
      const assin = await assinaturaArquivo(f.file).catch(() => '')
      ED().atualizarFonte(f.id, { assin })
    }
    if (f.tr) continue
    const base = (i / N) * 100
    const tick = setInterval(() => {
      const alvo = base + 90 / N
      if (pc[2] < alvo) {
        pc[2] += Math.max(0.2, (alvo - pc[2]) / 40)
        ms[2] = 'parte' + deN(i)
        proc(st, pc, ms)
      }
    }, 500)
    try {
      const tr = opcoes.exemplo ? transcricaoExemplo(f.dur || 60, falantes) : await transcrever(f.audio!, { idioma, falantes, motor })
      clearInterval(tick)
      // a ElevenLabs cobra pela duração do áudio enviado
      if (!opcoes.exemplo) {
        registrarTranscricao(projeto, f.dur || 0, motor)
        somarCustoIA(estimarTranscricao(f.dur || 0))
      }
      if (tk !== ED().token) return
      ED().atualizarFonte(f.id, { tr })
    } catch (e) {
      clearInterval(tick)
      falha(2, new Error((N > 1 ? f.name + ': ' : '') + ((e as Error)?.message || e)), { podeExemplo: e instanceof SemChave })
      return
    }
  }
  // trechos de todas as partes numa linha só (tempo T), numerados em sequência
  const segs: Trecho[] = []
  ED().fontes.forEach((f, i) =>
    segmentar(f.tr!.words).forEach((s) => {
      s.start += f.off
      s.end += f.off
      s.words.forEach((w) => {
        w.s += f.off
        w.e += f.off
      })
      s.parte = i
      segs.push(s)
    }),
  )
  segs.forEach((s, i) => (s.id = i))
  const nPal = ED().fontes.reduce((a, f) => a + (f.tr?.words || []).filter((w) => w.type === 'word').length, 0)
  const exemplo = ED().fontes.some((f) => f.tr?.exemplo)
  ms[2] = segs.length + ' trechos · ' + nPal + ' palavras · ' + (exemplo ? 'transcrição de exemplo' : souAdmin() ? MOTORES[motor] : 'transcrito')
  st[2] = 'ok'
  pc[2] = 100
  proc(st, pc, ms)
  if (!segs.length) {
    falha(2, new Error('A transcrição veio vazia.'))
    return
  }

  ED().set({ segs })

  // 4) decupagem com IA (sempre feita na hora, sem cache entre envios)
  st[3] = 'run'
  pc[3] = 2
  proc(st, pc, ms)
  const rt = ED().roteiro.trim()
  let res: Decupagem
  try {
    res = opcoes.decExemplo
      ? decupagemExemplo(segs, rt)
      : await decupar(
          segs,
          { fontes: ED().fontes, idioma: ED().idioma, falantes: ED().falantes, roteiro: rt },
          (p) => {
            if (tk === ED().token) {
              pc[3] = p
              proc(st, pc, ms)
            }
          },
        )
  } catch (e) {
    if (tk !== ED().token) return
    falha(3, e, { podeSemIA: true, podeDecExemplo: e instanceof SemChave })
    return
  }
  if (tk !== ED().token) return
  res._roteiro = rt
  const m = montar(segs, res, { blocosAuto: blocosAuto(), fontes: ED().fontes })
  ED().set({ decupagem: res, items: comIds(m.items), cortesOk: false, audioOk: false, insertsOk: false, motionOk: false, motions: [], moPeds: [], decExemplo: !!opcoes.decExemplo, titulo: m.titulo, comparacao: m.comparacao, roteiroUsado: m.roteiroUsado })
  ms[3] =
    res.cortes.length + ' cortes · ' + res.blocos.length + ' blocos' +
    (rt && Array.isArray(res.comparacao) ? ' · ' + resumoDoRoteiro(rt, res.comparacao) : '') +
    (opcoes.decExemplo ? ' · decupagem de exemplo' : '')
  st[3] = 'ok'
  pc[3] = 100
  proc(st, pc, ms)
  ED().set({ pronto: true })
}

/** A IA falhou: segue só com a transcrição (sem cortes nem blocos da IA). */
export function continuarSemIA() {
  const ed = ED()
  if (!ed.segs || !ed.proc) return
  const m = montar(ed.segs, null, { blocosAuto: blocosAuto(), fontes: ed.fontes })
  const { estados, pct, msgs } = ed.proc
  estados[3] = 'ok'
  pct[3] = 100
  msgs[3] = 'sem IA: só a transcrição'
  ed.set({
    decupagem: null, items: comIds(m.items), cortesOk: false, audioOk: false, insertsOk: false, motionOk: false, motions: [], moPeds: [], decExemplo: false, titulo: m.titulo, comparacao: m.comparacao, roteiroUsado: m.roteiroUsado,
    podeSemIA: false, podeDecExemplo: false, pronto: true, proc: { estados: [...estados], pct: [...pct], msgs: [...msgs] },
  })
}

/** O que cada etapa está fazendo, na linha do tempo do Upload. */
const FAZENDO = ['Lendo o vídeo…', 'Extraindo o áudio…', 'Transcrevendo…', 'Decupando com Zivo IA…']

/** Texto e situação da barra grande. São duas cargas, cada uma de 0 a 100%: ler o vídeo ao escolher (`fase` 'ler') e, ao
 *  clicar em Decupar com Zivo IA, as outras três etapas (`fase` 'decupar'). `fazendo` = a etapa em andamento (null = nada).
 *  `tipo`: ler o vídeo, extrair o áudio e a cópia leve rodam no navegador; transcrever e decupar são chamadas de API. */
/** Andamento (0–100) das cópias leves em curso, ou false se nenhuma está sendo feita. */
export function andamentoCopia(fontes: FonteVideo[]): number | false {
  const cs = fontes.filter((f) => f.proxying)
  return cs.length ? (cs.reduce((a, f) => a + (f.pxpct || 0), 0) / cs.length) * 100 : false
}

/** copiando: false, true ou o andamento (0–100) da cópia leve, que dá o número da barra. */
export function resumoProcesso(p: EstadoEditorProc, nFontes: number, copiando: boolean | number) {
  const lendo = nFontes > 1 ? 'Lendo os vídeos…' : FAZENDO[0]
  if (!p) return { txt: lendo, pct: 0, cls: '', fazendo: nFontes ? lendo : null, fase: 'ler', tipo: 'local' as TipoProc }
  const { estados: st, pct: pc } = p
  const fase = st.slice(1).some(Boolean) ? 'decupar' : 'ler'
  const de = (i: number) => (st[i] === 'ok' ? 100 : st[i] ? pc[i] || 0 : 0)
  let pct = fase === 'ler' ? de(0) : (de(1) + de(2) + de(3)) / 3
  let txt: string
  let cls = ''
  let fazendo: string | null = null
  const iErr = st.indexOf('err')
  const iRun = st.indexOf('run')
  if (iErr >= 0) {
    txt = ETAPAS_PROC[iErr].t + ': erro'
    cls = 'erro'
  } else if (iRun >= 0) {
    fazendo = iRun ? FAZENDO[iRun] : lendo
    txt = iRun ? 'Processando…' : lendo
  } else if (st.every((s) => s === 'ok')) {
    txt = 'Pronto: pode ir para a Decupagem'
    cls = 'ok'
    pct = 100
  } else {
    txt = (nFontes > 1 ? 'Vídeos lidos' : 'Vídeo lido') + ': já pode decupar'
    cls = 'ok'
  }
  // a cópia leve da prévia também conta como processamento
  // (é feita no navegador: azul)
  const copia = copiando !== false && cls === 'ok' && fase === 'decupar'
  if (copia) {
    txt = 'Processando…'
    cls = ''
    fazendo = 'Preparando a prévia…'
    pct = typeof copiando === 'number' ? Math.min(99, copiando) : 100
  }
  // a decupagem é da IA do começo ao fim (também enquanto o áudio é extraído para ela)
  const tipo: TipoProc = fase === 'ler' || copia ? 'local' : 'api'
  return { txt, pct, cls, fazendo, fase, tipo }
}
type EstadoEditorProc = ReturnType<typeof useEditor.getState>['proc']
