// Exportação para o Premiere e o DaVinci, toda no navegador (exportarComMotions + exportar + baixarDoBanco do
// protótipo). Na pasta do projeto ficam:
//   <vídeo>.xml               a sequência (o vídeo decupado, inserts na V2, motions na V3 e os sons dos motions)
//   inserts/                  os vídeos do Pixabay e os arquivos enviados que não estavam na pasta
//   motion/                   um .mov ProRes 4444 com alfa por motion e o WAV do som dele
//   abertura/                 a abertura e o encerramento: o modelo em MP4 ou a mídia da pessoa, com o título em .mov
//   legendas/                 as legendas animadas: um .mov com alfa do tamanho do vídeo todo, que fica por cima dele
//   <vídeo>_editado.srt/.vtt  as legendas em arquivo de texto, quando a pessoa prefere assim
//   audio/                    a voz tratada (WAV) de cada parte, quando o Tratamento de áudio está ligado, a trilha e os efeitos
//   creditos_youtube.txt      créditos (CC BY) e o que baixar de cada trecho do YouTube
//   <vídeo>_editado.mp4       o MP4 final (mesmo plano do XML), renderizado no navegador
// O vídeo original não é copiado: o app procura na pasta um arquivo com o mesmo nome e tamanho.
import { CAMADAS_MAX, insDe, insRange, type HitPixabay, type HitYoutube } from '../core/inserts'
import { MO_TPL } from '../core/motion'
import { montarPlano, nomeExportacao, type ArquivoBanco, type MotionPronto, type VinhetaPronta } from '../core/plano'
import { rowKeepDur, src2ed, FPS_PADRAO } from '../core/trechos'
import type { Fala } from '../core/tipos'
import { trechoVinheta, type LadoVinheta } from '../core/vinheta'
import { trechosDoVideo } from '../editor/agora'
import { hitAtual, ytInicio, type Insert } from '../editor/buscaInserts'
import { planejarLegenda, prepararLegenda } from '../editor/legendaDesenho'
import { useLegendas } from '../editor/legendas'
import { textoDaLegenda } from '../editor/legendasArquivo'
import { moSomWav, MO_SOM_VER } from '../editor/motionSom'
import { prepararFontesMo, quadroMo } from '../editor/motionDesenho'
import { janelasDosMotions } from '../editor/motionPrevia'
import { situar } from '../editor/motionSituado'
import { olharRostos } from '../editor/rostos'
import { quadroFinal } from '../editor/enquadramento'
import { sonsParaExportar } from '../editor/sonsVideo'
import { ehVertical, useEditor } from '../editor/store'
import { vozParaExportar } from '../editor/vozEstado'
import { sondar } from '../media/ler'
import { exportarXml } from '../xml/exportarXml'
import type { SomNoVideo } from '../xml/gerarXml'
import { gravarLegenda, legendasAntigas, nomeLegenda, pesoEstimado, type LegendasAntigas } from './legendaMov'
import { descansarMontadores, moNomeArq, renderizarMov } from './motionMov'
import { renderizarMp4 } from './mp4'
import { gravar, juntarCaminho, lerArquivo, procurar } from './pasta'
import { arquivosDaVinheta } from './vinhetas'
import { gravarEfeito, gravarTrilha, gravarVozTratada, marcaVoz } from './vozWav'

export interface Progresso {
  txt: string
  pct: number
}

export interface ResultadoExportacao {
  xml: string
  nomeXml: string
  /** Nome do MP4 gravado ('' = não gerado). */
  nomeMp4: string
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

const slug = (s: unknown) =>
  String(s || 'insert')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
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
  pasta: FileSystemDirectoryHandle
  /** Caminho da pasta no disco (colado pelo usuário). */
  caminho: string
  somOn: boolean
  xml: boolean
  mp4: boolean
  /** As legendas: desenhadas no vídeo, em arquivos de texto ou fora da exportação. */
  legendas: 'video' | 'arquivo' | null
  prog: (p: Progresso) => void
  parar?: () => boolean
}

