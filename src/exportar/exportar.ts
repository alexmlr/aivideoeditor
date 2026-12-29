// A exportação, toda no navegador: o vídeo pronto (MP4) e o projeto para o Premiere e o DaVinci (exportarComMotions + exportar +
// baixarDoBanco do protótipo). Só o vídeo pronto pode sair sem uma pasta: ele vai para os Downloads. Na pasta do projeto ficam:
//   <vídeo>_editado.mp4       o vídeo pronto (mesmo plano do XML), um por idioma da voz: _editado_en.mp4 é o dublado em inglês
//   <vídeo>_editado.srt/.vtt  a legenda dele em arquivo de texto, quando a pessoa prefere assim
//   <vídeo>_legenda_en.srt    a legenda da voz gravada, traduzida (é assim que o YouTube recebe os outros idiomas)
//   <vídeo>.xml               a sequência (o vídeo decupado, inserts na V2, motions na V3 e os sons dos motions)
//   inserts/                  os vídeos do Pixabay e os arquivos enviados que não estavam na pasta
//   motion/                   um .mov ProRes 4444 com alfa por motion e o WAV do som dele
//   abertura/                 a abertura e o encerramento: o modelo em MP4 ou a mídia da pessoa, com o título em .mov
//   legendas/                 as legendas animadas: um .mov com alfa do tamanho do vídeo todo, que fica por cima dele
//   audio/                    a voz tratada (WAV) de cada parte, quando o Tratamento de áudio está ligado, a trilha, os efeitos e a voz
//                             dublada em cada idioma
//   creditos_youtube.txt      créditos (CC BY) e o que baixar de cada trecho do YouTube
// Os vídeos curtos (Reels e Shorts) saem por exportar/clipe.ts. O vídeo original não é copiado: para o XML, o app procura na pasta um
// arquivo com o mesmo nome e tamanho.
import { CAMADAS_MAX, insDe, insRange, type HitPixabay, type HitYoutube } from '../core/inserts'
import { MO_FPS, MO_TPL } from '../core/motion'
import { montarPlano, nomeExportacao, type ArquivoBanco, type MotionPronto, type VinhetaPronta } from '../core/plano'
import { rowKeepDur, src2ed, FPS_PADRAO } from '../core/trechos'
import type { Fala } from '../core/tipos'
import { trechoVinheta, type LadoVinheta } from '../core/vinheta'
import { trechosDoVideo } from '../editor/agora'
import { hitAtual, ytInicio, type Insert } from '../editor/buscaInserts'
import { legendaDoVideo } from '../editor/cenaFinal'
import { comecarDownload, jaBaixado, type Baixando } from '../editor/downloads'
import { dublagem, dubParaExportar, type Dublagem } from '../editor/dubEstado'
import { prepararLegenda } from '../editor/legendaDesenho'
import { textoDaLegenda } from '../editor/legendasArquivo'
import { idiomaDe, traducaoDoVideo, useTraducoes } from '../editor/legendasIdiomas'
import { moSomWav, MO_SOM_VER } from '../editor/motionSom'
import { poseCena, quadroMo } from '../editor/motionDesenho'
import { situar } from '../editor/motionSituado'
import { olharRostos } from '../editor/rostos'
import { quadroFinal } from '../editor/enquadramento'
import { sonsParaExportar, volumeDaVoz } from '../editor/sonsVideo'
import { ehVertical, useEditor } from '../editor/store'
import { vozParaExportar } from '../editor/vozEstado'
import { sondar } from '../media/ler'
import { exportarXml } from '../xml/exportarXml'
import type { PlanoXml, SomNoVideo } from '../xml/gerarXml'
import { animarCortes } from './cenasXml'
import { gravarLegenda, legendasAntigas, nomeLegenda, pesoEstimado, type LegendasAntigas } from './legendaMov'
import { descansarMontadores, moNomeArq, renderizarMov } from './motionMov'
import { renderizarMp4, type InsertMp4 } from './mp4'
import { gravar, juntarCaminho, lerArquivo, procurar } from './pasta'
import { naPasta, nosDownloads } from './saida'
import { arquivosDaVinheta } from './vinhetas'
import { gravarEfeito, gravarTrilha, gravarVozDublada, gravarVozTratada, marcaVoz } from './vozWav'

