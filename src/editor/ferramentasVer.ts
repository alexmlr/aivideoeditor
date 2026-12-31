// As ferramentas da IA conectada que só olham o projeto (a lista está em core/ponte.ts): o roteiro com os números das falas, o que já está no
// vídeo e o que o editor oferece. As que mudam alguma coisa estão em ferramentasMudar.ts.
import { textoDe, resumoCortes } from '../core/cortes'
import { EFEITOS_VIDEO, FAMILIAS_FX } from '../core/efeitosVideo'
import { CAMADAS_MAX, insDe, insFaixas } from '../core/inserts'
import { GRUPOS_KIT } from '../core/kits'
import { foraDeOrdem, ordemDoRoteiro } from '../core/montagem'
import { MO_COMUNS, MO_TPL, moFalaDe, type Motion } from '../core/motion'
import { CENAS_NA_TELA, guiaImpacto } from '../core/motionCena'
import { guiaDela, guiaFala, guiaTipos } from '../core/motionIA'
import type { Tema } from '../core/ponte'
import type { FalaComTempo } from '../core/publicar'
import type { TextoTela } from '../core/telaIdiomas'
import type { Fala } from '../core/tipos'
import { ed2src, quadroNoTempo, semGravacao, src2ed } from '../core/trechos'
import type { LadoVinheta } from '../core/vinheta'
import { trechosDoVideo } from './agora'
import { emAndamento } from './emAndamento'
import { ETAPAS } from './etapas'
import { falasDoVideo } from './falasVideo'
import { fmtTempo, relogio } from './formato'
import { resolverKit, todosKits, useKits } from './kits'
import { ESTILOS_LEG, useLegendas } from './legendas'
import { faltaTraduzir } from './legendasIA'
import { baseDaTraducao, IDIOMAS, idiomaDe, useTraducoes, type BaseTrad, type Idioma } from './legendasIdiomas'
import { capturarQuadro } from './miniatura'
import { descreve } from './modelosServe'
import { motionDela } from './motionEstado'
import { caminhoPasta, carregarPool, usePool } from './pool'
import { nomeAtual } from './projetos'
import { capitulosAgora, usePublicar } from './publicar'
import { trilhaDe } from './sonsIA'
import { useCriados } from './sonsVideo'
import { ehVertical, useEditor } from './store'
import { REGRAS_TELA, textosNoVideo } from './telaIA'
import { faltaTela, temTela, textosDaTela } from './telaTraduzida'
import { plural } from './textosIA'
import { MODELOS, modeloDe } from './vinhetaDesenho'
import { noVideo } from './vinhetas'

/** A resposta de uma ferramenta. */
export interface Resposta {
  /** O que a IA lê. */
  texto: string
  /** JPEG em base64. */
  imagem?: string
  /** Não deu para fazer o que ela pediu. */
  erro?: true
  /** O que mudou no projeto, como a pessoa lê no aviso: "cortou 3 falas". */
  fez?: string
  /** A fala ou o motion para onde o "Ver" do aviso leva. */
  ver?: { uid?: number; motion?: string }
}

/** O que não deu para fazer, numa frase para a IA: ela corrige e tenta de novo, ou explica à pessoa. */
export class Nao extends Error {}
export function nao(txt: string): never {
  throw new Nao(txt)
}

const ED = () => useEditor.getState()
/** Quanto texto vai de uma vez (letras). */
const PAGINA = 20000
export const curto = (s: string, n = 90) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s)
const numaLinha = (s: string) => s.replace(/\s*\n\s*/g, ' / ')
export const pct = (v: number) => Math.round(v * 100) + '%'
export const vezes = (v: number) => String(Math.round(v * 100) / 100).replace('.', ',') + '×'

// ---------- as falas ----------

/** As falas do vídeo como ele sai, com o tempo de cada uma, pelo número. */
export const tempos = (): Map<number | undefined, FalaComTempo> => new Map(falasDoVideo().map((f) => [f.uid, f]))
export function falaDe(uid: number): { i: number; it: Fala } {
  const i = ED().items.findIndex((x) => x.uid === uid)
  const it = ED().items[i]
  return it?.type === 'row' && !it.silencio ? { i, it } : nao('Não existe a fala ' + uid + ': os números estão em ler_roteiro.')
}
/** Uma fala que está no vídeo. */
export function falaNoVideo(uid: number): { i: number; it: Fala; f: FalaComTempo } {
  const x = falaDe(uid)
  const f = tempos().get(uid)
  return f ? { ...x, f } : nao('A fala ' + uid + ' está cortada. Para usá-la, devolva-a com cortar_falas.')
}

