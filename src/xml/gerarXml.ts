// Gera a sequência (FCP XML / xmeml) para Premiere e DaVinci a partir de um plano de edição.
// Porta do Prototipo/Videos_CT/scripts/gerar_video_ct.ps1 no caminho usado pela plataforma ("somente vídeo"):
// apresentador cortado (V1 + A1/A2 estéreo), inserts (V2, dissolve), motions (V3) e efeitos sonoros dos motions. As legendas
// animadas, a abertura e o encerramento, que o protótipo não tinha, ficam nas faixas de cima.
// Os elementos são CLONADOS de um XML de referência exportado pelo Premiere: um XML escrito só pela especificação
// importa vazio no Premiere. Ver Prototipo/Premiere_XML_guia.md.
import { caminho, definir, descendentes, filho, filhoOnde, filhos, remover, texto } from './dom'
import { nomeArquivo, urlArquivo } from './caminhos'
import { roundEven, roundEvenCasas, subDecimal, textoDouble, ticks } from './numeros'
import { slideFora, zoomEfeito, type Efeito, type Transicao } from '../core/inserts'
import type { EfeitoFala } from '../core/tipos'
import type { Pose } from '../core/vinheta'

export const FPS = 30000 / 1001
const TPF = 8475667200n // ticks por quadro em 29,97
const TPF_IMAGEM = 10584000000n

export interface Camera {
  nome: string
  caminho: string
  duracao: number
  largura: number
  altura: number
  escala: number
  centroX: number
  centroY: number
  /** Giro em graus (horário), em volta do centro do vídeo. */
  rotacao?: number
  /** Voz tratada (WAV estéreo do tamanho do vídeo): entra nas faixas A1/A2 no lugar do som da câmera. */
  voz?: Som
}

export interface Corte {
  seqInicio: number
  seqFim: number
  origemInicio: number
  /** Índice em `cameras` (vídeo gravado em partes). */
  camera?: number | null
  /** A imagem sai do lugar num momento de impacto: quadros-chave de Escala e Posição. */
  anima?: PontoCamera[]
  /** Quantas vezes mais rápido que a gravação (sem isto, 1). */
  vel?: number
  /** Com outra velocidade: a voz dele, já no passo certo, e onde ela começa nesse arquivo (s). */
  som?: Som & { desde: number }
  /** Os efeitos da imagem, e que parte do tempo deles (de 0 a 1) este corte cobre. */
  fx?: EfeitoFala[]
  fxEm?: [number, number]
}
/** Onde a imagem da câmera está num quadro do corte (q = quantos quadros depois do começo dele): um ponto p do quadro vai para x + s·p. */
export interface PontoCamera {
  q: number
  s: number
  x: number
  y: number
}

export interface Insert {
  nome: string
  caminho: string
  largura: number
  altura: number
  inicio: number
  fim: number
  /** Vídeo: duração e fps. Imagem parada: sem duração. */
  duracao?: number
  fps?: number
  /** Vídeo: de onde a mídia começa, em segundos (a 2ª parte de um clipe cortado). Sem ele: do começo. */
  desde?: number
  /** Enquadramento escolhido na plataforma (zoom e deslocamento em frações do quadro). Sem ele: preenche o quadro. */
  enq?: { z: number; ox: number; oy: number; c?: [number, number, number, number]; r?: number }
  /** Opacidade da mídia (0 a 1). Sem ela: 100%. */
  op?: number
  /** Zoom lento do começo ao fim da mídia (keyframes de Escala). */
  efeito?: Efeito
  /** Os efeitos da mídia. Aqui eles só passam: quem os põe no projeto é o exportar/midiasXml.ts, com os `passos` ou com um clipe já pintado. */
  fx?: EfeitoFala[]
  /** O pedaço dos efeitos que ela mostra (0 a 1), quando um momento de impacto a cortou. */
  efeitoEm?: [number, number]
  /** O movimento dos efeitos de câmera: onde a mídia está em cada ponto (q = quadros da sequência depois do começo dela), sem contar o slide. */
  passos?: PassoMidia[]
  /** Num clipe já pintado, a mídia de que ele foi feito: o som vem dela. */
  original?: Pick<Insert, 'nome' | 'caminho' | 'largura' | 'altura' | 'duracao' | 'fps' | 'desde'>
  /** Vídeo com o áudio ligado (sem o campo: só a imagem, como no protótipo) e o volume (0 a 1). */
  audio?: boolean
  volume?: number
  /** Transição na entrada e na saída (null = corte seco). Sem o campo: dissolve nas duas pontas, como no protótipo. */
  transicoes?: { entrada: Transicao | null; saida: Transicao | null }
  /** Colada na seguinte da mesma faixa, com transição: segundos que a mídia continua por baixo dela (sobra do arquivo). */
  alem?: number
  /** A transição de entrada é entre esta e a anterior da mesma faixa (Cross Dissolve entre as duas, sem fundo). */
  cruzada?: boolean
  /** Abertura e encerramento: o movimento da passagem (keyframes de Posição e de Escala). */
  anima?: Pose[]
}

export interface PassoMidia {
  q: number
  z: number
  ox: number
  oy: number
}

export interface Som {
  nome: string
  caminho: string
  duracao: number
}

export interface Motion extends Insert {
  som?: Som | null
}

/** A trilha ou um efeito sonoro do vídeo. */
export interface SomNoVideo extends Som {
  inicio: number
}

/** Um bloco com um efeito que muda ou cobre a imagem: o vídeo dele já com o efeito, sem som, do tamanho do quadro. */
export interface Tratado {
  nome: string
  caminho: string
  duracao: number
  seqInicio: number
  seqFim: number
  /** Num momento de impacto ele vai para a moldura, como o clipe da câmera. */
  anima?: PontoCamera[]
}