/** Uma etapa da exportação, na lista que a tela mostra. */
export interface Passo {
  id: string
  n: string
}
export interface Progresso {
  txt: string
  pct: number
  /** O passo de agora. */
  passo: string
}
/** Um MP4 pronto. voz = o idioma da dublagem (null = a voz gravada). */
export interface VideoExportado {
  nome: string
  voz: string | null
  bytes: number
  ler: () => Promise<Blob | null>
}

export interface ResultadoExportacao {
  xml: string
  nomeXml: string
  videos: VideoExportado[]
  /** As vozes dubladas em WAV, para o projeto: o arquivo em audio/ e a legenda dela. */
  vozes: { voz: string; wav: string }[]
  /** Arquivos que não estavam na pasta: o Premiere pede para localizar (o vídeo original, por exemplo). */
  offline: string[]
  nCortes: number
  nInserts: number
  nMotions: number
  /** O vídeo tem abertura, encerramento ou os dois. */
  vinhetas: LadoVinheta[]
  /** Efeitos sonoros: os dos motions e os criados com a IA. */
  nSons: number
  /** O vídeo tem trilha. */
  trilha: boolean
  /** As legendas desenhadas no vídeo: o .mov que ficou por cima dele no XML ('' = não gerado) e se elas estão no MP4. */
  legendas: { mov: string; bytes: number; noMp4: boolean; antigas: LegendasAntigas | null } | null
  /** Os arquivos de texto da legenda (.srt e .vtt). */
  textos: string[]
  /** A voz saiu com o Tratamento de áudio. */
  vozTratada: boolean
  /** Trechos do YouTube para baixar (entram no XML apontando para inserts/<nome>). */
  youtube: { nome: string; link: string; inicio: number; fim: number }[]
  avisos: string[]
}

export const slug = (s: unknown) =>
  String(s || 'insert')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 40)

/** Vídeos do Pixabay já baixados nesta sessão (por id do vídeo). */
const baixados = new Map<number, ArquivoBanco>()

const fmtMin = (s: number) => {
  const m = Math.floor(s / 60)
  const x = Math.round(s - m * 60)
  return m + ':' + String(x).padStart(2, '0')
}

function ytNomeArq(v: Insert): string {
  const h = hitAtual<HitYoutube>(v)!
  const sl = slug(v.q)
  return 'youtube_' + h.id + '_' + Math.round(ytInicio(v)) + 's' + (sl ? '_' + sl : '') + '.mp4'
}

function ytCreditos(lista: { it: Fala; nome: string; ini: number; fim: number }[]): string {
  const linhas = [
    'Créditos dos vídeos do YouTube usados como insert (licença Creative Commons Atribuição — CC BY).',
    'A licença exige dar crédito ao autor: inclua estas linhas na descrição do vídeo ou nos créditos finais.',
    '',
  ]
  const vistos = new Set<string>()
  for (const { it } of lista) {
    const h = hitAtual<HitYoutube>(it.v as Insert)
    if (!h || vistos.has(h.id)) continue
    vistos.add(h.id)
    linhas.push('"' + h.titulo + '" — ' + h.canal + ' — https://www.youtube.com/watch?v=' + h.id + ' — Licença CC BY (https://creativecommons.org/licenses/by/3.0/)')
  }
  linhas.push('', '', 'Trechos para baixar (o XML já aponta para estes arquivos na pasta "inserts"):')
  linhas.push('Baixe cada trecho em 1080p (MP4) e salve com o nome indicado; ao abrir o XML, o Premiere/DaVinci liga sozinho.', '')
  for (const x of lista) {
    const h = hitAtual<HitYoutube>(x.it.v as Insert)!
    linhas.push('inserts/' + x.nome + '  ←  https://www.youtube.com/watch?v=' + h.id + '  de ' + fmtMin(x.ini) + ' a ' + fmtMin(x.fim))
  }
  return linhas.join('\r\n') + '\r\n'
}

export interface OpcoesExportacao {
  /** A pasta do projeto. Sem ela, só o vídeo pronto, que vai para os Downloads. */
  pasta: FileSystemDirectoryHandle | null
  /** Caminho da pasta no disco (colado pelo usuário). */
  caminho: string
  somOn: boolean
  xml: boolean
  mp4: boolean
  /** As legendas: desenhadas no vídeo, em arquivos de texto ou fora da exportação. */
  legendas: 'video' | 'arquivo' | null
  /** As vozes em que ele sai: null = a gravada; o código de um idioma = a dublagem dele. */
  vozes: (string | null)[]
  /** O que vai ser feito, na ordem. */
  passos?: (ps: Passo[]) => void
  prog: (p: Progresso) => void
  parar?: () => boolean
  /** Pede para parar (o botão da bandeja de downloads). */
  cancelar?: () => void
}