// ---------- o projeto ----------

const NOME_ETAPA: Record<string, string> = { '/editor': 'upload', '/cortes': 'decupagem', '/audio': 'voz', '/inserts': 'midias', '/exportacao': 'finalizacao' }
export const ROTA_ETAPA = Object.fromEntries(Object.entries(NOME_ETAPA).map(([rota, id]) => [id, rota]))
const FAZENDO = { '': '', exportar: 'exportando o vídeo', editar: 'editando o vídeo todo com a Zivo IA', decupar: 'transcrevendo e cortando o vídeo', ia: 'esperando uma resposta da Zivo IA' }

const textosEscritos = (m: Motion) =>
  MO_TPL[m.tpl].campos
    .flatMap(([c]) => (m.campos[c]?.trim() ? [c + ': ' + numaLinha(m.campos[c].trim())] : []))
    .join(' | ')
/** Um motion numa linha: o id, o tipo, quando aparece, em que fala e o que está escrito. */
export function linhaMotion(m: Motion): string {
  const { items, ranges, edDur } = trechosDoVideo()
  const a = src2ed(ranges, edDur, m.srcT)
  const it = moFalaDe(items, m.srcT)
  return '- ' + m.id + ' · ' + m.tpl + ' (' + MO_TPL[m.tpl].n + ') · ' + relogio(a) + ' a ' + relogio(a + m.dur) + (it?.uid != null ? ' · fala ' + it.uid : '') + ' · ' + curto(textosEscritos(m), 260)
}
export const noTempo = (ms: Motion[]) => ms.toSorted((a, b) => falaOnde(a) - falaOnde(b))
function falaOnde(m: Motion) {
  const { ranges, edDur } = trechosDoVideo()
  return src2ed(ranges, edDur, m.srcT)
}

/** As mídias que estão por cima do vídeo, na ordem em que aparecem (a camada como a pessoa a vê: a 1 é a de baixo). */
export function midiasNoVideo() {
  const { items, fontes, fps, ranges, edDur } = trechosDoVideo()
  return Array.from({ length: CAMADAS_MAX }, (_, c) => c)
    .flatMap((c) =>
      insFaixas(items, fontes, ranges, edDur, fps, c).map(({ i, a, b }) => {
        const it = items[i] as Fala
        const v = insDe(it, c)
        return { uid: it.uid!, camada: c + 1, a, b, nome: String(v?.name || v?.q || 'mídia'), video: !!v?.isVideo }
      }),
    )
    .sort((x, y) => x.a - y.a)
}
/** A abertura ou o encerramento numa linha. */
export function linhaVinheta(lado: LadoVinheta): string {
  const v = noVideo(lado)
  if (!v) return 'não tem'
  const { titulo, sub, id, c1, c2, arte } = v.modelo
  const texto = [titulo, sub].map((s) => s.trim()).filter(Boolean).map((s) => '“' + s + '”').join(' e ')
  return (v.midia ? 'um arquivo da pessoa (' + v.midia.nome + ')' : (arte ? 'feita da arte da pessoa (' + arte.kit.n + ')' : id + ' (' + modeloDe(id).n + ')') + (texto && ', ' + texto) + ', cores ' + c1 + ' e ' + c2) + ', ' + String(v.dur).replace('.', ',') + ' s'
}
export function linhaTrilha(): string {
  const t = trilhaDe(ED().sons)
  return t ? '“' + t.nome + '” (' + t.som + '), ' + Math.round(t.vol) + ' dB' + (t.sobe !== false ? ', mais alta quando ninguém fala' : '') : 'não tem'
}
export function linhaLegendas(): string {
  const l = useLegendas.getState()
  return (l.on ? 'ligadas' : 'desligadas') + ' · estilo ' + l.estilo + ' · tamanho ' + Math.round(l.tam) + '% · ' + l.linhas + (l.linhas > 1 ? ' linhas' : ' linha') + ' · cor ' + l.cor + ' · destaque ' + l.ac + ' · ' + (l.y < 34 ? 'no alto' : l.y < 64 ? 'no meio' : 'embaixo') + (l.caixa ? ' · em maiúsculas' : '')
}
function linhaPublicar(): string {
  const { r } = usePublicar.getState()
  if (!r) return 'ainda não'
  const tem = [
    r.titulos.length && r.titulos.length + ' títulos (o escolhido: “' + (r.titulos[r.sel] ?? '') + '”)',
    r.descricao.trim() && 'descrição',
    r.capitulos.length && capitulosAgora(r).length + ' capítulos',
    r.tags.length && r.tags.length + ' tags',
    r.hashtags.length && r.hashtags.length + ' hashtags',
    r.capas.length && r.capas.length + ' textos de miniatura',
    Object.keys(r.posts).length && 'posts para ' + Object.keys(r.posts).join(', '),
  ].filter(Boolean)
  return tem.join(', ') || 'ainda não'
}
const comSinal = (it: Fala, txt: string) => '[' + it.uid + '] ' + txt