export interface PlanoXml {
  nome: string
  inicioConteudo: number
  cameras: Camera[]
  cortes: Corte[]
  /** Os blocos com efeitos, numa faixa logo acima da câmera (que continua inteira embaixo) e abaixo dos inserts. */
  tratados?: Tratado[]
  /** A voz do vídeo todo num arquivo só (a dublada, WAV estéreo): fica na A1/A2 no lugar do som da câmera. */
  voz?: Som
  broll: Insert[]
  motions?: Motion[]
  brollDissolveQuadros: number
  /** Camadas de mídia acima dos inserts (V3, V4…, na frente da V2); os motions sobem para a faixa seguinte. */
  brollCamadas?: Insert[][]
  /** As legendas animadas: um .mov com alfa do tamanho do vídeo todo, numa faixa logo acima da dos motions. */
  legenda?: Insert
  /** A abertura e o encerramento: cada lista é uma faixa, acima da dos motions (e das legendas). O vídeo só acaba depois deles. */
  vinhetas?: Insert[][]
  /** O som da abertura e do encerramento, os efeitos sonoros e a trilha: cada lista fica em faixas de áudio só dela. */
  sons?: SomNoVideo[][]
  /** Tamanho da sequência. Sem ele: 1920×1080 (o da referência). */
  quadro?: { w: number; h: number }
}

export interface Referencia {
  /** XML de referência do Premiere, já sem os espaços de indentação (limparEspacos). */
  doc: Document
  /**
   * Filtro de cor (Lumetri) para todos os cortes do apresentador. O app exporta SEM correção de cor;
   * fica como gancho para a futura escolha de filtros de cor.
   */
  lumetri?: Element | null
}

const Q = (seg: number) => roundEven(seg * FPS)
/** Uma imagem parada, para o Premiere: o clipe dela anda a 24 quadros por segundo, e não no passo da sequência. */
export const ehImagemParada = (caminhoArq: string) => /^\.(jpe?g|png|psd|ai|tiff?|bmp)$/i.test(extensao(caminhoArq))
/** Quantos quadros do clipe passam a cada quadro da sequência. */
export const taxaDoClipe = (caminhoArq: string) => (ehImagemParada(caminhoArq) ? 24 / FPS : 1)
/** O valor em q de uma linha por estes pontos (antes do primeiro e depois do último, ela fica parada). */
function naLinha(ps: [number, number][], q: number): number {
  const i = ps.findIndex((p) => p[0] >= q)
  if (i <= 0) return ps[i < 0 ? ps.length - 1 : 0][1]
  const [[q0, a], [q1, b]] = [ps[i - 1], ps[i]]
  return a + ((b - a) * (q - q0)) / (q1 - q0)
}

interface InfoArquivo {
  tb: number
  ntsc: 'TRUE' | 'FALSE'
  durQ: number
  w?: number
  h?: number
}

function infoVideo(durSeg: number, fps: number, w: number, h: number): InfoArquivo {
  const tb = roundEven(fps)
  return { tb, ntsc: Math.abs(fps - tb) > 0.01 ? 'TRUE' : 'FALSE', durQ: Math.floor(durSeg * fps), w, h }
}

/**
 * Monta a sequência. `referencia.doc` é ALTERADO (vira o resultado): passe uma cópia nova a cada exportação.
 * `uuid` entra no cabeçalho da sequência.
 */
