// A exportação, toda no navegador: o vídeo pronto (MP4) e o projeto para o Premiere e o DaVinci (exportarComMotions + exportar +
// baixarDoBanco do protótipo). Só o vídeo pronto pode sair sem uma pasta: ele vai para os Downloads. Na pasta do projeto ficam:
//   <vídeo>_editado.mp4       o vídeo pronto (mesmo plano do XML), um por idioma da voz: _editado_en.mp4 é o dublado em inglês
//   <vídeo>_editado.srt/.vtt  a legenda dele em arquivo de texto, quando a pessoa prefere assim
//   <vídeo>_legenda_en.srt    a legenda da voz gravada, traduzida (é assim que o YouTube recebe os outros idiomas)
//   <vídeo>.xml               a sequência (o vídeo decupado, inserts na V2, motions na V3 e os sons dos motions), uma por idioma da voz:
//                             <vídeo>_en.xml já vem com a voz dublada, a legenda, os motions e a abertura em inglês
//   inserts/                  as mídias que não estavam na pasta
//   motion/                   um .mov ProRes 4444 com alfa por motion e o WAV do som dele
//   abertura/                 a abertura e o encerramento: o modelo em MP4 ou a mídia da pessoa, com o título em .mov
//   legendas/                 as legendas animadas: um .mov com alfa do tamanho do vídeo todo, que fica por cima dele
//   efeitos/                  os blocos do vídeo com um efeito que muda a imagem: um MP4 de cada, já com ele, por cima da gravação; e as mídias
//                             com um desses efeitos, cada uma num clipe que fica no lugar dela
//   audio/                    a voz tratada (WAV) de cada parte, quando o Tratamento da Voz está ligado, a trilha, os efeitos e a voz
//                             dublada em cada idioma
// Os vídeos curtos (Reels e Shorts) saem por exportar/clipe.ts. O vídeo original não é copiado: para o XML, o app procura na pasta um
// arquivo com o mesmo nome e tamanho.
import { CAMADAS_MAX, insDe } from '../core/inserts'
import { MO_FPS, MO_TPL, type Motion } from '../core/motion'
import { montarPlano, nomeExportacao, type EntradaPlano, type MotionPronto, type VinhetaPronta } from '../core/plano'
import { rowKeepDur, src2ed, FPS_PADRAO } from '../core/trechos'
import type { Fala, Intervalo } from '../core/tipos'
import { temCamera, temPintura } from '../core/efeitosVideo'
import { trechoVinheta, type LadoVinheta, type Vinheta } from '../core/vinheta'
import { trechosDoVideo } from '../editor/agora'
import type { Insert } from '../editor/buscaInserts'
import { legendaDoVideo } from '../editor/cenaFinal'
import { comecarDownload, jaBaixado, type Baixando } from '../editor/downloads'
import { dublagem, type Dublagem } from '../editor/dubEstado'
import { prepararLegenda, type PlanoLeg } from '../editor/legendaDesenho'
import { textoDaLegenda } from '../editor/legendasArquivo'
import { idiomaDe, soEmArquivo, traducaoDoVideo, useTraducoes } from '../editor/legendasIdiomas'
import { moSomWav, MO_SOM_VER } from '../editor/motionSom'
import { poseCena, prepararFontesMo, quadroMo } from '../editor/motionDesenho'
import { olharRostos } from '../editor/rostos'
import { quadroFinal } from '../editor/enquadramento'
import { midiasPorCamada } from '../editor/juntas'
import { sonsParaExportar } from '../editor/sonsVideo'
import { ehVertical, useEditor } from '../editor/store'
import { linguaDaTela, situarNoIdioma, vinhetasNoIdioma } from '../editor/telaTraduzida'
import { vozParaExportar } from '../editor/vozEstado'
import { exportarXml } from '../xml/exportarXml'
import type { PlanoXml, SomNoVideo, Tratado } from '../xml/gerarXml'
import { animarCortes } from './cenasXml'
import { animarTratados, cameraDosCortes, duracaoTratada } from './efeitosCortes'
import { gravarTratados } from './efeitosXml'
import { duracaoPintada, ehImagem, midiasComEfeitos } from './midiasXml'
import { gravarLegenda, legendasAntigas, nomeLegenda, pesoEstimado, type LegendasAntigas } from './legendaMov'
import { descansarMontadores, moNomeArq, renderizarMov } from './motionMov'
import { renderizarMp4, type InsertMp4 } from './mp4'
import { gravar, juntarCaminho, lerArquivo, procurar } from './pasta'
import { naPasta, nosDownloads } from './saida'
import { arquivosDaVinheta } from './vinhetas'
import { gravarEfeito, gravarTrilha, gravarVozDublada, gravarVozNaVelocidade, gravarVozTratada, marcaVoz } from './vozWav'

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
  /** As legendas estão desenhadas nele. */
  comLegendas: boolean
  ler: () => Promise<Blob | null>
}