export const SEM_PROJETO = 'Não há um projeto pronto aberto no editor. A pessoa precisa abrir um dos projetos dela ou enviar um vídeo e clicar em "Decupar com Zivo IA", na etapa Upload do vídeo.'

export function verProjeto(): Resposta {
  const { fontes, pronto, items, motions } = ED()
  const fazendo = FAZENDO[emAndamento()]
  if (!pronto) return { texto: (fontes.length ? 'Há um vídeo na etapa Upload (' + fontes.map((f) => f.name).join(', ') + '), mas ele ainda não foi transcrito. ' : '') + (fazendo ? 'O editor está ' + fazendo + '.' : SEM_PROJETO) }
  const { edDur } = trechosDoVideo()
  const { falas, palavras, pausas } = resumoCortes(items)
  const noAr = falasDoVideo()
  const blocos = items.filter((it): it is Fala => it.type === 'row' && !it.cut)
  const vel = blocos.filter((it) => it.vel && it.vel !== 1)
  const fx = blocos.filter((it) => it.fx?.length)
  const midias = midiasNoVideo()
  const kit = resolverKit()
  const { lista } = useTraducoes.getState()
  const base = lista.length ? baseDaTraducao(items, fontes) : []
  const linhas = [
    'Projeto: ' + nomeAtual(ED()),
    'Vídeo: ' + (ehVertical(fontes) ? 'em pé (9:16)' : 'deitado (16:9)') + ' · editado com ' + fmtTempo(edDur) + ' · gravação de ' + fmtTempo(fontes.reduce((a, f) => a + (f.dur || 0), 0)) + (fontes.length > 1 ? ' em ' + fontes.length + ' partes' : ''),
    'Etapa aberta: ' + (ETAPAS.find((e) => e.rota === location.pathname)?.nome ?? '') + ' (' + (NOME_ETAPA[location.pathname] ?? '') + ')',
    fazendo && 'Agora o editor está ' + fazendo + ': espere terminar para mudar o vídeo.',
    'Roteiro: ' + noAr.length + ' falas no vídeo · cortadas: ' + plural(falas, 'fala', 'falas') + ', ' + plural(palavras, 'palavra solta', 'palavras soltas') + ' e ' + plural(pausas, 'pausa', 'pausas'),
    foraDeOrdem(items) && 'Ordem: a pessoa mudou a ordem da gravação',
    vel.length > 0 && 'Velocidade: ' + vel.map((it) => comSinal(it, vezes(it.vel!))).join(', '),
    fx.length > 0 && 'Efeitos: ' + fx.map((it) => comSinal(it, it.fx!.map((e) => e.id).join(' + '))).join(', '),
    'Abertura: ' + linhaVinheta('abre'),
    'Encerramento: ' + linhaVinheta('fecha'),
    'Trilha: ' + linhaTrilha(),
    'Legendas: ' + linhaLegendas(),
    'Mídias por cima do vídeo: ' + (midias.length ? midias.length + ' (ver_midias)' : 'nenhuma'),
    'Títulos e capítulos: ' + linhaPublicar(),
    lista.length > 0 &&
      'Idiomas: ' + lista.map((t) => idiomaDe(t.id).n + ' (' + t.id + (faltaTraduzir(base, t.id).length ? ', faltam legendas' : '') + (textosDaTela().length && !temTela(t.id) ? ', sem os textos da tela' : faltaTela(t.id).length ? ', faltam textos da tela' : '') + ')').join(', '),
    '',
    'Template dos motions: ' + kit.id + ' (' + kit.n + ')',
    motions.length ? 'Motions (id · tipo · tempo · fala · textos):\n' + noTempo(motions).map(linhaMotion).join('\n') : 'Motions: nenhum',
  ]
  return { texto: linhas.filter((l) => l !== false && l !== undefined).filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n') }
}

// ---------- o roteiro ----------

/** O texto da fala com o que foi cortado entre ~tis~. */
function comCortes(it: Fala): string {
  const partes: { cut: boolean; ws: typeof ws }[] = []
  const ws = it.words ?? []
  for (const w of ws) {
    const p = partes[partes.length - 1]
    if (p?.cut === w.cut) p.ws.push(w)
    else partes.push({ cut: w.cut, ws: [w] })
  }
  return partes.map((p) => (p.cut ? '~' + textoDe(p.ws).trim() + '~' : textoDe(p.ws).trim())).join(' ')
}

export function lerRoteiro({ cortadas, a_partir_de: desde }: { cortadas?: boolean; a_partir_de?: number }): Resposta {
  const { items } = ED()
  if (desde != null) falaDe(desde)
  const quando = tempos()
  const pessoas = [...new Set(items.flatMap((it) => (it.type === 'row' && it.spk && !it.silencio ? [it.spk] : [])))]
  const linhas: string[] = []
  let [bloco, letras, comecou, resta] = ['', 0, desde == null, 0]
  for (const { i } of ordemDoRoteiro(items)) {
    const it = items[i]
    if (it.type !== 'row') {
      bloco = it.name ?? ''
      continue
    }
    if (it.silencio || it.uid == null) continue
    comecou ||= it.uid === desde
    const f = quando.get(it.uid)
    if (!comecou || (!f && !cortadas)) continue
    if (letras > PAGINA) {
      resta = it.uid
      break
    }
    // (um bloco em que nada ficou não aparece)
    if (bloco) linhas.push((linhas.length ? '\n' : '') + '## ' + bloco)
    bloco = ''
    const dela = pessoas.length > 1 && it.spk ? '(Pessoa ' + (pessoas.indexOf(it.spk) + 1) + ') ' : ''
    linhas.push(comSinal(it, (f ? relogio(f.ini) + '–' + relogio(f.fim) + ' ' : '✂ ') + dela + (f ? (cortadas ? comCortes(it) : f.t) : textoDe(it.words ?? []).trim() || (it.t ?? ''))))
    letras += linhas[linhas.length - 1].length
  }
  if (!linhas.length) return { texto: 'Nenhuma fala no vídeo' + (cortadas ? '.' : ': todas estão cortadas. Veja-as com cortadas = true.') }
  return { texto: linhas.join('\n') + (resta ? '\n\n(Continua: chame de novo com a_partir_de = ' + resta + ')' : '') }
}

// ---------- as opções ----------

/** Os modelos de abertura ou de encerramento que a IA pode usar (os que pedem o logo da pessoa ficam de fora: ela não tem de onde tirá-lo). */
export const modelosDaIA = (lado: LadoVinheta) => MODELOS.filter((m) => m.lado === lado && !m.id.startsWith('marca'))
export const musicas = () => useCriados.getState().lista.filter((c) => c.tipo === 'trilha')
const lista = (xs: [string, string][]) => xs.map(([id, d]) => '- ' + id + ': ' + d).join('\n')
const grupoDe = new Map<string, string>(GRUPOS_KIT)

const OPCOES: Record<Tema, () => string> = {
  motions: () => {
    const dela = motionDela()
    return [
      'Os tipos: "- id = nome (os textos que ele usa): como preencher".',
      guiaTipos([...MO_COMUNS, ...CENAS_NA_TELA]) + (dela ? '\n' + guiaDela(dela, true) : ''),
      guiaFala(),
      guiaImpacto(0, CENAS_NA_TELA, ehVertical(ED().fontes), false),
    ].join('\n\n')
  },
  templates: () => {
    const { meus } = useKits.getState()
    return 'Em uso: ' + resolverKit().id + '\n' + lista(todosKits().map((k) => [k.id, k.n + ' (' + (meus.includes(k) ? 'criado pela pessoa' : (grupoDe.get(k.grupo ?? '') ?? 'outro')) + '). ' + k.desc]))
  },
  legendas: () => 'Agora: ' + linhaLegendas() + '\n\nOs estilos:\n' + lista(ESTILOS_LEG.map((e) => [e.id, e.n + '. ' + e.d])),
  aberturas: () => 'No vídeo: ' + linhaVinheta('abre') + '\n\n' + lista(modelosDaIA('abre').map((m) => [m.id, descreve(m)])),
  encerramentos: () => 'No vídeo: ' + linhaVinheta('fecha') + '\n\n' + lista(modelosDaIA('fecha').map((m) => [m.id, descreve(m)])),
  efeitos: () => FAMILIAS_FX.map((f) => f.nome + '\n' + lista(EFEITOS_VIDEO.filter((e) => e.familia === f.id).map((e) => [e.id, e.nome + '. ' + e.dica + ' (força normal: ' + Math.round(e.f * 100) + ')']))).join('\n\n'),
  sons: () => {
    const l = musicas()
    return 'No vídeo: ' + linhaTrilha() + '\n\n' + (l.length ? 'Músicas do projeto:\n' + lista(l.map((c) => [c.id, c.nome + (c.meu ? ' (arquivo da pessoa)' : '')])) : 'O projeto ainda não tem músicas. A pessoa cria ou envia uma em Trilha e Efeitos Sonoros.')
  },
  idiomas: () => {
    const { lista: feitas } = useTraducoes.getState()
    return lista(IDIOMAS.map((x) => [x.id, x.n + (feitas.some((t) => t.id === x.id) ? ' (já tem legendas neste vídeo)' : '')]))
  },
}
export const verOpcoes = ({ tema }: { tema: Tema }): Resposta => ({ texto: OPCOES[tema]() })

// ---------- as mídias e a imagem ----------

const MIDIAS_MAX = 200
export async function verMidias(): Promise<Resposta> {
  await carregarPool()
  const { midias } = usePool.getState()
  const daPool = midias.slice(0, MIDIAS_MAX).map((m) => {
    const pasta = caminhoPasta(m.pasta).map((p) => p.nome).join(' › ')
    return '- ' + m.id + ' · ' + m.nome + ' · ' + (m.video ? 'vídeo de ' + fmtTempo(m.dur ?? 0) : 'imagem') + (m.w && m.h ? (m.h > m.w ? ', em pé' : m.w > m.h ? ', deitad' + (m.video ? 'o' : 'a') : ', quadrad' + (m.video ? 'o' : 'a')) : '') + (pasta ? ' · pasta ' + pasta : '')
  })
  const no = midiasNoVideo()
  return {
    texto: [
      midias.length ? 'Minhas mídias (id · nome · o que é · pasta):\n' + daPool.join('\n') + (midias.length > MIDIAS_MAX ? '\n(e mais ' + (midias.length - MIDIAS_MAX) + ')' : '') : 'Minhas mídias está vazia: a pessoa envia as imagens e os vídeos no editor.',
      no.length ? 'No vídeo:\n' + no.map((x) => '- fala ' + x.uid + ', camada ' + x.camada + ' · ' + relogio(x.a) + ' a ' + relogio(x.b) + ' · ' + x.nome).join('\n') : 'No vídeo: nenhuma.',
    ].join('\n\n'),
  }
}

async function base64(b: Blob): Promise<string> {
  const u = new Uint8Array(await b.arrayBuffer())
  let s = ''
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000))
  return btoa(s)
}
/** O lado maior da imagem que vai para a IA (px): dá para ver tudo e não pesa na conversa. */
const LADO_QUADRO = 768
export async function verQuadro({ fala, segundos }: { fala?: number; segundos?: number }): Promise<Resposta> {
  const { fontes, ranges, edDur } = trechosDoVideo()
  const f = fala != null ? falaNoVideo(fala).f : null
  const x = f ? (f.w0 + f.w1) / 2 : (segundos ?? nao('Diga a fala ou o segundo do vídeo.'))
  if (x > edDur) nao('O vídeo editado tem ' + fmtTempo(edDur) + '.')
  if (semGravacao(ed2src(ranges, x))) nao('Em ' + relogio(x) + ' não há gravação: é a abertura, o encerramento ou um espaço em branco.')
  const { k, t } = quadroNoTempo(fontes, ranges, x)
  const { url, file } = fontes[k]
  const b = await capturarQuadro(url ?? nao('O arquivo do vídeo não está aberto no editor.'), file, t, LADO_QUADRO)
  return { texto: 'A gravação em ' + relogio(x) + ' do vídeo editado' + (f ? ', na fala ' + fala : '') + '.', imagem: await base64(b) }
}