export function gerarXml(plano: PlanoXml, referencia: Referencia, uuid: string): Document {
  const ref = referencia.doc
  if (!plano.cortes.length) throw new Error('Não há cortes para exportar.')
  const seq = filho(ref.documentElement, 'sequence')!
  const QW = plano.quadro?.w || 1920
  const QH = plano.quadro?.h || 1080
  if (plano.quadro) {
    // tamanho da sequência (a referência é 1920×1080)
    const sc = caminho(seq, 'media/video/format/samplecharacteristics')
    if (sc) {
      definir(sc, 'width', QW)
      definir(sc, 'height', QH)
    }
    seq.setAttribute('MZ.Sequence.PreviewFrameSizeWidth', String(QW))
    seq.setAttribute('MZ.Sequence.PreviewFrameSizeHeight', String(QH))
  }
  const porId = (tag: string, id: string, comFilho?: string) =>
    descendentes(ref, tag).find((e) => e.getAttribute('id') === id && (!comFilho || filho(e, comFilho)))!

  const modelo = (id: string) => {
    const n = porId('clipitem', id).cloneNode(true) as Element
    for (const f of filhos(n, 'filter')) if (texto(caminho(f, 'effect/effectid')) === 'Lumetri') n.removeChild(f)
    for (const t of filhos(n, 'marker', 'labels', 'logginginfo', 'colorinfo')) n.removeChild(t)
    return n
  }
  const MOD = {
    videoCam: modelo('clipitem-2'),
    audioCam: modelo('clipitem-117'),
    musica: modelo('clipitem-135'),
    broll: modelo('clipitem-21'),
    imagem: modelo('clipitem-24'),
  }
  const arqModeloImagem = porId('file', 'file-12', 'pathurl').cloneNode(true) as Element
  // //sequence/media/video/track/transitionitem[effect/effectid='Cross Dissolve']
  const transVideo = filhos(caminho(seq, 'media/video')!, 'track')
    .flatMap((t) => filhos(t, 'transitionitem'))
    .find((t) => texto(caminho(t, 'effect/effectid')) === 'Cross Dissolve')!
    .cloneNode(true) as Element
  const arqModeloVideo = porId('file', 'file-9').cloneNode(true) as Element
  const arqModeloCam = porId('file', 'file-1', 'pathurl').cloneNode(true) as Element

  const transicao = (st: number, en: number, alin: string, cut: string) => {
    const t = transVideo.cloneNode(true) as Element
    definir(t, 'start', st)
    definir(t, 'end', en)
    definir(t, 'alignment', alin)
    definir(t, 'cutPointTicks', cut)
    if (filho(t, 'pproTicksIn')) {
      definir(t, 'pproTicksIn', ticks(st, TPF))
      definir(t, 'pproTicksOut', ticks(en, TPF))
    }
    return t
  }

  // ---------- arquivos ----------
  const arquivos = new Map<string, string>()
  let nArq = 0
  type Arq = { id: string; novo: boolean; modelo?: Element | null; info?: InfoArquivo | null; caminho?: string }
  const arquivo = (cam: string, info: InfoArquivo | null, modeloFile: Element | null): Arq => {
    const id = arquivos.get(cam)
    if (id) return { id, novo: false }
    nArq++
    const novoId = `file-${nArq}`
    arquivos.set(cam, novoId)
    return { id: novoId, novo: true, modelo: modeloFile, info, caminho: cam }
  }
  /** Arquivo WAV (48 kHz). */
  const preencheWav = (clip: Element, s: Som) => {
    const a = arquivo(s.caminho, { tb: 24, ntsc: 'FALSE', durQ: Math.floor(s.duracao * 24) }, filho(MOD.musica, 'file'))
    preencheFile(clip, a)
    const sr = a.novo && caminho(clip, 'file/media/audio/samplecharacteristics/samplerate')
    if (sr) sr.textContent = '48000'
  }
  const preencheFile = (clip: Element, a: Arq) => {
    const old = filho(clip, 'file')!
    if (!a.novo) {
      const nf = ref.createElement('file')
      nf.setAttribute('id', a.id)
      clip.replaceChild(nf, old)
      return
    }
    const f = (a.modelo ? a.modelo : old).cloneNode(true) as Element
    f.setAttribute('id', a.id)
    definir(f, 'name', nomeArquivo(a.caminho!))
    definir(f, 'pathurl', urlArquivo(a.caminho!))
    if (a.info) {
      const i = a.info
      for (const r of descendentes(f, 'rate')) {
        definir(r, 'timebase', i.tb)
        definir(r, 'ntsc', i.ntsc)
      }
      definir(f, 'duration', i.durQ)
      const tc = filho(f, 'timecode')
      if (tc) {
        definir(tc, 'string', i.ntsc === 'TRUE' ? '00;00;00;00' : '00:00:00:00')
        definir(tc, 'frame', 0)
        definir(tc, 'displayformat', i.ntsc === 'TRUE' ? 'DF' : 'NDF')
      }
      const sc = caminho(f, 'media/video/samplecharacteristics')
      if (sc) {
        definir(sc, 'width', i.w!)
        definir(sc, 'height', i.h!)
      }
    }
    clip.replaceChild(f, old)
  }

  // ---------- limpa as faixas da referência ----------
  const media = filho(seq, 'media')!
  const vTracks = filhos(filho(media, 'video')!, 'track')
  const aTracks = filhos(filho(media, 'audio')!, 'track')
  for (const t of [...vTracks, ...aTracks]) for (const c of filhos(t, 'clipitem', 'transitionitem', 'generatoritem')) t.removeChild(c)
  for (let i = vTracks.length - 1; i >= 4; i--) remover(vTracks[i]) // usa V1..V4 da referência
  for (const mk of filhos(seq, 'marker')) seq.removeChild(mk)
  const VT = filhos(filho(media, 'video')!, 'track')
  const AT = filhos(filho(media, 'audio')!, 'track')
  const insere = (track: Element, node: Element) => {
    const en = filho(track, 'enabled')
    if (en) track.insertBefore(node, en)
    else track.appendChild(node)
  }

  let cid = 0
  const novoId = () => `clipitem-${++cid}`
  const link = (clip: Element, linkRef: string, mt: string, ti: number, ci: number, grp: boolean) => {
    const l = ref.createElement('link')
    for (const [k, v] of [['linkclipref', linkRef], ['mediatype', mt], ['trackindex', ti], ['clipindex', ci]] as const) {
      const e = ref.createElement(k)
      e.textContent = String(v)
      l.appendChild(e)
    }
    if (grp) {
      const e = ref.createElement('groupindex')
      e.textContent = '1'
      l.appendChild(e)
    }
    clip.appendChild(l)
  }
  const base = (n: Element, id: string, nome: string, durQ: number, st: number, en: number, inQ: number, outQ: number) => {
    n.setAttribute('id', id)
    definir(n, 'name', nome)
    definir(n, 'duration', durQ)
    definir(n, 'start', st)
    definir(n, 'end', en)
    definir(n, 'in', inQ)
    definir(n, 'out', outQ)
    definir(n, 'pproTicksIn', ticks(inQ, TPF))
    definir(n, 'pproTicksOut', ticks(outQ, TPF))
    for (const l of filhos(n, 'link')) n.removeChild(l)
    const mc = filho(n, 'masterclipid')
    if (mc) mc.textContent = `masterclip-${nome}`
  }
  // rotação (graus, horário, em volta do centro da mídia): o Rotation do Movimento
  const rotacao = (n: Element, graus: number) => {
    const p = efeitoBasico(n) && filhoOnde(efeitoBasico(n)!, 'parameter', 'parameterid', 'rotation')
    if (p) caminho(p, 'value')!.textContent = String(Math.round(graus * 100) / 100)
  }
  const movimento = (n: Element, escala: string, cx: string, cy: string) => {
    const e = filhos(n, 'filter').map((f) => filho(f, 'effect')).find((ef) => ef && texto(filho(ef, 'effectid')) === 'basic')
    if (!e) return
    caminho(filhoOnde(e, 'parameter', 'parameterid', 'scale')!, 'value')!.textContent = escala
    const c = caminho(filhoOnde(e, 'parameter', 'parameterid', 'center')!, 'value')!
    filho(c, 'horiz')!.textContent = cx
    filho(c, 'vert')!.textContent = cy
  }
  const elem = (tag: string, txt?: string) => {
    const e = ref.createElement(tag)
    if (txt != null) e.textContent = txt
    return e
  }
  const efeitoBasico = (n: Element) => filhos(n, 'filter').map((f) => filho(f, 'effect')).find((ef) => ef && texto(filho(ef, 'effectid')) === 'basic')
  // recorte da mídia (esquerda, cima, direita, baixo em frações da mídia) → os campos de recorte do próprio Movimento
  // (leftcrop/topcrop/rightcrop/bottomcrop, em %), como o Premiere exporta
  const recorte = (n: Element, c: [number, number, number, number]) => {
    const e = efeitoBasico(n)
    if (!e || !c.some((x) => x > 1e-4)) return
    ;['leftcrop', 'topcrop', 'rightcrop', 'bottomcrop'].forEach((id, i) => {
      const p = filhoOnde(e, 'parameter', 'parameterid', id)
      if (p) caminho(p, 'value')!.textContent = String(Math.round(c[i] * 100 * 1e4) / 1e4)
    })
  }
  // opacidade (0 a 1) → efeito Opacity, logo depois do Movimento
  const opacidade = (n: Element, op: number) => {
    const ef = elem('effect')
    for (const [t, v] of [['name', 'Opacity'], ['effectid', 'opacity'], ['effectcategory', 'motion'], ['effecttype', 'motion'], ['mediatype', 'video']]) ef.appendChild(elem(t, v))
    const p = elem('parameter')
    p.setAttribute('authoringApp', 'PremierePro')
    for (const [t, v] of [['parameterid', 'opacity'], ['name', 'Opacity'], ['valuemin', '0'], ['valuemax', '100'], ['value', String(Math.round(op * 1000) / 10)]]) p.appendChild(elem(t, v))
    ef.appendChild(p)
    const f = elem('filter')
    f.appendChild(ef)
    const basico = filhos(n, 'filter').find((x) => filho(x, 'effect') === efeitoBasico(n))
    n.insertBefore(f, basico ? basico.nextSibling : null)
  }
  // keyframes do Center (Posição) do Movimento: [quadro da mídia, horiz] (vert fica igual) ou [quadro, horiz, vert]
  const keyframesCentro = (n: Element, lista: [number, number, number?][], vert: string) => {
    const e = efeitoBasico(n)
    const p = e && filhoOnde(e, 'parameter', 'parameterid', 'center')
    if (!p) return
    for (const [q, h, y] of lista) {
      const k = elem('keyframe')
      k.appendChild(elem('when', String(q)))
      const v = elem('value')
      v.appendChild(elem('horiz', String(Math.round(h * 1e6) / 1e6)))
      v.appendChild(elem('vert', y == null ? vert : String(Math.round(y * 1e6) / 1e6)))
      k.appendChild(v)
      p.appendChild(k)
    }
  }
  // keyframes da Escala do Movimento: [quadro da mídia, escala em %]
  const keyframesEscala = (n: Element, lista: [number, number][]) => {
    const e = efeitoBasico(n)
    const p = e && filhoOnde(e, 'parameter', 'parameterid', 'scale')
    if (!p) return
    for (const [q, s] of lista) {
      const k = elem('keyframe')
      k.appendChild(elem('when', String(q)))
      k.appendChild(elem('value', textoDouble(roundEvenCasas(s, 2))))
      p.appendChild(k)
    }
  }
  // velocidade → o Time Remap do clipe. O in e o out contam os quadros do clipe já nela; os ticks do Premiere, os da gravação
  const velocidade = (n: Element, v: number, midia: 'video' | 'audio') => {
    const ef = elem('effect')
    for (const [t, x] of [['name', 'Time Remap'], ['effectid', 'timeremap'], ['effectcategory', 'motion'], ['effecttype', 'motion'], ['mediatype', midia]]) ef.appendChild(elem(t, x))
    for (const [id, valor, de, ate] of [['variablespeed', '0', '0', '1'], ['speed', String(Math.round(v * 1e4) / 100), '-100000', '100000'], ['reverse', 'FALSE'], ['frameblending', 'FALSE']]) {
      const p = elem('parameter')
      p.setAttribute('authoringApp', 'PremierePro')
      for (const [t, x] of [['parameterid', id], ['name', id], ['valuemin', de], ['valuemax', ate], ['value', valor]]) if (x != null) p.appendChild(elem(t, x))
      ef.appendChild(p)
    }
    const f = elem('filter')
    f.appendChild(ef)
    n.insertBefore(f, filho(n, 'filter')?.nextSibling ?? null)
    for (const [de, para] of [['in', 'pproTicksIn'], ['out', 'pproTicksOut']]) definir(n, para, ticks(Math.round(Number(texto(filho(n, de))) * v), TPF))
  }
  const nivel = (n: Element, v: number) => {
    const ef = filhos(n, 'filter').map((f) => filho(f, 'effect')).find((x) => x && texto(filho(x, 'effectid')) === 'audiolevels')!
    const p = filhoOnde(ef, 'parameter', 'parameterid', 'level')!
    for (const k of filhos(p, 'keyframe')) p.removeChild(k)
    filho(p, 'value')!.textContent = String(v)
  }

  // ---------- 1) apresentador (V1 + A1/A2, áudio estéreo) ----------
  const off = plano.inicioConteudo
  const cam0 = plano.cameras[0]
  let ci = 0
  let fimConteudoQ = 0
  for (const c of plano.cortes) {
    ci++
    const camC = c.camera != null ? plano.cameras[c.camera] : cam0
    const camInfoC = infoVideo(camC.duracao, 29.97, camC.largura, camC.altura)
    const vel = c.vel ?? 1
    const camDurQC = Math.floor((camC.duracao / vel) * FPS)
    const st = Q(off + c.seqInicio)
    const en = Q(off + c.seqFim)
    const inQ = Q(c.origemInicio / vel)
    const outQ = inQ + (en - st)
    const idV = novoId()
    const idA1 = novoId()
    const idA2 = novoId()
    const v = MOD.videoCam.cloneNode(true) as Element
    base(v, idV, camC.nome, camDurQC, st, en, inQ, outQ)
    const a = arquivo(camC.caminho, camInfoC, arqModeloCam)
    preencheFile(v, a)
    // Áudio igual ao arquivo original arrastado no Premiere: UM clipe estéreo (L+R), sem <layout>/<audiochannel>.
    if (a.novo) {
      const au = caminho(v, 'file/media/audio')
      if (au) {
        definir(au, 'channelcount', 2)
        for (const x of filhos(au, 'layout', 'audiochannel')) au.removeChild(x)
      }
    }
    movimento(v, String(camC.escala), String(camC.centroX), String(camC.centroY))
    if (vel !== 1) velocidade(v, vel, 'video')
    if (camC.rotacao) rotacao(v, camC.rotacao)
    if (c.anima?.length) {
      // (o centro da imagem, em px do quadro, vai junto com ela)
      const [mx, my] = [QW / 2 + camC.centroX * camC.largura, QH / 2 + camC.centroY * camC.altura]
      keyframesCentro(v, c.anima.map((p) => [inQ + p.q, (p.x + p.s * mx - QW / 2) / camC.largura, (p.y + p.s * my - QH / 2) / camC.altura]), String(camC.centroY))
      keyframesEscala(v, c.anima.map((p) => [inQ + p.q, camC.escala * p.s]))
    }
    if (referencia.lumetri) {
      const fl = ref.importNode(referencia.lumetri, true)
      const fs = filhos(v, 'filter')
      const ult = fs[fs.length - 1]
      if (ult) v.insertBefore(fl, ult.nextSibling)
      else v.appendChild(fl)
    }
    fimConteudoQ = en
    if (plano.voz) {
      insere(VT[0], v)
      continue
    }
    const wav = c.som ?? camC.voz
    const audio = (id: string, lado: string) => {
      const n = MOD.audioCam.cloneNode(true) as Element
      if (c.som) base(n, id, c.som.nome, Math.floor(c.som.duracao * FPS), st, en, Q(c.som.desde), Q(c.som.desde) + (en - st))
      else base(n, id, (camC.voz || camC).nome, camDurQC, st, en, inQ, outQ)
      if (wav) preencheWav(n, wav)
      else preencheFile(n, arquivo(camC.caminho, camInfoC, null))
      if (vel !== 1 && !c.som) velocidade(n, vel, 'audio')
      caminho(n, 'sourcetrack/trackindex')!.textContent = lado
      n.setAttribute('premiereChannelType', 'stereo')
      return n
    }
    const a1 = audio(idA1, '1')
    const a2 = audio(idA2, '2')
    for (const n of [v, a1, a2]) {
      link(n, idV, 'video', 1, ci, false)
      link(n, idA1, 'audio', 1, ci, true)
      link(n, idA2, 'audio', 2, ci, true)
    }
    insere(VT[0], v)
    insere(AT[0], a1)
    insere(AT[1], a2)
  }
  if (plano.voz) {
    const { nome, duracao } = plano.voz
    const st = Q(off)
    const durQ = Math.max(1, Q(duracao))
    const [idL, idR] = [novoId(), novoId()]
    for (const lado of [1, 2]) {
      const n = MOD.audioCam.cloneNode(true) as Element
      base(n, lado === 1 ? idL : idR, nome, durQ, st, st + durQ, 0, durQ)
      preencheWav(n, plano.voz)
      caminho(n, 'sourcetrack/trackindex')!.textContent = String(lado)
      n.setAttribute('premiereChannelType', 'stereo')
      link(n, idL, 'audio', 1, 1, true)
      link(n, idR, 'audio', 2, 1, true)
      insere(AT[lado - 1], n)
    }
  }
  // A1/A2 viram o par L/R de uma faixa estéreo
  for (let k = 0; k < 2; k++) {
    AT[k].setAttribute('currentExplodedTrackIndex', String(k))
    AT[k].setAttribute('totalExplodedTrackCount', '2')
  }
  // até a V5 (ou mais, com muitas camadas de mídia), todas as faixas fechadas (estreitas)
  const paiV = filho(media, 'video')!
  const nCam = plano.brollCamadas?.length ?? 0
  const vinhetas = plano.vinhetas ?? []
  /** A primeira faixa acima dos motions e, se houver, das legendas. */
  const topo = 3 + nCam + (plano.legenda ? 1 : 0)
  for (let k = VT.length; k < Math.max(5, topo + vinhetas.length); k++) {
    const nt = VT[3].cloneNode(true) as Element
    for (const c of filhos(nt, 'clipitem', 'transitionitem', 'generatoritem')) nt.removeChild(c)
    const ts = filhos(paiV, 'track')
    paiV.insertBefore(nt, ts[ts.length - 1].nextSibling)
  }
  for (const tr of [...filhos(paiV, 'track'), ...AT]) {
    tr.setAttribute('TL.SQTrackExpanded', '0')
    tr.setAttribute('TL.SQTrackExpandedHeight', '25')
  }

  // ---------- 2) inserts (V2) e motions (V3) ----------
  // inserts de vídeo com o áudio ligado (o som entra depois, em faixas de áudio próprias)
  const sonsInsert: { b: Insert; st: number; en: number; durQ: number }[] = []
  /** O arquivo de vídeo passa a ter som: as faixas de áudio dele, como as do arquivo da câmera. */
  const comSom = (media: Element | null) => {
    if (media && !filho(media, 'audio')) for (const au of filhos(caminho(arqModeloCam, 'media')!, 'audio')) media.appendChild(au.cloneNode(true))
  }
  const novoBroll = (b: Insert, trk: Element, escala: string | null, dq: number, prox?: Insert) => {
    const st = Q(b.inicio)
    let en = Q(b.fim)
    const durQ = b.duracao ? Math.floor(b.duracao * FPS) : 999999
    if (en - st > durQ) en = st + durQ
    const ehImagem = ehImagemParada(b.caminho)
    let n: Element
    if (ehImagem) {
      // imagem parada: clipe de imagem do export (rate 24, in 86400, duração 1036800)
      en = st + Q(subDecimal(b.fim, b.inicio))
      n = MOD.imagem.cloneNode(true) as Element
      base(n, novoId(), b.nome, 1036800, st, en, 86400, 86400 + roundEven(((en - st) / FPS) * 24))
      definir(n, 'pproTicksIn', ticks(86400, TPF_IMAGEM))
      definir(n, 'pproTicksOut', ticks(Number(texto(filho(n, 'out'))), TPF_IMAGEM))
      const a = arquivo(b.caminho, null, arqModeloImagem)
      preencheFile(n, a)
      if (a.novo) {
        const sc = caminho(n, 'file/media/video/samplecharacteristics')!
        definir(sc, 'width', b.largura)
        definir(sc, 'height', b.altura)
      }
    } else {
      n = MOD.broll.cloneNode(true) as Element
      const d0 = Q(b.desde || 0)
      base(n, novoId(), b.nome, durQ, st, en, d0, d0 + en - st)
      const a = arquivo(b.caminho, infoVideo(b.duracao ?? 0, b.fps ?? 0, b.largura, b.altura), arqModeloVideo)
      preencheFile(n, a)
      // áudio ligado: o arquivo ganha as faixas de áudio (como o da câmera) e o som vai para um par de faixas próprio
      if (b.audio && escala == null) {
        const { original: o } = b
        if (a.novo && !o) comSom(caminho(n, 'file/media'))
        sonsInsert.push(o ? { b: { ...b, ...o }, st, en, durQ: Math.floor((o.duracao ?? 0) * FPS) } : { b, st, en, durQ })
      }
    }
    // sem escala: preenche o quadro da sequência (sem faixa preta), com o zoom e a posição do enquadramento
    // (Center = deslocamento em pixels dividido pelo tamanho original da mídia, como na câmera)
    const z = escala == null && b.enq ? b.enq.z : 1
    const esc = escala ?? textoDouble(roundEvenCasas(100 * z * Math.max(QW / b.largura, QH / b.altura), 2))
    const cx = escala == null && b.enq ? String(Math.round(((b.enq.ox * QW) / b.largura) * 1e6) / 1e6) : '0'
    const cy = escala == null && b.enq ? String(Math.round(((b.enq.oy * QH) / b.altura) * 1e6) / 1e6) : '0'
    movimento(n, esc, cx, cy)
    if (escala == null && b.enq?.c) recorte(n, b.enq.c)
    if (escala == null && b.enq?.r) rotacao(n, b.enq.r)
    if (escala == null && b.op != null && b.op < 0.995) opacidade(n, b.op)
    // slide para a direita: keyframes de Posição no começo (entra pela esquerda) e no fim (sai pela direita). Os quadros
    // dos keyframes são os da mídia (a partir do in do clipe, na taxa do clipe: 24 nas imagens)
    const qSl = (t: Transicao | null | undefined) => (t && t.tipo === 'slide' ? Math.max(1, Math.min(Math.round(t.quadros), Math.floor((en - st) / 2))) : 0)
    const kE = escala == null ? qSl(b.transicoes?.entrada) : 0
    const kS = escala == null ? qSl(b.transicoes?.saida) : 0
    /** Quanto o centro anda no slide (em larguras do quadro): [quadros depois do começo dela, quanto]. */
    const slide: [number, number][] = []
    /** O quadro do clipe num quadro da sequência (contado do começo dela). */
    const naMidia = (x: number) => Number(texto(filho(n, 'in'))) + Math.round(x * taxaDoClipe(b.caminho))
    if (kE || kS) {
      const e0 = b.enq || { z: 1, ox: 0, oy: 0 }
      const lw = e0.z * Math.max(1, b.largura / b.altura / (QW / QH))
      const hx = (dx: number) => ((e0.ox + dx) * QW) / b.largura
      const tot = en - st
      if (kE) slide.push([0, slideFora('e', 0.5 + e0.ox, lw, e0.c)], [kE, 0])
      if (kS) slide.push([tot - kS, 0], [tot, slideFora('d', 0.5 + e0.ox, lw, e0.c)])
      if (!b.passos?.length) keyframesCentro(n, slide.map(([x, dx]) => [naMidia(x), hx(dx)]), cy)
    }
    // os efeitos de câmera: a mídia cresce e anda em cada quadro-chave, e o slide vai somado
    if (escala == null && b.passos?.length) {
      const dx = (q: number) => (slide.length ? naLinha(slide, q) : 0)
      const de = (k: 'z' | 'ox' | 'oy') => b.passos!.map((p): [number, number] => [p.q, p[k]])
      const [zs, xs, ys] = [de('z'), de('ox'), de('oy')]
      const pts = [...new Set([...b.passos.map((p) => p.q), ...slide.map(([q]) => q)])].sort((p, q) => p - q).filter((q, i, l) => naMidia(q) !== naMidia(l[i + 1] ?? Infinity))
      const cobre = 100 * Math.max(QW / b.largura, QH / b.altura)
      keyframesCentro(n, pts.map((q) => [naMidia(q), ((naLinha(xs, q) + dx(q)) * QW) / b.largura, (naLinha(ys, q) * QH) / b.altura]), cy)
      keyframesEscala(n, pts.map((q) => [naMidia(q), cobre * naLinha(zs, q)]))
    }
    // zoom lento: a Escala vai de um valor ao outro do começo ao fim da mídia (sem a sobra colada na seguinte)
    if (escala == null && b.efeito) {
      const inQ = Number(texto(filho(n, 'in')))
      const taxa = ehImagem ? 24 / FPS : 1
      const totQ = Math.max(1, Math.min(en - st, Math.round((b.fim - b.inicio) * FPS)))
      const s0 = Number(esc)
      keyframesEscala(n, [
        [inQ, s0 * zoomEfeito(b.efeito, b.efeitoEm?.[0] ?? 0)],
        [inQ + Math.round(totQ * taxa), s0 * zoomEfeito(b.efeito, b.efeitoEm?.[1] ?? 1)],
      ])
    }
    // a passagem da abertura e do encerramento: o deslocamento (em larguras do quadro) e o tamanho em cada ponto
    if (escala == null && b.anima?.length) {
      const inQ = Number(texto(filho(n, 'in')))
      const taxa = ehImagem ? 24 / FPS : 1
      const pts = b.anima.map((p) => ({ ...p, q: inQ + Math.round(Math.min(en - st, p.x * FPS) * taxa) })).filter((p, i, l) => p.q !== l[i + 1]?.q)
      const s0 = Number(esc)
      if (pts.some((p) => p.dx)) keyframesCentro(n, pts.map((p) => [p.q, (p.dx * QW) / b.largura]), cy)
      if (pts.some((p) => p.z !== 1)) keyframesEscala(n, pts.map((p) => [p.q, s0 * p.z]))
    }
    // Cross Dissolve só nas pontas que pediram transição (a ponta com transição fica com start/end -1)
    // (duração escolhida em cada ponta, sem passar da metade do clipe; sem o campo, dq nas duas)
    const qDe = (t: Transicao | null) => (t && t.tipo !== 'slide' ? Math.max(1, Math.min(Math.round(t.quadros), Math.floor((en - st) / 2))) : 0)
    const qe = dq <= 0 ? 0 : b.transicoes ? qDe(b.transicoes.entrada) : dq
    const qs = dq <= 0 ? 0 : b.transicoes ? qDe(b.transicoes.saida) : dq
    // entre duas mídias coladas: a transição começa na junção e usa a sobra do arquivo da anterior
    if (qe) {
      insere(trk, transicao(st, st + qe, b.cruzada ? 'start' : 'start-black', '0'))
      definir(n, 'start', -1)
    }
    if (qs || (prox?.cruzada && prox.transicoes?.entrada && prox.transicoes.entrada.tipo !== 'slide')) definir(n, 'end', -1)
    insere(trk, n)
    if (qs) insere(trk, transicao(en - qs, en, 'end-black', ticks(qs, TPF)))
  }
  const dq = Math.trunc(plano.brollDissolveQuadros)
  plano.broll.forEach((b, i) => novoBroll(b, VT[1], null, dq, plano.broll[i + 1]))
  // camadas de cima: V3, V4 (as faixas já existem até a V5); os motions ficam logo acima delas
  const VV = filhos(paiV, 'track') // com a V5 clonada
  ;(plano.brollCamadas ?? []).forEach((lista, k) => lista.forEach((b, i) => novoBroll(b, VV[2 + k], null, dq, lista[i + 1])))

  // motions: .mov com alfa no formato do vídeo, na V3, sem dissolve, escala 100 (num formato diferente, encaixados no meio)
  const motions = plano.motions ?? []
  for (const m of motions) {
    const k = Math.min(QW / m.largura, QH / m.altura)
    novoBroll(m, VV[2 + nCam], Math.abs(k - 1) < 1e-9 ? '100' : textoDouble(roundEvenCasas(100 * k, 4)), 0)
  }
  if (plano.legenda) novoBroll(plano.legenda, VV[topo - 1], '100', 0)
  // a abertura e o encerramento, por cima de tudo
  vinhetas.forEach((lista, k) => {
    for (const b of lista) {
      novoBroll(b, VV[topo + k], null, dq)
      fimConteudoQ = Math.max(fimConteudoQ, Q(b.fim))
    }
  })
  const paiA = AT[0].parentNode as Element
  // som dos inserts de vídeo com o áudio ligado: L/R (canais 1 e 2 do arquivo) num par de faixas novo depois da última
  // (clonado da A1/A2, como o som da câmera), no volume escolhido; sons que se sobrepõem vão para outro par
  const paresIns: { L: Element; R: Element; idx: number; fim: number; n: number }[] = []
  for (const { b, st, en, durQ } of sonsInsert) {
    let par = paresIns.find((p) => p.fim <= st)
    if (!par) {
      const tr2: Element[] = []
      for (const k of [0, 1]) {
        const nt = AT[k].cloneNode(true) as Element
        for (const c of filhos(nt, 'clipitem', 'transitionitem', 'generatoritem')) nt.removeChild(c)
        const ts = filhos(paiA, 'track')
        paiA.insertBefore(nt, ts[ts.length - 1].nextSibling)
        tr2.push(nt)
      }
      par = { L: tr2[0], R: tr2[1], idx: filhos(paiA, 'track').length - 1, fim: 0, n: 0 }
      paresIns.push(par)
    }
    par.n++
    par.fim = en
    const idL = novoId()
    const idR = novoId()
    for (const lado of [1, 2]) {
      const n = MOD.audioCam.cloneNode(true) as Element
      const d0 = Q(b.desde || 0)
      base(n, lado === 1 ? idL : idR, b.nome, durQ, st, en, d0, d0 + en - st)
      // (o vídeo de um clipe já pintado ainda não está no projeto; e um que só tinha entrado mudo ainda não tem as faixas de som)
      const a = arquivo(b.caminho, infoVideo(b.duracao ?? 0, b.fps ?? 0, b.largura, b.altura), arqModeloVideo)
      preencheFile(n, a)
      comSom(a.novo ? caminho(n, 'file/media') : caminho(porId('file', a.id, 'pathurl'), 'media'))
      caminho(n, 'sourcetrack/trackindex')!.textContent = String(lado)
      n.setAttribute('premiereChannelType', 'stereo')
      nivel(n, Math.round((b.volume ?? 1) * 1e5) / 1e5)
      link(n, idL, 'audio', par.idx, par.n, true)
      link(n, idR, 'audio', par.idx + 1, par.n, true)
      insere(lado === 1 ? par.L : par.R, n)
    }
  }

  // sons em WAV estéreo: pares L/R novos depois da última faixa (clonados da A5/A6); os que se sobrepõem vão para outro par.
  // `ate` = nada passa deste quadro
  const faixasDeSom = (lista: SomNoVideo[], ate = Infinity) => {
    const pares: { L: Element; R: Element; idx: number; fim: number; n: number }[] = []
    for (const s of lista) {
      const st = Q(s.inicio)
      const durQ = Math.max(1, Q(s.duracao))
      const en = Math.min(st + durQ, ate)
      if (en <= st) continue
      let par = pares.find((p) => p.fim <= st)
      if (!par) {
        const tr2: Element[] = []
        for (const k of [4, 5]) {
          const nt = AT[k].cloneNode(true) as Element
          for (const c of filhos(nt, 'clipitem', 'transitionitem', 'generatoritem')) nt.removeChild(c)
          const ts = filhos(paiA, 'track')
          paiA.insertBefore(nt, ts[ts.length - 1].nextSibling)
          tr2.push(nt)
        }
        par = { L: tr2[0], R: tr2[1], idx: filhos(paiA, 'track').length - 1, fim: 0, n: 0 }
        pares.push(par)
      }
      par.n++
      par.fim = en
      const idL = novoId()
      const idR = novoId()
      for (const lado of [1, 2]) {
        const n = MOD.musica.cloneNode(true) as Element
        base(n, lado === 1 ? idL : idR, s.nome, durQ, st, en, 0, en - st)
        const a = arquivo(s.caminho, { tb: 24, ntsc: 'FALSE', durQ: Math.floor(s.duracao * 24) }, null)
        preencheFile(n, a)
        if (a.novo) {
          const sr = caminho(n, 'file/media/audio/samplecharacteristics/samplerate')
          if (sr) sr.textContent = '48000'
        }
        caminho(n, 'sourcetrack/trackindex')!.textContent = String(lado)
        nivel(n, 1)
        link(n, idL, 'audio', par.idx, par.n, true)
        link(n, idR, 'audio', par.idx + 1, par.n, true)
        insere(lado === 1 ? par.L : par.R, n)
      }
    }
  }
  // os efeitos sonoros dos motions e, em faixas só deles, os do vídeo e a trilha
  faixasDeSom(motions.filter((m) => m.som).map((m) => ({ ...m.som!, inicio: m.inicio })))
  for (const lista of plano.sons ?? []) faixasDeSom(lista, fimConteudoQ)

  // ---------- os blocos com efeitos: uma faixa nova entre a câmera e os inserts ----------
  if (plano.tratados?.length) {
    const nt = VT[1].cloneNode(true) as Element
    for (const c of filhos(nt, 'clipitem', 'transitionitem', 'generatoritem')) nt.removeChild(c)
    paiV.insertBefore(nt, VT[1])
    for (const x of plano.tratados) {
      const [st, en] = [Q(off + x.seqInicio), Q(off + x.seqFim)]
      const n = MOD.broll.cloneNode(true) as Element
      base(n, novoId(), x.nome, Math.max(en - st, Math.floor(x.duracao * FPS)), st, en, 0, en - st)
      preencheFile(n, arquivo(x.caminho, infoVideo(x.duracao, FPS, QW, QH), arqModeloVideo))
      movimento(n, '100', '0', '0')
      if (x.anima?.length) {
        keyframesCentro(n, x.anima.map((p) => [p.q, (p.x + (p.s * QW) / 2 - QW / 2) / QW, (p.y + (p.s * QH) / 2 - QH / 2) / QH]), '0')
        keyframesEscala(n, x.anima.map((p) => [p.q, 100 * p.s]))
      }
      insere(nt, n)
    }
  }

  // ---------- cabeçalho da sequência ----------
  definir(seq, 'name', plano.nome)
  definir(seq, 'uuid', uuid)
  definir(seq, 'duration', fimConteudoQ)
  seq.setAttribute('MZ.EditLine', '0')
  seq.setAttribute('TL.SQAVDividerPosition', '0.5')
  return ref
}

function extensao(caminhoArq: string): string {
  const nome = caminhoArq.split(/[\\/]/).pop() ?? ''
  const i = nome.lastIndexOf('.')
  return i >= 0 ? nome.slice(i) : ''
}