/** Um projeto para o Premiere e o DaVinci. */
export interface ProjetoExportado {
  nome: string
  voz: string | null
  xml: string
  bytes: number
  /** As legendas animadas dele, por cima do vídeo: o .mov em legendas/ (null = sem). */
  legendas: { nome: string; bytes: number } | null
}

export interface ResultadoExportacao {
  projetos: ProjetoExportado[]
  videos: VideoExportado[]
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
  /** As legendas animadas de exportações anteriores que continuam na pasta. */
  antigas: LegendasAntigas | null
  /** Os arquivos de texto da legenda (.srt e .vtt). */
  textos: string[]
  /** A voz saiu com o Tratamento da Voz. */
  vozTratada: boolean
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
        fx: b.fx,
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

/** Um vídeo que sai: o da voz gravada (null) ou o de uma dublagem. */
type Versao = Dublagem | null
/** O que o nome dos arquivos dele leva no fim, e o que a tela diz. */
const noFim = (d: Versao) => (d ? '_' + d.id : '')
const em = (d: Versao) => (d ? ' em ' + idiomaDe(d.id).n.toLowerCase() : '')
/** Um pedaço do trabalho: quanto costuma levar (medido, em segundos) e em que passo da lista ele está. */
interface Fase {
  id: string
  passo: Passo
  s: number
}
const r3 = (x: number) => Math.round(x * 1000) / 1000

async function exportar(o: OpcoesExportacao, abertos: Set<Baixando>): Promise<ResultadoExportacao> {
  const { items, fontes, motions } = useEditor.getState()
  const fps = fontes[0]?.fps || FPS_PADRAO
  const video = trechosDoVideo()
  const { ranges, edDur } = video
  const Q = quadroFinal(ehVertical(fontes))
  const QM = quadroMo(ehVertical(fontes))
  const vinhetasDe = (d: Versao) =>
    vinhetasNoIdioma(d?.id).flatMap((v): { v: Vinheta; r: Intervalo }[] => {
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
  const versoes: Versao[] = [...(o.vozes.includes(null) || !dubs.length ? [null] : []), ...dubs]
  const avisos: string[] = []
  const offline: string[] = []
  const caminhos = new Map<string, string>()
  const abs = (rel: string) => (o.xml ? juntarCaminho(o.caminho, rel) : rel)
  /** Os arquivos que o MP4 usa, pelo nome. */
  const blobs = new Map<string, Blob>()

  /** Quanto do vídeo gravado e das mídias tem um efeito que muda a imagem (s): cada um desses pedaços sai num clipe já com ele. */
  const comEfeito = ranges.reduce((a, r) => a + (!r.vazio && temPintura(r.fx) ? (r.e - r.s) / (r.vel ?? 1) : 0), 0)
  const midiasFx = duracaoPintada(midiasPorCamada({ items, fontes, fps, ranges, edDur }).flat().map(({ v, rg }) => ({ fx: v.fx, inicio: rg[0], fim: rg[1] })))
  // ---- os passos: cada um ocupa na barra o tempo que costuma levar. Do segundo projeto em diante, cada projeto é um passo só ----
  const lados = vinhetasDe(null).map(({ v }) => (v.lado === 'abre' ? 'Abertura' : 'encerramento')).join(' e ')
  const doProjeto = (d: Versao, i: number): Fase[] => {
    const fase = (id: string, n: string, s: number): Fase => ({ id: id + noFim(d), passo: i ? { id: 'projeto' + noFim(d), n: 'Projeto' + em(d) } : { id, n }, s })
    // (com os textos no mesmo idioma de um projeto que já saiu, os motions e a abertura já estão na pasta)
    const novos = versoes.slice(0, i).every((x) => linguaDaTela(x?.id) !== linguaDaTela(d?.id)) ? 1 : 0.02
    return [
      ...(comEfeito + midiasFx && !i ? [fase('efeitos', 'Efeitos do vídeo', 1 + (comEfeito + midiasFx) * 0.5)] : []),
      ...(motions.length ? [fase('motions', motions.length === 1 ? 'O motion, com fundo transparente' : motions.length + ' motions, com fundo transparente', novos * motions.reduce((a, m) => a + m.dur * 2.6, 0))] : []),
      ...(lados ? [fase('vinhetas', lados[0].toUpperCase() + lados.slice(1), novos * vinhetasDe(null).reduce((a, { v }) => a + v.dur * 3.8, 0))] : []),
      ...(o.legendas === 'video' && !soEmArquivo(d?.id ?? traducaoDoVideo()?.id) ? [fase('legendas', 'Legendas animadas', edDur * 0.26)] : []),
      fase('xml', 'Áudio e XML', 2 + edDur * 0.05),
    ]
  }
  const fases: Fase[] = [
    { id: 'preparar', passo: { id: 'preparar', n: o.xml ? 'Arquivos do projeto' : 'Preparação' }, s: 4 },
    ...(o.xml ? versoes.flatMap(doProjeto) : []),
    ...(o.mp4 ? versoes.map((d): Fase => ({ id: 'video' + noFim(d), passo: { id: 'video' + noFim(d), n: d ? 'Vídeo' + em(d) : 'Vídeo em MP4' }, s: 1 + edDur * 0.5 })) : []),
  ]
  o.passos?.([...new Map(fases.map(({ passo }) => [passo.id, passo])).values()])
  const total = fases.reduce((a, f) => a + f.s, 0)
  /** Onde a barra está com u (0 a 1) desta fase feito. */
  const naBarra = (id: string, u: number) => {
    let ja = 0
    for (const f of fases) {
      if (f.id === id) return (0.995 * (ja + f.s * Math.max(0, Math.min(1, u)))) / total
      ja += f.s
    }
    return 0.995
  }
  const naBandeja = (n: string) => {
    const d = comecarDownload({ nome: n, pasta: pasta?.name, parar: o.cancelar })
    abertos.add(d)
    return d
  }
  /** O XML que está sendo feito, na bandeja de downloads, e de onde até onde da barra ele vai. */
  let xmlDeAgora: { d: Baixando; de: number; ate: number } | null = null
  const nomeXml = (d: Versao) => nome + noFim(d) + '.xml'
  const comecarXml = (d: Versao, de: number) => (xmlDeAgora = { d: naBandeja(nomeXml(d)), de, ate: naBarra('xml' + noFim(d), 1) })
  if (o.xml) comecarXml(versoes[0], 0)
  const andar = (fase: string, u: number, txt: string) => {
    const pct = naBarra(fase, u)
    o.prog({ txt, pct, passo: fases.find((f) => f.id === fase)?.passo.id ?? '' })
    if (xmlDeAgora) xmlDeAgora.d.andar((pct - xmlDeAgora.de) / (xmlDeAgora.ate - xmlDeAgora.de))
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

  // ---- 3) o que está na tela de cada vídeo, no idioma dele ----
  // (onde a prévia ainda não procurou os rostos: cada motion sai longe deles)
  await olharRostos(motions, video, (u) => andar('preparar', 0.6 + 0.4 * u, 'Vendo onde o rosto aparece, para os motions desviarem…'), o.parar)
  confere()
  const telas = new Map(versoes.map((d) => [d, { lista: motions.map((m) => situarNoIdioma(m, video, d?.id)).sort((a, b) => src2ed(ranges, edDur, a.srcT) - src2ed(ranges, edDur, b.srcT) || a.srcT - b.srcT), vinhetas: vinhetasDe(d) }]))
  const legendas = new Map<Versao, PlanoLeg | null>()
  const legendaDe = async (d: Versao) => {
    if (!legendas.has(d)) legendas.set(d, o.legendas === 'video' ? await legendaDoVideo(d?.id) : null)
    return legendas.get(d)!
  }
  /** O som de cada motion, pelo nome do arquivo dele: igual em dois idiomas, é feito uma vez só. */
  const sons = new Map<string, Awaited<ReturnType<typeof moSomWav>>>()
  const somDo = async (m: Motion, i: number) => {
    if (!o.somOn || m.som === false) return null
    const k = moNomeArq(m, QM)
    if (!sons.has(k))
      try {
        sons.set(k, await moSomWav(m, QM))
      } catch (e) {
        sons.set(k, null)
        avisos.push('o som do motion ' + (i + 1) + ' não foi gravado (' + ((e as Error).message || e) + ')')
      }
    return sons.get(k)!
  }

  // ---- as legendas em arquivo de texto, com o mesmo nome do MP4 delas: os players as acham sozinhos ----
  const textos: string[] = []
  const porTexto = async (n: string, texto: string) => {
    const bytes = await saida.gravar(n, texto)
    jaBaixado({ nome: n, pasta: pasta?.name, bytes, quieto: true, ler: async () => new Blob([texto], { type: 'text/plain' }) })
    textos.push(n)
  }
  for (const d of versoes) {
    const id = d?.id ?? traducaoDoVideo()?.id
    // (da direita para a esquerda, a legenda não é desenhada no vídeo)
    if (!o.legendas || !(o.legendas === 'arquivo' || soEmArquivo(id) || (d && o.xml))) continue
    // (nos Downloads vai só o .srt, que serve em todo lugar: cada arquivo a mais é uma pergunta do navegador)
    for (const f of pasta && !d ? (['srt', 'vtt'] as const) : (['srt'] as const)) await porTexto(nome + '_editado' + noFim(d) + '.' + f, textoDaLegenda(f, id, !!d))
  }
  // as traduções da voz gravada saem sempre em arquivo (e a falada também, quando a do vídeo é uma delas)
  if (o.legendas && pasta) {
    if (traducaoDoVideo()) await porTexto(nome + '_legenda_original.srt', textoDaLegenda('srt'))
    for (const { id } of useTraducoes.getState().lista) await porTexto(nome + '_legenda_' + id + '.srt', textoDaLegenda('srt', id))
  }

  // ---- 4) o plano: os cortes e as mídias são os mesmos em todos os idiomas ----
  const planoDe = (x: Pick<EntradaPlano, 'motions' | 'vinhetas' | 'legenda'>) =>
    montarPlano({
      items,
      fontes,
      fps,
      caminhoDe: (n) => caminhos.get(n) || abs(n),
      somOn: o.somOn,
      quadro: Q,
      trechos: { ranges, edDur },
      ...x,
    })
  const { lista: motionsDele } = telas.get(versoes[0])!
  const r = planoDe({ motions: motionsDele.map((m) => ({ m, arq: { nome: '', tamanho: 0, caminho: '' } })) })
  if (!r.nFalas) throw new Error('Não há falas mantidas para exportar.')

  if (!doXml) andar('preparar', 1, 'Preparando o áudio…')
  /** A voz gravada, tratada (null = como foi gravada), e a trilha, os efeitos e o som da abertura e do encerramento. */
  const voz = versoes.includes(null) ? await vozParaExportar() : null
  const extras = o.xml || versoes.includes(null) ? await sonsParaExportar() : null

  // ---- 5) os projetos, um para cada voz ----
  let sonsDoXml: SomNoVideo[][] | undefined
  /** Os blocos com efeitos: os mesmos em todos os idiomas. */
  let tratados: Tratado[] | undefined
  const projeto = async (naDele: FileSystemDirectoryHandle, d: Versao): Promise<ProjetoExportado> => {
    const { lista, vinhetas } = telas.get(d)!
    const anda = (fase: string, u: number, txt: string) => andar(fase + noFim(d), u, txt)

    // os efeitos que mudam a imagem: do segundo projeto em diante os clipes já estão na pasta
    const progFx = (u: number) => {
      if (d === versoes[0]) anda('efeitos', u, 'Gerando os efeitos… ' + Math.round(u * 100) + '%')
    }
    const doVideo = comEfeito / (comEfeito + midiasFx || 1)
    if (comEfeito && !tratados && duracaoTratada(r.plano.cortes)) {
      progFx(0)
      tratados = await gravarTratados({
        pasta: naDele, abs, cortes: r.plano.cortes, cameras: fontes.map((f) => ({ arquivo: f.file, enq: f.enq, off: f.off })), W: Q.w, H: Q.h, comeco: r.plano.inicioConteudo, prog: (p) => progFx(p * doVideo), parar: o.parar,
      })
    }
    // (as mídias deste projeto: um momento de impacto pode cortar uma em outro ponto)
    const midias = await midiasComEfeitos(planoDe({ motions: lista.map((m) => ({ m, arq: { nome: '', tamanho: 0, caminho: '' } })) }).plano, {
      pasta: naDele, abs, Q, arquivoDe: async (n) => blobs.get(n) || (await lerArquivo(naDele, 'inserts/' + n)), prog: (p) => progFx(doVideo + p * (1 - doVideo)), parar: o.parar,
      aviso: (a) => void (avisos.includes(a) || avisos.push(a)),
    })

    // os motions: .mov com alfa e o som (WAV), em motion/ (o que já está lá com o mesmo conteúdo não renderiza de novo)
    const prontos: MotionPronto[] = []
    for (const [i, m] of lista.entries()) {
      const nomeMo = moNomeArq(m, QM)
      const rel = 'motion/' + nomeMo + '.mov'
      const rot = 'Gerando motion ' + (i + 1) + ' de ' + lista.length + ' (' + MO_TPL[m.tpl].n + ')…'
      anda('motions', i / lista.length, rot)
      let tamanho = (await lerArquivo(naDele, rel))?.size || 0
      if (!tamanho) {
        const dados = await renderizarMov(m, QM, (p) => anda('motions', (i + p * 0.95) / lista.length, rot), o.parar)
        tamanho = await gravar(naDele, rel, dados)
      }
      const pronto: MotionPronto = { m, arq: { nome: nomeMo + '.mov', tamanho, caminho: abs(rel) } }
      const w = await somDo(m, i)
      if (w) {
        const nSom = nomeMo + '_som' + MO_SOM_VER + '.wav'
        const tam = (await lerArquivo(naDele, 'motion/' + nSom))?.size || (await gravar(naDele, 'motion/' + nSom, w.blob))
        pronto.som = { nome: nSom, caminho: abs('motion/' + nSom), tamanho: tam, duracao: r3(w.duracao) }
      }
      prontos.push(pronto)
    }

    // a abertura e o encerramento, em abertura/
    const prontasVin: VinhetaPronta[] = []
    for (const [i, { v }] of vinhetas.entries()) {
      const txt = 'Gerando ' + (v.lado === 'abre' ? 'a abertura' : 'o encerramento') + '…'
      const prog = (p: number) => anda('vinhetas', (i + p) / vinhetas.length, txt + ' ' + Math.round(p * 100) + '%')
      prog(0)
      prontasVin.push(await arquivosDaVinheta({ v, W: Q.w, H: Q.h, pasta: naDele, abs, prog, parar: o.parar }))
    }

    // as legendas animadas: um .mov com alfa do tamanho do vídeo todo
    const legenda = await legendaDe(d)
    let movLeg: { nome: string; tamanho: number; caminho: string; quadros: number } | null = null
    if (legenda) {
      const nomeLeg = nomeLegenda(legenda)
      const rel = 'legendas/' + nomeLeg
      const prog = (p: number) => anda('legendas', p, 'Gerando as legendas animadas… ' + Math.round(p * 100) + '%')
      prog(0)
      movLeg = { nome: nomeLeg, caminho: abs(rel), quadros: legenda.n, tamanho: await gravarLegenda({ pasta: naDele, rel, plano: legenda, prog, parar: o.parar }) }
    }

    const { plano } = planoDe({ motions: prontos, vinhetas: prontasVin, legenda: movLeg })
    Object.assign(plano, midias)
    plano.nome = nome + noFim(d)
    // nos momentos de impacto, o clipe da câmera encolhe até o lugar que o .mov deixa para ele; e os efeitos de câmera de cada bloco vão nele também
    const cenas = lista.filter((m) => MO_TPL[m.tpl].cena)
    if (cenas.length) await prepararFontesMo(cenas)
    const noXml = cenas.map((m) => ({ inicio: r3(src2ed(ranges, edDur, m.srcT)), n: Math.max(1, Math.round(m.dur * MO_FPS)), pose: (i: number) => poseCena(m, i / MO_FPS, QM) }))
    if (tratados?.length) plano.tratados = cenas.length ? animarTratados(tratados, noXml, Q.w / QM.w, plano.inicioConteudo) : tratados
    if (cenas.length || plano.cortes.some((c) => temCamera(c.fx))) plano.cortes = animarCortes(plano.cortes, noXml, Q.w / QM.w, plano.inicioConteudo, cameraDosCortes(plano.cortes, Q.w, Q.h))

    // a voz: a dublada é um WAV só, no lugar do som da câmera; a gravada e tratada, um WAV por parte, com os cortes dela
    anda('xml', 0, 'Preparando o áudio…')
    if (d) {
      const prog = (p: number) => anda('xml', 0.6 * p, 'Gravando a voz' + em(d) + '… ' + Math.round(p * 100) + '%')
      const falas = (await sonsParaExportar({ dub: d }))!.mix.efeitos.filter((e) => e.som === 'dub')
      const w = await gravarVozDublada({ pasta: naDele, prog, parar: o.parar }, falas, edDur, nome + '_voz_' + d.id)
      plano.voz = { ...w, caminho: abs('audio/' + w.nome) }
    } else if (voz) {
      const marca = await marcaVoz(voz)
      const usadas = new Set(plano.cortes.filter((c) => !c.vel).map((c) => c.camera ?? 0))
      for (let i = 0; i < fontes.length; i++) {
        if (!usadas.has(i)) continue
        const f = fontes[i]
        // (sem tratamento, só precisa do arquivo a parte que tem palavra regravada)
        if (!voz.ligada && !voz.ia?.remendos?.some((m) => m.s < f.off + (f.dur || 0) && m.s + m.x.length / 48000 > f.off)) continue
        const nomeWav = f.name.replace(/\.[^.]+$/, '') + '_voz_' + marca + '.wav'
        const rot = 'Tratando o áudio' + (fontes.length > 1 ? ' da parte ' + (i + 1) : '') + '…'
        const w = await gravarVozTratada({
          pasta: naDele, rel: 'audio/' + nomeWav, arquivo: f.file, duracao: f.dur || 0, off: f.off, voz,
          prog: (p) => anda('xml', (0.6 * (i + p)) / fontes.length, rot + ' ' + Math.round(p * 100) + '%'), parar: o.parar,
        })
        plano.cameras[i].voz = { nome: nomeWav, caminho: abs('audio/' + nomeWav), duracao: w.duracao }
      }
    }
    // (os blocos com outra velocidade: a voz deles vai num WAV à parte, já no passo de cada um)
    const outroPasso = d ? [] : plano.cortes.filter((c) => c.vel)
    if (outroPasso.length) {
      const prog = (p: number) => anda('xml', 0.6, 'Gravando a voz dos blocos com outra velocidade… ' + Math.round(p * 100) + '%')
      const partes = fontes.map((f) => ({ arquivo: f.file, off: f.off, marca: f.name + '|' + f.size }))
      const w = await gravarVozNaVelocidade({ pasta: naDele, prog, parar: o.parar }, outroPasso, partes, voz, nome)
      const somDe = new Map(outroPasso.map((c, i) => [c, { nome: w.nome, caminho: abs('audio/' + w.nome), duracao: w.duracao, desde: w.lugar[i] }]))
      plano.cortes = plano.cortes.map((c) => (somDe.has(c) ? { ...c, som: somDe.get(c)! } : c))
    }
    // a trilha, os efeitos e o som da abertura e do encerramento: um WAV de cada, em faixas próprias (os mesmos em todos os idiomas)
    if (extras && !sonsDoXml) {
      const { mix } = extras
      const destino = { pasta: naDele, parar: o.parar }
      const comCaminho = (w: { nome: string; duracao: number }, inicio: number) => ({ ...w, caminho: abs('audio/' + w.nome), inicio: plano.inicioConteudo + inicio })
      const daIntro: SomNoVideo[] = []
      const efeitos: SomNoVideo[] = []
      for (const e of [...mix.efeitos].sort((a, b) => a.t - b.t)) (e.vinheta ? daIntro : efeitos).push(comCaminho(await gravarEfeito(destino, e, slug(e.nome)), e.t))
      const trilha = []
      if (mix.trilha) {
        const prog = (p: number) => anda('xml', 0.6 + 0.3 * p, 'Gravando a trilha… ' + Math.round(p * 100) + '%')
        const w = await gravarTrilha({ ...destino, prog }, mix)
        trilha.push(comCaminho(w, w.inicio))
      }
      sonsDoXml = [daIntro, efeitos, trilha]
    }
    if (sonsDoXml) plano.sons = sonsDoXml

    anda('xml', 0.96, 'Gerando o XML…')
    const xml = await exportarXml(plano)
    const bytes = await gravar(naDele, nomeXml(d), xml)
    return { nome: nomeXml(d), voz: d?.id ?? null, xml, bytes, legendas: movLeg && { nome: movLeg.nome, bytes: movLeg.tamanho } }
  }
  const projetos: ProjetoExportado[] = []
  if (doXml)
    for (const [i, d] of versoes.entries()) {
      const { d: naLista } = i ? comecarXml(d, naBarra('xml' + noFim(versoes[i - 1]), 1)) : xmlDeAgora!
      const p = await projeto(doXml, d)
      projetos.push(p)
      abertos.delete(naLista)
      naLista.pronto({ bytes: p.bytes, ler: async () => new Blob([p.xml], { type: 'application/xml' }) })
      xmlDeAgora = null
      confere()
    }

  // ---- 6) o vídeo pronto, um para cada voz ----
  const videos: VideoExportado[] = []
  if (o.mp4) {
    const inserts = await insertsDoPlano(r.plano, async (n) => blobs.get(n) || (pasta && (await lerArquivo(pasta, 'inserts/' + n))))
    const nSem = inserts.filter((x) => !x.arquivo).length
    if (nSem) avisos.push(nSem === 1 ? '1 mídia ficou de fora do MP4: o arquivo dela não está no computador' : nSem + ' mídias ficaram de fora do MP4: os arquivos delas não estão no computador')
    for (const d of versoes) {
      const { lista, vinhetas } = telas.get(d)!
      const passo = 'video' + noFim(d)
      const rot = 'Gerando o vídeo' + em(d)
      andar(passo, 0, rot + '…')
      const nomeMp4 = nome + '_editado' + noFim(d) + '.mp4'
      const naLista = naBandeja(nomeMp4)
      const leg = await legendaDe(d)
      const somDele = d ? await sonsParaExportar({ dub: d }) : extras
      // (só o MP4: os motions são desenhados direto no vídeo, sem .mov, e os sons entram no áudio)
      const naTela: { m: Motion; inicio: number; som: AudioBuffer | null }[] = []
      for (const [i, m] of lista.entries()) naTela.push({ m, inicio: r3(src2ed(ranges, edDur, m.srcT)), som: (await somDo(m, i))?.buf ?? null })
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
          motions: naTela,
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
      videos.push({ nome: nomeMp4, voz: d?.id ?? null, bytes: arq.size, comLegendas: !!leg, ler })
    }
  }
  const movs = projetos.flatMap((p) => (p.legendas ? [p.legendas.nome] : []))
  o.prog({ txt: 'Pronto', pct: 1, passo: '' })
  return {
    projetos, videos, offline: o.xml ? offline : [],
    nCortes: r.plano.cortes.length,
    nInserts: [r.plano.broll, ...(r.plano.brollCamadas ?? [])].flat().length,
    nMotions: motions.length,
    vinhetas: vinhetasDe(null).map(({ v }) => v.lado),
    nSons: motionsDele.filter((m) => m.som !== false && sons.get(moNomeArq(m, QM))).length + (extras?.mix.efeitos.filter((e) => !e.vinheta).length ?? 0),
    trilha: !!extras?.mix.trilha,
    antigas: doXml && movs.length ? await legendasAntigas(doXml, movs) : null,
    textos,
    vozTratada: !!voz,
    avisos,
  }
}