// ---------- o que falta traduzir ----------

export function idiomaCerto(txt: string): Idioma {
  const s = txt.trim().toLowerCase()
  return IDIOMAS.find((x) => x.id.toLowerCase() === s || x.n.toLowerCase() === s) ?? nao('Não conheço o idioma "' + txt + '". Os que existem: ' + IDIOMAS.map((x) => x.id + ' (' + x.n + ')').join(', ') + '.')
}
/** Um número curto que muda quando os textos mudam (FNV-1a). */
function resumo(txt: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < txt.length; i++) h = Math.imul(h ^ txt.charCodeAt(i), 0x01000193)
  return (h >>> 0).toString(36)
}
/** As legendas e os textos da tela de agora, na ordem em que são numerados, e o código que diz se eles ainda são os mesmos. */
export function paraTraduzir(): { base: BaseTrad[]; tela: TextoTela[]; codigo: string } {
  const { items, fontes } = ED()
  const base = baseDaTraducao(items, fontes)
  const tela = textosDaTela()
  return { base, tela, codigo: resumo([...base.map((b) => b.f + b.o), '', ...tela.map((t) => t.o)].join('\n')) }
}
export function lerParaTraduzir({ idioma }: { idioma: string }): Resposta {
  const { id, n } = idiomaCerto(idioma)
  const { base, tela, codigo } = paraTraduzir()
  const falta = new Set(faltaTraduzir(base, id))
  const naTela = textosNoVideo(faltaTela(id))
  if (!falta.size && !naTela.length) return { texto: 'Já está tudo em ' + n.toLowerCase() + ': as legendas e os textos da tela.' }
  let letras = 0
  const cabe = (l: string) => (letras += l.length + 1) <= PAGINA
  const legendas = base.flatMap((b, i) => (falta.has(b) ? [i + 1 + ': ' + b.o] : [])).filter(cabe)
  const numero = new Map(tela.map((t, i) => [t.o, i + 1]))
  const textos = naTela.flatMap((g) => g.ts.map((t) => numero.get(t.o) + ' (' + g.que + (t.uma ? ', uma palavra só' : '') + '): ' + t.o)).filter(cabe)
  const resta = falta.size - legendas.length + naTela.reduce((a, g) => a + g.ts.length, 0) - textos.length
  return {
    texto: [
      'Para: ' + n.toLowerCase() + ' (' + id + ')\nCódigo: ' + codigo,
      legendas.length > 0 && 'LEGENDAS, na ordem em que são ditas. Traduza o sentido, do jeito que se fala nesse idioma. Cada número continua sendo uma legenda, com o que é dito nela, e cabe em duas linhas curtas (até 84 letras).\n' + legendas.join('\n'),
      textos.length > 0 && 'TEXTOS DA TELA (dos motions, da abertura e do encerramento):\n' + REGRAS_TELA.join('\n') + '\n\n' + textos.join('\n'),
      'Devolva com guardar_traducao: idioma, codigo, legendas = [{"n": 1, "t": "…"}] e tela = [{"n": 1, "t": "…"}].' + (resta > 0 ? ' Ainda faltam ' + resta + ': depois de guardar estes, chame ler_para_traduzir de novo.' : ''),
    ].filter(Boolean).join('\n\n'),
  }
}