/** Mais ou menos quanto o .mov das legendas deste vídeo vai ocupar (bytes). */
export async function pesoDasLegendas(): Promise<number> {
  const p = await legendaDoVideo()
  return p ? pesoEstimado(p) : 0
}

const ehImagem = (n: string) => /\.(jpe?g|png|psd|ai|tiff?|bmp|webp|gif)$/i.test(n)
/** As mídias do plano para o MP4, a camada de baixo primeiro: cada uma é desenhada por cima da anterior. */
export const insertsDoPlano = (plano: PlanoXml, arquivoDe: (nome: string) => Promise<Blob | null> | Blob | null): Promise<InsertMp4[]> =>
  Promise.all(
    [plano.broll ?? [], ...(plano.brollCamadas ?? [])].flatMap((lista, camada) =>
      lista.map(async (b) => ({
        inicio: b.inicio,
        // colada na seguinte com transição: continua por baixo dela
        fim: b.fim + (b.alem || 0),
        imagem: ehImagem(b.nome),
        enq: b.enq,
        op: b.op,
        efeito: b.efeito,
        fimEfeito: b.fim,
        efeitoEm: b.efeitoEm,
        audio: b.audio,
        volume: b.volume,
        desde: b.desde,
        transicoes: b.transicoes,
        camada,
        arquivo: await arquivoDe(b.nome),
      })),
    ),
  )

export async function exportarProjeto(o: OpcoesExportacao): Promise<ResultadoExportacao> {
  /** O que está na bandeja sem ter terminado. */
  const abertos = new Set<Baixando>()
  try {
    return await exportar(o, abertos)
  } catch (e) {
    for (const d of abertos)
      if (o.parar?.()) d.largar()
      else d.falhar(String((e as Error).message || e))
    throw e
  } finally {
    descansarMontadores()
  }
}