/** As legendas do vídeo como a prévia mostra: no tempo do vídeo editado e desviando dos motions (null = não há o que escrever). */
async function legendaDoVideo() {
  const { motions } = useEditor.getState()
  const video = trechosDoVideo()
  const { items, fontes, ranges, edDur } = video
  const vertical = ehVertical(fontes)
  const { w: W, h: H } = quadroFinal(vertical)
  await prepararFontesMo(motions)
  const noVideo = motions.map((m) => situar(m, video))
  const p = await planejarLegenda({ items, cfg: useLegendas.getState(), W, H, ranges, edDur, motions: janelasDosMotions(noVideo, { ranges, edDur }, quadroMo(vertical)) })
  return p.passos.some((x) => x.b >= 0) ? p : null
}
/** Mais ou menos quanto o .mov das legendas deste vídeo vai ocupar (bytes). */
export async function pesoDasLegendas(): Promise<number> {
  const p = await legendaDoVideo()
  return p ? pesoEstimado(p) : 0
}

export const exportarProjeto = (o: OpcoesExportacao): Promise<ResultadoExportacao> => exportar(o).finally(descansarMontadores)

async function exportar(o: OpcoesExportacao): Promise<ResultadoExportacao> {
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
  const avisos: string[] = []
  const offline: string[] = []
  const caminhos = new Map<string, string>()
  const abs = (rel: string) => juntarCaminho(o.caminho, rel)
  /** Os arquivos que o MP4 usa, pelo nome. */
  const blobs = new Map<string, Blob>()

  // ---- 1) o vídeo original (uma ou mais partes): procura na pasta pelo nome e tamanho ----
  o.prog({ txt: 'Procurando o vídeo na pasta do projeto…', pct: 0.02 })
  for (const f of fontes) {
    blobs.set(f.name, f.file)
    const rel = await procurar(pasta, f.name, f.size)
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
    let rel = await procurar(pasta, v.name, v.size || 0)
    if (!rel && v.file) {
      o.prog({ txt: 'Copiando ' + v.name + ' para a pasta inserts…', pct: 0.05 })
      rel = 'inserts/' + v.name
      if (!(await lerArquivo(pasta, rel, v.size))) await gravar(pasta, rel, v.file)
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
    const nome = 'pixabay_' + h.id + (slug(v.q) ? '_' + slug(v.q) : '') + '.mp4'
    const rel = 'inserts/' + nome
    o.prog({ txt: 'Baixando do Pixabay ' + (k + 1) + ' de ' + stock.length + ': ' + nome + '…', pct: 0.05 + (0.15 * k) / stock.length })
    try {
      let arq: Blob | null = await lerArquivo(pasta, rel)
      if (!arq || !arq.size) {
        if (!h.large) throw new Error('o Pixabay não informou o arquivo')
        const r = await fetch(h.large)
        if (!r.ok) throw new Error('o Pixabay respondeu ' + r.status)
        arq = await r.blob()
        await gravar(pasta, rel, arq)
      }
      blobs.set(nome, arq)
      const s = await sondar(arq)
      URL.revokeObjectURL(s.url)
      baixados.set(h.id, { id: h.id, nome, tamanho: arq.size, largura: s.w || 1920, altura: s.h || 1080, duracao: s.dur || h.duration || 0 })
    } catch (e) {
      avisos.push('não deu para baixar ' + nome + ' (' + ((e as Error).message || e) + ')')
    }
  }
  for (const a of baixados.values()) caminhos.set(a.nome, abs('inserts/' + a.nome))

  // ---- 4) YouTube: entra no XML apontando para inserts/<nome>; o arquivo de créditos diz o que baixar ----
  const yts: { it: Fala; nome: string; ini: number; fim: number; arq: ArquivoBanco }[] = []
  for (const it of falas) {
    const v = it.v as Insert
    if (v.kind !== 'yt' || !hitAtual<HitYoutube>(v)) continue
    const nome = ytNomeArq(v)
    const rg = insRange(it, fontes, fps)
    const dur = rg ? Math.min(60, rg[1] - rg[0] + 1) : 5
    const ini = ytInicio(v)
    yts.push({ it, nome, ini, fim: ini + dur, arq: { id: '', nome, tamanho: 0, largura: 1920, altura: 1080, duracao: Math.round(dur * 1000) / 1000 } })
    caminhos.set(nome, abs('inserts/' + nome))
  }
  if (yts.length) await gravar(pasta, 'creditos_youtube.txt', ytCreditos(yts))

  // ---- 5) motions: .mov com alfa e o som (WAV), em motion/ (o que já está lá com o mesmo conteúdo não renderiza de novo) ----
  // Só o MP4: os motions são desenhados direto no vídeo (sem .mov); os sons entram no áudio.
  // (onde a prévia ainda não procurou os rostos: cada motion sai longe deles)
  const veRosto = (u: number) => o.prog({ txt: 'Vendo onde o rosto aparece, para os motions desviarem…', pct: 0.17 + 0.03 * u })
  await olharRostos(motions, video, veRosto, o.parar)
  const lista = motions.map((m) => situar(m, video)).sort((a, b) => a.srcT - b.srcT)
  const QM = quadroMo(ehVertical(fontes))
  const prontos: MotionPronto[] = []
  const sons = new Map<string, AudioBuffer>()
  const legenda = o.legendas === 'video' && (o.xml || o.mp4) ? await legendaDoVideo() : null
  /** Até onde vai, na barra, o que é feito antes do XML e do MP4. */
  const fimArquivos = o.xml ? (o.mp4 ? 0.55 : 0.9) : 0.2
  // os motions, a abertura com o encerramento e as legendas dividem este pedaço pelo tempo que cada um costuma levar (medido, em segundos)
  const demora = [lista.reduce((a, m) => a + m.dur * 2.6, 0), vinhetas.reduce((a, { v }) => a + v.dur * 3.8, 0), legenda ? legenda.n / 115 : 0]
  const porSegundo = (fimArquivos - 0.2) / (demora[0] + demora[1] + demora[2] || 1)
  const fimMotions = 0.2 + demora[0] * porSegundo
  const fimVinhetas = fimMotions + demora[1] * porSegundo
  for (let i = 0; i < lista.length; i++) {
    const m = lista[i]
    const nome = moNomeArq(m, QM)
    const rel = 'motion/' + nome + '.mov'
    const passo = (fimMotions - 0.2) / lista.length
    const base = 0.2 + passo * i
    const rot = 'Gerando motion ' + (i + 1) + ' de ' + lista.length + ' (' + MO_TPL[m.tpl].n + ')…'
    o.prog({ txt: rot, pct: base })
    let tamanho = 0
    if (o.xml) {
      tamanho = (await lerArquivo(pasta, rel))?.size || 0
      if (!tamanho) {
        const dados = await renderizarMov(m, QM, (p) => o.prog({ txt: rot, pct: base + passo * p * 0.95 }), o.parar)
        tamanho = await gravar(pasta, rel, dados)
      }
    }
    const pronto: MotionPronto = { m, arq: { nome: nome + '.mov', tamanho, caminho: abs(rel) } }
    if (o.somOn && m.som !== false) {
      try {
        const w = await moSomWav(m, QM)
        if (w) {
          sons.set(m.id, w.buf)
          if (o.xml) {
            const nSom = nome + '_som' + MO_SOM_VER + '.wav'
            const tam = (await lerArquivo(pasta, 'motion/' + nSom))?.size || (await gravar(pasta, 'motion/' + nSom, w.blob))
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
  if (o.xml)
    for (const [i, { v }] of vinhetas.entries()) {
      const txt = 'Gerando ' + (v.lado === 'abre' ? 'a abertura' : 'o encerramento') + '…'
      const pct = (p: number) => fimMotions + ((fimVinhetas - fimMotions) * (i + p)) / vinhetas.length
      const prog = (p: number) => o.prog({ txt: txt + ' ' + Math.round(p * 100) + '%', pct: pct(p) })
      o.prog({ txt, pct: pct(0) })
      prontasVin.push(await arquivosDaVinheta({ v, W: Q.w, H: Q.h, pasta, abs, prog, parar: o.parar }))
    }

  // ---- as legendas animadas: um .mov com alfa do tamanho do vídeo todo (no MP4, elas são desenhadas direto no vídeo) ----
  let movLeg: { nome: string; tamanho: number; caminho: string; quadros: number } | null = null
  if (legenda && o.xml) {
    const nomeLeg = nomeLegenda(legenda)
    const rel = 'legendas/' + nomeLeg
    const prog = (p: number) => o.prog({ txt: 'Gerando as legendas animadas… ' + Math.round(p * 100) + '%', pct: fimVinhetas + (fimArquivos - fimVinhetas) * p })
    prog(0)
    movLeg = { nome: nomeLeg, caminho: abs(rel), quadros: legenda.n, tamanho: await gravarLegenda({ pasta, rel, plano: legenda, prog, parar: o.parar }) }
  }

  // ---- 6) o plano e o XML ----
  const nome = nomeExportacao(fontes)
  const textos: string[] = []
  if (o.legendas === 'arquivo')
    for (const f of ['srt', 'vtt'] as const) {
      // (o mesmo nome do MP4: os players acham a legenda sozinhos)
      const n = nome + '_editado.' + f
      await gravar(pasta, n, textoDaLegenda(f))
      textos.push(n)
    }
  const pastaAbs = (n: string) => caminhos.get(n) || abs(n)
  const ytDe = new Map(yts.map((y) => [y.it, y.arq]))
  const r = montarPlano({
    items,
    fontes,
    fps,
    caminhoDe: pastaAbs,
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
  if (!r.nFalas) throw new Error('Não há falas mantidas para exportar.')
  if (r.pendentes.length) avisos.push(r.pendentes.length + ' vídeo(s) do banco ficaram de fora (não foram baixados)')
  // ---- a voz tratada: no XML, um WAV por parte no lugar do som da câmera ----
  if (useEditor.getState().audio.ligado) o.prog({ txt: 'Preparando o áudio…', pct: fimArquivos })
  const voz = await vozParaExportar()
  if (voz && o.xml) {
    const marca = await marcaVoz(voz)
    const usadas = new Set(r.plano.cortes.map((c) => c.camera ?? 0))
    for (let i = 0; i < fontes.length; i++) {
      if (!usadas.has(i)) continue
      const f = fontes[i]
      // (sem tratamento, só precisa do arquivo a parte que tem palavra regravada)
      if (!voz.ligada && !voz.ia?.remendos?.some((m) => m.s < f.off + (f.dur || 0) && m.s + m.x.length / 48000 > f.off)) continue
      const nomeWav = f.name.replace(/\.[^.]+$/, '') + '_voz_' + marca + '.wav'
      const rot = 'Tratando o áudio' + (fontes.length > 1 ? ' da parte ' + (i + 1) : '') + '…'
      o.prog({ txt: rot, pct: fimArquivos })
      const w = await gravarVozTratada({
        pasta, rel: 'audio/' + nomeWav, arquivo: f.file, duracao: f.dur || 0, off: f.off, voz,
        prog: (p) => o.prog({ txt: rot + ' ' + Math.round(p * 100) + '%', pct: fimArquivos }), parar: o.parar,
      })
      r.plano.cameras[i].voz = { nome: nomeWav, caminho: abs('audio/' + nomeWav), duracao: w.duracao }
    }
  }
  // ---- a trilha, os efeitos e o som da abertura e do encerramento: no XML, um WAV de cada, em faixas próprias ----
  const extras = await sonsParaExportar()
  if (extras && o.xml) {
    const { mix } = extras
    const destino = { pasta, parar: o.parar }
    const comCaminho = (w: { nome: string; duracao: number }, inicio: number) => ({ ...w, caminho: abs('audio/' + w.nome), inicio: r.plano.inicioConteudo + inicio })
    const daIntro: SomNoVideo[] = []
    const efeitos: SomNoVideo[] = []
    for (const e of [...mix.efeitos].sort((a, b) => a.t - b.t)) (e.vinheta ? daIntro : efeitos).push(comCaminho(await gravarEfeito(destino, e, slug(e.nome)), e.t))
    const trilha = []
    if (mix.trilha) {
      const prog = (p: number) => o.prog({ txt: 'Gravando a trilha… ' + Math.round(p * 100) + '%', pct: fimArquivos })
      const w = await gravarTrilha({ ...destino, prog }, mix)
      trilha.push(comCaminho(w, w.inicio))
    }
    r.plano.sons = [daIntro, efeitos, trilha]
  }
  let xml = ''
  const nomeXml = nome + '.xml'
  if (o.xml) {
    o.prog({ txt: 'Gerando o XML…', pct: fimArquivos })
    xml = await exportarXml(r.plano)
    await gravar(pasta, nomeXml, xml)
  }

  // ---- 7) o MP4 final ----
  let nomeMp4 = ''
  if (o.mp4) {
    nomeMp4 = nome + '_editado.mp4'
    const ini = o.xml ? fimArquivos + 0.02 : 0.2
    o.prog({ txt: 'Renderizando o MP4…', pct: ini })
    const ehImagem = (n: string) => /\.(jpe?g|png|psd|ai|tiff?|bmp|webp|gif)$/i.test(n)
    const ytNomes = new Set(yts.map((y) => y.nome))
    // a camada de baixo primeiro: no MP4, cada camada é desenhada por cima da anterior
    const comCamada = [r.plano.broll, ...(r.plano.brollCamadas ?? [])].flatMap((lista, camada) => lista.map((b) => ({ b, camada })))
    const inserts = await Promise.all(
      comCamada.map(async ({ b, camada }) => ({
        inicio: b.inicio,
        // colada na seguinte com transição: continua por baixo dela
        fim: b.fim + (b.alem || 0),
        imagem: ehImagem(b.nome),
        enq: b.enq,
        op: b.op,
        efeito: b.efeito,
        fimEfeito: b.fim,
        audio: b.audio,
        volume: b.volume,
        desde: b.desde,
        transicoes: b.transicoes,
        camada,
        arquivo: ytNomes.has(b.nome) ? null : blobs.get(b.nome) || (await lerArquivo(pasta, 'inserts/' + b.nome)),
      })),
    )
    const nYt = inserts.filter((x) => !x.arquivo).length
    if (nYt) avisos.push(nYt + ' insert(s) do YouTube ficaram de fora do MP4 (o vídeo não está no computador)')
    const fh = await (await pasta.getFileHandle(nomeMp4, { create: true })).createWritable()
    try {
      const rm = await renderizarMp4({
        W: Q.w,
        H: Q.h,
        dur: edDur,
        vinhetas,
        cortes: r.plano.cortes,
        cameras: fontes.map((f) => ({ arquivo: f.file, enq: f.enq, off: f.off })),
        voz,
        sons: extras,
        inserts,
        motions: lista.map((m) => ({ m, inicio: Math.round(src2ed(ranges, edDur, m.srcT) * 1000) / 1000, som: sons.get(m.id) || null })),
        legenda: legenda && (await prepararLegenda(legenda)),
        destino: fh,
        prog: (p) => o.prog({ txt: 'Renderizando o MP4… ' + Math.round(p * 100) + '%', pct: ini + (0.99 - ini) * p }),
        parar: o.parar,
      })
      avisos.push(...rm.avisos)
    } catch (e) {
      await fh.abort().catch(() => undefined)
      await pasta.removeEntry(nomeMp4).catch(() => undefined)
      throw e
    }
  }
  o.prog({ txt: 'Pronto', pct: 1 })
  return {
    xml, nomeXml: o.xml ? nomeXml : '', nomeMp4, offline: o.xml ? offline : [],
    nCortes: r.plano.cortes.length,
    nInserts: [r.plano.broll, ...(r.plano.brollCamadas ?? [])].flat().length,
    nMotions: lista.length,
    vinhetas: vinhetas.map(({ v }) => v.lado),
    nSons: sons.size + (extras?.mix.efeitos.filter((e) => !e.vinheta).length ?? 0),
    trilha: !!extras?.mix.trilha,
    legendas: legenda && { mov: movLeg?.nome ?? '', bytes: movLeg?.tamanho ?? 0, noMp4: o.mp4, antigas: movLeg && (await legendasAntigas(pasta, movLeg.nome)) },
    textos,
    vozTratada: !!voz,
    youtube: yts.map((y) => ({ nome: y.nome, link: 'https://www.youtube.com/watch?v=' + hitAtual<HitYoutube>(y.it.v as Insert)!.id, inicio: y.ini, fim: y.fim })),
    avisos,
  }
}