async function exportar(o: OpcoesExportacao, abertos: Set<Baixando>): Promise<ResultadoExportacao> {
  const { items, fontes, motions } = useEditor.getState()
  const fps = fontes[0]?.fps || FPS_PADRAO
  const video = trechosDoVideo()
  const { ranges, edDur } = video
  const Q = quadroFinal(ehVertical(fontes))
  const vinhetas = useEditor.getState().vinhetas.flatMap((v) => {
    const r = trechoVinheta(ranges, v.lado)
    return r ? [{ v, r }] : []
  })
  const { pasta } = o
  /** A pasta de quem vai para o Premiere e o DaVinci: só o projeto grava os arquivos soltos. */
  const doXml = o.xml ? pasta : null
  if (o.xml && !doXml) throw new Error('O projeto para o Premiere e o DaVinci precisa de uma pasta.')
  const saida = pasta ? naPasta(pasta) : nosDownloads()
  const nome = nomeExportacao(fontes)
  const dubs = o.vozes.flatMap((v) => (v ? [dublagem(v)] : [])).filter((d): d is Dublagem => !!d)
  /** Um MP4 por voz (undefined = a gravada). */
  const versoes = o.mp4 ? [...(o.vozes.includes(null) || !dubs.length ? [undefined] : []), ...dubs] : []
  const avisos: string[] = []
  const offline: string[] = []
  const caminhos = new Map<string, string>()
  const abs = (rel: string) => (o.xml ? juntarCaminho(o.caminho, rel) : rel)
  /** Os arquivos que o MP4 usa, pelo nome. */
  const blobs = new Map<string, Blob>()

  // ---- os passos: cada um ocupa na barra o tempo que costuma levar (medido, em segundos) ----
  const em = (d: Dublagem) => ' em ' + idiomaDe(d.id).n.toLowerCase()
  const lados = vinhetas.map(({ v }) => (v.lado === 'abre' ? 'Abertura' : 'encerramento')).join(' e ')
  const passos: (Passo & { s: number })[] = [
    { id: 'preparar', n: o.xml ? 'Arquivos do projeto' : 'Preparação', s: 4 },
    ...(o.xml && motions.length ? [{ id: 'motions', n: motions.length === 1 ? 'O motion, com fundo transparente' : motions.length + ' motions, com fundo transparente', s: motions.reduce((a, m) => a + m.dur * 2.6, 0) }] : []),
    ...(o.xml && lados ? [{ id: 'vinhetas', n: lados[0].toUpperCase() + lados.slice(1), s: vinhetas.reduce((a, { v }) => a + v.dur * 3.8, 0) }] : []),
    ...(o.xml && o.legendas === 'video' ? [{ id: 'legendas', n: 'Legendas animadas', s: edDur * 0.26 }] : []),
    ...(o.xml ? [{ id: 'xml', n: 'Áudio e XML', s: 2 + edDur * 0.05 * (1 + dubs.length) }] : []),
    ...versoes.map((d) => ({ id: 'video' + (d?.id ?? ''), n: d ? 'Vídeo' + em(d) : 'Vídeo em MP4', s: 1 + edDur * 0.5 })),
  ]
  o.passos?.(passos.map(({ id, n }) => ({ id, n })))
  const soma = passos.reduce((a, p) => a + p.s, 0)
  const naBarra = (id: string, u: number) => {
    let ja = 0
    for (const p of passos) {
      if (p.id === id) return (0.995 * (ja + p.s * Math.max(0, Math.min(1, u)))) / soma
      ja += p.s
    }
    return 0.995
  }
  const naBandeja = (n: string) => {
    const d = comecarDownload({ nome: n, pasta: pasta?.name, parar: o.cancelar })
    abertos.add(d)
    return d
  }
  const nomeXml = nome + '.xml'
  let dXml = o.xml ? naBandeja(nomeXml) : null
  const andar = (passo: string, u: number, txt: string) => {
    const pct = naBarra(passo, u)
    o.prog({ txt, pct, passo })
    dXml?.andar(pct / naBarra('xml', 1))
  }
  const confere = () => {
    if (o.parar?.()) throw new Error('Cancelado.')
  }

  // ---- 1) o vídeo original (uma ou mais partes): para o XML, procura na pasta pelo nome e tamanho ----
  andar('preparar', 0, doXml ? 'Procurando o vídeo na pasta do projeto…' : 'Preparando o vídeo…')
  for (const f of fontes) {
    blobs.set(f.name, f.file)
    if (!doXml) continue
    const rel = await procurar(doXml, f.name, f.size)
    if (rel) caminhos.set(f.name, abs(rel))
    else offline.push(f.name)
  }

  const falas = items.filter((it): it is Fala => it.type === 'row' && !it.cut && !!it.v && rowKeepDur(it, fontes, fps) > 0)

  // ---- 2) inserts enviados do computador (de todas as camadas): procura na pasta; se não estiver, copia para inserts/ ----
  const enviados = items
    .filter((it): it is Fala => it.type === 'row' && !it.cut && rowKeepDur(it, fontes, fps) > 0)
    .flatMap((it) => Array.from({ length: CAMADAS_MAX }, (_, c) => insDe(it, c) as Insert | undefined))
  for (const v of enviados) {
    if (!v || v.kind !== 'up' || !v.name || caminhos.has(v.name)) continue
    if (v.file) blobs.set(v.name, v.file)
    if (!doXml) continue
    let rel = await procurar(doXml, v.name, v.size || 0)
    if (!rel && v.file) {
      andar('preparar', 0.2, 'Copiando ' + v.name + ' para a pasta inserts…')
      rel = 'inserts/' + v.name
      if (!(await lerArquivo(doXml, rel, v.size))) await gravar(doXml, rel, v.file)
    }
    if (rel) caminhos.set(v.name, abs(rel))
    else offline.push(v.name)
  }

  // ---- 3) vídeos do Pixabay: baixa para inserts/ (só os que ainda não estão lá) ----
  const stock = falas.filter((it) => (it.v as Insert).kind === 'stock' && hitAtual<HitPixabay>(it.v as Insert))
  for (let k = 0; k < stock.length; k++) {
    const v = stock[k].v as Insert
    const h = hitAtual<HitPixabay>(v)!
    if (baixados.has(h.id)) continue
    const nomeArq = 'pixabay_' + h.id + (slug(v.q) ? '_' + slug(v.q) : '') + '.mp4'
    const rel = 'inserts/' + nomeArq
    andar('preparar', 0.3 + (0.3 * k) / stock.length, 'Baixando do Pixabay ' + (k + 1) + ' de ' + stock.length + ': ' + nomeArq + '…')
    try {
      let arq: Blob | null = pasta && (await lerArquivo(pasta, rel))
      if (!arq || !arq.size) {
        if (!h.large) throw new Error('o Pixabay não informou o arquivo')
        const r = await fetch(h.large)
        if (!r.ok) throw new Error('o Pixabay respondeu ' + r.status)
        arq = await r.blob()
        if (pasta) await gravar(pasta, rel, arq)
      }
      blobs.set(nomeArq, arq)
      const s = await sondar(arq)
      URL.revokeObjectURL(s.url)
      baixados.set(h.id, { id: h.id, nome: nomeArq, tamanho: arq.size, largura: s.w || 1920, altura: s.h || 1080, duracao: s.dur || h.duration || 0 })
    } catch (e) {
      avisos.push('não deu para baixar ' + nomeArq + ' (' + ((e as Error).message || e) + ')')
    }
  }
  for (const a of baixados.values()) caminhos.set(a.nome, abs('inserts/' + a.nome))

  // ---- 4) YouTube: entra no XML apontando para inserts/<nome>; o arquivo de créditos diz o que baixar ----
  const yts: { it: Fala; nome: string; ini: number; fim: number; arq: ArquivoBanco }[] = []
  for (const it of falas) {
    const v = it.v as Insert
    if (v.kind !== 'yt' || !hitAtual<HitYoutube>(v)) continue
    const nomeArq = ytNomeArq(v)
    const rg = insRange(it, fontes, fps)
    const dur = rg ? Math.min(60, rg[1] - rg[0] + 1) : 5
    const ini = ytInicio(v)
    yts.push({ it, nome: nomeArq, ini, fim: ini + dur, arq: { id: '', nome: nomeArq, tamanho: 0, largura: 1920, altura: 1080, duracao: Math.round(dur * 1000) / 1000 } })
    caminhos.set(nomeArq, abs('inserts/' + nomeArq))
  }
  if (yts.length && doXml) await gravar(doXml, 'creditos_youtube.txt', ytCreditos(yts))

  // ---- 5) motions: .mov com alfa e o som (WAV), em motion/ (o que já está lá com o mesmo conteúdo não renderiza de novo) ----
  // Só o MP4: os motions são desenhados direto no vídeo (sem .mov); os sons entram no áudio.
  // (onde a prévia ainda não procurou os rostos: cada motion sai longe deles)
  await olharRostos(motions, video, (u) => andar('preparar', 0.6 + 0.4 * u, 'Vendo onde o rosto aparece, para os motions desviarem…'), o.parar)
  confere()
  const lista = motions.map((m) => situar(m, video)).sort((a, b) => a.srcT - b.srcT)
  const QM = quadroMo(ehVertical(fontes))
  const prontos: MotionPronto[] = []
  const sons = new Map<string, AudioBuffer>()
  for (let i = 0; i < lista.length; i++) {
    const m = lista[i]
    const nomeMo = moNomeArq(m, QM)
    const rel = 'motion/' + nomeMo + '.mov'
    const rot = 'Gerando motion ' + (i + 1) + ' de ' + lista.length + ' (' + MO_TPL[m.tpl].n + ')…'
    let tamanho = 0
    if (doXml) {
      andar('motions', i / lista.length, rot)
      tamanho = (await lerArquivo(doXml, rel))?.size || 0
      if (!tamanho) {
        const dados = await renderizarMov(m, QM, (p) => andar('motions', (i + p * 0.95) / lista.length, rot), o.parar)
        tamanho = await gravar(doXml, rel, dados)
      }
    }
    const pronto: MotionPronto = { m, arq: { nome: nomeMo + '.mov', tamanho, caminho: abs(rel) } }
    if (o.somOn && m.som !== false) {
      try {
        const w = await moSomWav(m, QM)
        if (w) {
          sons.set(m.id, w.buf)
          if (doXml) {
            const nSom = nomeMo + '_som' + MO_SOM_VER + '.wav'
            const tam = (await lerArquivo(doXml, 'motion/' + nSom))?.size || (await gravar(doXml, 'motion/' + nSom, w.blob))
            pronto.som = { nome: nSom, caminho: abs('motion/' + nSom), tamanho: tam, duracao: Math.round(w.duracao * 1000) / 1000 }
          }
        }
      } catch (e) {
        avisos.push('o som do motion ' + (i + 1) + ' não foi gravado (' + ((e as Error).message || e) + ')')
      }
    }
    prontos.push(pronto)
  }

  // ---- a abertura e o encerramento, em abertura/ (só o MP4: desenhados direto no vídeo, sem arquivo) ----
  const prontasVin: VinhetaPronta[] = []
  if (doXml)
    for (const [i, { v }] of vinhetas.entries()) {
      const txt = 'Gerando ' + (v.lado === 'abre' ? 'a abertura' : 'o encerramento') + '…'
      const prog = (p: number) => andar('vinhetas', (i + p) / vinhetas.length, txt + ' ' + Math.round(p * 100) + '%')
      prog(0)
      prontasVin.push(await arquivosDaVinheta({ v, W: Q.w, H: Q.h, pasta: doXml, abs, prog, parar: o.parar }))
    }

  // ---- as legendas animadas: um .mov com alfa do tamanho do vídeo todo (no MP4, elas são desenhadas direto no vídeo) ----
  const legenda = o.legendas === 'video' && (o.xml || versoes.includes(undefined)) ? await legendaDoVideo() : null
  let movLeg: { nome: string; tamanho: number; caminho: string; quadros: number } | null = null
  if (legenda && doXml) {
    const nomeLeg = nomeLegenda(legenda)
    const rel = 'legendas/' + nomeLeg
    const prog = (p: number) => andar('legendas', p, 'Gerando as legendas animadas… ' + Math.round(p * 100) + '%')
    prog(0)
    movLeg = { nome: nomeLeg, caminho: abs(rel), quadros: legenda.n, tamanho: await gravarLegenda({ pasta: doXml, rel, plano: legenda, prog, parar: o.parar }) }
  }

  // ---- as legendas em arquivo de texto, com o mesmo nome do MP4 delas: os players as acham sozinhos ----
  const textos: string[] = []
  const porTexto = async (n: string, texto: string) => {
    const bytes = await saida.gravar(n, texto)
    jaBaixado({ nome: n, pasta: pasta?.name, bytes, quieto: true, ler: async () => new Blob([texto], { type: 'text/plain' }) })
    textos.push(n)
  }
  // (nos Downloads vai só o .srt, que serve em todo lugar: cada arquivo a mais é uma pergunta do navegador)
  const formatos = pasta ? (['srt', 'vtt'] as const) : (['srt'] as const)
  if (o.legendas === 'arquivo' && (o.xml || versoes.includes(undefined))) for (const f of formatos) await porTexto(nome + '_editado.' + f, textoDaLegenda(f, traducaoDoVideo()?.id))
  if (o.legendas)
    for (const d of dubs)
      // (da direita para a esquerda, a legenda da voz dublada não é desenhada no vídeo)
      if (o.xml || o.legendas === 'arquivo' || idiomaDe(d.id).tipo === 'direita') await porTexto(nome + '_editado_' + d.id + '.srt', textoDaLegenda('srt', d.id, true))
  // as traduções da voz gravada saem sempre em arquivo (e a falada também, quando a do vídeo é uma delas)
  if (o.legendas && pasta) {
    if (traducaoDoVideo()) await porTexto(nome + '_legenda_original.srt', textoDaLegenda('srt'))
    for (const { id } of useTraducoes.getState().lista) await porTexto(nome + '_legenda_' + id + '.srt', textoDaLegenda('srt', id))
  }

  // ---- 6) o plano e o XML ----
  const passoSom = doXml ? 'xml' : 'preparar'
  const ytDe = new Map(yts.map((y) => [y.it, y.arq]))
  const r = montarPlano({
    items,
    fontes,
    fps,
    caminhoDe: (n) => caminhos.get(n) || abs(n),
    arquivoBanco: (it) => {
      const v = it.v as Insert
      if (v.kind === 'yt') return ytDe.get(it) || null
      const h = hitAtual<HitPixabay>(v)
      return (h && baixados.get(h.id)) || null
    },
    stockHit: (it) => {
      const h = hitAtual<HitPixabay>(it.v as Insert)
      return h ? { id: h.id, pageURL: 'https://pixabay.com/videos/id-' + h.id + '/', video: h.large } : null
    },
    ytHit: (it) => hitAtual<HitYoutube>(it.v as Insert),
    ytInicio: (it) => ytInicio(it.v as Insert),
    motions: prontos,
    somOn: o.somOn,
    quadro: Q,
    trechos: { ranges, edDur },
    vinhetas: prontasVin,
    legenda: movLeg,
  })
  // nos momentos de impacto, o clipe da câmera encolhe até o lugar que o .mov deixa para ele
  const cenas = lista.filter((m) => MO_TPL[m.tpl].cena)
  if (doXml && cenas.length)
    r.plano.cortes = animarCortes(
      r.plano.cortes,
      cenas.map((m) => ({ inicio: Math.round(src2ed(ranges, edDur, m.srcT) * 1000) / 1000, n: Math.max(1, Math.round(m.dur * MO_FPS)), pose: (i) => poseCena(m, i / MO_FPS, QM) })),
      Q.w / QM.w,
      r.plano.inicioConteudo,
    )
  if (!r.nFalas) throw new Error('Não há falas mantidas para exportar.')
  if (r.pendentes.length) avisos.push(r.pendentes.length + ' vídeo(s) do banco ficaram de fora (não foram baixados)')
  // ---- a voz tratada: no XML, um WAV por parte no lugar do som da câmera ----
  andar(passoSom, doXml ? 0 : 1, 'Preparando o áudio…')
  const voz = await vozParaExportar()
  if (voz && doXml) {
    const marca = await marcaVoz(voz)
    const usadas = new Set(r.plano.cortes.map((c) => c.camera ?? 0))
    for (let i = 0; i < fontes.length; i++) {
      if (!usadas.has(i)) continue
      const f = fontes[i]
      // (sem tratamento, só precisa do arquivo a parte que tem palavra regravada)
      if (!voz.ligada && !voz.ia?.remendos?.some((m) => m.s < f.off + (f.dur || 0) && m.s + m.x.length / 48000 > f.off)) continue
      const nomeWav = f.name.replace(/\.[^.]+$/, '') + '_voz_' + marca + '.wav'
      const rot = 'Tratando o áudio' + (fontes.length > 1 ? ' da parte ' + (i + 1) : '') + '…'
      const w = await gravarVozTratada({
        pasta: doXml, rel: 'audio/' + nomeWav, arquivo: f.file, duracao: f.dur || 0, off: f.off, voz,
        prog: (p) => andar('xml', (0.6 * (i + p)) / fontes.length, rot + ' ' + Math.round(p * 100) + '%'), parar: o.parar,
      })
      r.plano.cameras[i].voz = { nome: nomeWav, caminho: abs('audio/' + nomeWav), duracao: w.duracao }
    }
  }
  // ---- a trilha, os efeitos e o som da abertura e do encerramento: no XML, um WAV de cada, em faixas próprias ----
  const extras = o.xml || versoes.includes(undefined) ? await sonsParaExportar() : null
  if (extras && doXml) {
    const { mix } = extras
    const destino = { pasta: doXml, parar: o.parar }
    const comCaminho = (w: { nome: string; duracao: number }, inicio: number) => ({ ...w, caminho: abs('audio/' + w.nome), inicio: r.plano.inicioConteudo + inicio })
    const daIntro: SomNoVideo[] = []
    const efeitos: SomNoVideo[] = []
    for (const e of [...mix.efeitos].sort((a, b) => a.t - b.t)) (e.vinheta ? daIntro : efeitos).push(comCaminho(await gravarEfeito(destino, e, slug(e.nome)), e.t))
    const trilha = []
    if (mix.trilha) {
      const prog = (p: number) => andar('xml', 0.6 + 0.15 * p, 'Gravando a trilha… ' + Math.round(p * 100) + '%')
      const w = await gravarTrilha({ ...destino, prog }, mix)
      trilha.push(comCaminho(w, w.inicio))
    }
    r.plano.sons = [daIntro, efeitos, trilha]
  }
  // ---- as vozes dubladas: um WAV de cada, que começa junto com o vídeo ----
  const vozes: ResultadoExportacao['vozes'] = []
  if (doXml)
    for (const [i, d] of dubs.entries()) {
      const prog = (p: number) => andar('xml', 0.75 + (0.2 * (i + p)) / dubs.length, 'Gravando a voz' + em(d) + '… ' + Math.round(p * 100) + '%')
      prog(0)
      const w = await gravarVozDublada({ pasta: doXml, prog, parar: o.parar }, await dubParaExportar(d, volumeDaVoz()), edDur, nome + '_voz_' + d.id)
      vozes.push({ voz: d.id, wav: 'audio/' + w.nome })
    }
  let xml = ''
  if (doXml) {
    andar('xml', 0.96, 'Gerando o XML…')
    xml = await exportarXml(r.plano)
    const bytes = await gravar(doXml, nomeXml, xml)
    if (dXml) {
      abertos.delete(dXml)
      dXml.pronto({ bytes, ler: async () => new Blob([xml], { type: 'application/xml' }) })
      dXml = null
    }
  }

  // ---- 7) o vídeo pronto, um para cada voz ----
  const videos: VideoExportado[] = []
  if (versoes.length) {
    const ytNomes = new Set(yts.map((y) => y.nome))
    const inserts = await insertsDoPlano(r.plano, async (n) => (ytNomes.has(n) ? null : blobs.get(n) || (pasta && (await lerArquivo(pasta, 'inserts/' + n)))))
    const nYt = inserts.filter((x) => !x.arquivo).length
    if (nYt) avisos.push(nYt + ' insert(s) do YouTube ficaram de fora do MP4 (o vídeo não está no computador)')
    for (const d of versoes) {
      const passo = 'video' + (d?.id ?? '')
      const rot = 'Gerando o vídeo' + (d ? em(d) : '')
      andar(passo, 0, rot + '…')
      const nomeMp4 = nome + '_editado' + (d ? '_' + d.id : '') + '.mp4'
      const naLista = naBandeja(nomeMp4)
      const leg = d ? (o.legendas === 'video' ? await legendaDoVideo(d.id) : null) : legenda
      const somDele = d ? await sonsParaExportar({ dub: d }) : extras
      const g = await saida.abrir(nomeMp4)
      try {
        const rm = await renderizarMp4({
          W: Q.w,
          H: Q.h,
          dur: edDur,
          vinhetas,
          cortes: r.plano.cortes,
          cameras: fontes.map((f) => ({ arquivo: f.file, enq: f.enq, off: f.off })),
          voz: d ? null : voz,
          sons: somDele,
          inserts,
          motions: lista.map((m) => ({ m, inicio: Math.round(src2ed(ranges, edDur, m.srcT) * 1000) / 1000, som: sons.get(m.id) || null })),
          legenda: leg && (await prepararLegenda(leg)),
          destino: g.destino,
          prog: (p) => {
            naLista.andar(p)
            andar(passo, p, rot + '… ' + Math.round(p * 100) + '%')
          },
          parar: o.parar,
        })
        for (const a of rm.avisos) if (!avisos.includes(a)) avisos.push(a)
      } catch (e) {
        await g.desistir()
        throw e
      }
      const arq = await g.pronto()
      const ler = pasta ? () => lerArquivo(pasta, nomeMp4) : async () => arq
      abertos.delete(naLista)
      naLista.pronto({ bytes: arq.size, ler })
      videos.push({ nome: nomeMp4, voz: d?.id ?? null, bytes: arq.size, ler })
    }
  }
  o.prog({ txt: 'Pronto', pct: 1, passo: '' })
  return {
    xml, nomeXml: o.xml ? nomeXml : '', videos, vozes, offline: o.xml ? offline : [],
    nCortes: r.plano.cortes.length,
    nInserts: [r.plano.broll, ...(r.plano.brollCamadas ?? [])].flat().length,
    nMotions: lista.length,
    vinhetas: vinhetas.map(({ v }) => v.lado),
    nSons: sons.size + (extras?.mix.efeitos.filter((e) => !e.vinheta).length ?? 0),
    trilha: !!extras?.mix.trilha,
    legendas: legenda && { mov: movLeg?.nome ?? '', bytes: movLeg?.tamanho ?? 0, noMp4: o.mp4, antigas: doXml && movLeg && (await legendasAntigas(doXml, movLeg.nome)) },
    textos,
    vozTratada: !!voz,
    youtube: o.xml ? yts.map((y) => ({ nome: y.nome, link: 'https://www.youtube.com/watch?v=' + hitAtual<HitYoutube>(y.it.v as Insert)!.id, inicio: y.ini, fim: y.fim })) : [],
    avisos,
  }
}
