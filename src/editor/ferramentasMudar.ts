// As ferramentas da IA conectada que mudam o projeto (a lista está em core/ponte.ts). São as mesmas funções dos botões do editor, sem nada que gaste
// créditos. Cada uma faz o que der da lista que recebeu e conta à IA o que ficou de fora e por quê; quem as chama é ferramentasIA.ts.
import { VOL_SOM } from '../core/audio/sons'
import { alternarCorte, setWord } from '../core/cortes'
import { efeitoVideo, usaPonto } from '../core/efeitosVideo'
import { insDe } from '../core/inserts'
import { emTres, HEX, type Esquema } from '../core/kits'
import { acharCorrecoes, acharPalavras, falasTexto } from '../core/legendasIA'
import { camposDe, ehTpl, MO_TPL, moFalaDe, textosNovos, type Campos, type Motion, type RespostaMotion, type TplId } from '../core/motion'
import { camposDoDesenho, camposNaIA } from '../core/motionLivre'
import { fonteDe } from '../core/partes'
import type { EtapaIA } from '../core/ponte'
import { hashtag, pontoDe } from '../core/publicar'
import { arrumarTela, type MapaTela } from '../core/telaIdiomas'
import type { EfeitoFala, Fala } from '../core/tipos'
import { ed2src, src2ed } from '../core/trechos'
import type { LadoVinheta } from '../core/vinheta'
import { naMontagem, trechosAgora, trechosDoVideo } from './agora'
import { irPara } from './editarTudo'
import { alturaLeg } from './escolhasIA'
import { falasDoVideo } from './falasVideo'
import { curto, falaDe, falaNoVideo, idiomaCerto, linhaLegendas, linhaMotion, linhaTrilha, linhaVinheta, midiasNoVideo, modelosDaIA, musicas, nao, Nao, noTempo, paraTraduzir, pct, ROTA_ETAPA, vezes, type Resposta } from './ferramentasVer'
import { fmtTempo, relogio } from './formato'
import { COMECO_S } from './geracaoIA'
import { desfazer, podeDesfazer, podeRefazer, refazer } from './historico'
import { soltarDaIA } from './insercaoPool'
import { removerInsert } from './buscaInserts'
import { daPaleta } from './coresVinheta'
import { irParaFala } from './irFala'
import { escolherKit, resolverKit, todosKits } from './kits'
import { ESTILOS_LEG, mudarLegendas, useLegendas, type CfgLeg } from './legendas'
import { faltaTraduzir, porCorrecoes } from './legendasIA'
import { juntarTraducao, porTraducao, soEmArquivo, useTraducoes, type BaseTrad } from './legendasIdiomas'
import { blocoDe, mudarEfeitos, porAntesDe, porCortes, todosOsBlocos, velocidadeDosBlocos, voltarBloco } from './montagemVideo'
import { acharMotion, comTempo, motionDela, mudarMotion, pintarMotions, porMotions, removerMotion, trocarKit, trocarTemplate, usarKitNosMotions } from './motionEstado'
import { centroDoRosto } from './rostos'
import { carregarPool, midiaPorId } from './pool'
import { previaAtual } from './previa'
import { capitulosAgora, usePublicar, type Publicacao, type Rede } from './publicar'
import { ate } from './relogio'
import { mudarSom, trilhaDe, usarTrilha } from './sonsIA'
import { ehVertical, useEditor } from './store'
import { plural } from './textosIA'
import { faltaTela, porTela } from './telaTraduzida'
import { modeloDe } from './vinhetaDesenho'
import { coresDoModeloDe, inserirVinheta, mudarModelo, mudarVinheta, noVideo, removerVinheta, trocarModelo, usarPronta, vinhetaAtual } from './vinhetas'

const ED = () => useEditor.getState()
const duracao = () => trechosDoVideo().edDur
const aspas = (s: string) => '“' + curto(s.trim(), 80) + '”'

/** Faz item por item; do que não deu, fica a frase que diz por quê. */
async function cada<T>(itens: readonly T[], faz: (x: T) => string | Promise<string>): Promise<{ feitos: string[]; erros: string[] }> {
  const [feitos, erros]: string[][] = [[], []]
  for (const x of itens) {
    try {
      feitos.push(await faz(x))
    } catch (e) {
      if (!(e instanceof Nao)) throw e
      erros.push(e.message)
    }
  }
  return { feitos, erros }
}
const naoDeu = (erros: string[]) => erros.length > 0 && 'Não entrou:\n' + erros.map((e) => '- ' + e).join('\n')
/** fez = o que mudou, para a pessoa ('' = nada mudou). */
function conta(fez: string, linhas: (string | false | undefined)[], erros: string[] = [], ver?: Resposta['ver']): Resposta {
  return { texto: [...linhas, naoDeu(erros)].filter(Boolean).join('\n') || 'Nada mudou.', ...(fez ? { fez, ...(ver && { ver }) } : { erro: true as const }) }
}
const cor = (s: string): string => {
  const c = '#' + s.trim().replace(/^#/, '').replace(/^([0-9a-f])([0-9a-f])([0-9a-f])$/i, '$1$1$2$2$3$3').toLowerCase()
  return HEX.test(c) ? c : nao('"' + s + '" não é uma cor em hexadecimal, como #7b5ce8.')
}
const asCoresDela = (l: string[]): Esquema => (l.length === 2 || l.length === 3 ? emTres(l.map(cor) as Esquema) : nao('Mande as três cores, em hexadecimal: a primária, a secundária e a terciária.'))

// ---------- as etapas ----------

/** As etapas de antes desta ficam feitas, como nos botões que levam até ela. */
function liberar(rota: string) {
  if (rota !== '/editor' && rota !== '/cortes') ED().set({ cortesOk: true, ...(rota === '/exportacao' && { audioOk: true, insertsOk: true, motionOk: true }) })
}
export async function irParaEtapa(rota: string) {
  liberar(rota)
  await irPara(rota)
  await ate(() => !!previaAtual.p, 4000)
}
/** O vídeo montado (com a ordem, os motions, as mídias e a abertura) só existe da etapa de Mídias em diante: é lá que a pessoa vê a mudança. */
export const naEtapaDoVideo = async () => {
  if (!naMontagem()) await irParaEtapa(ROTA_ETAPA.midias)
}

export async function irParaPedido({ etapa, fala, segundos, tocar }: { etapa?: EtapaIA; fala?: number; segundos?: number; tocar?: boolean }): Promise<Resposta> {
  if (!etapa && fala == null && segundos == null && !tocar) nao('Diga a etapa, a fala ou o segundo do vídeo.')
  const i = fala != null ? falaNoVideo(fala).i : -1
  if (etapa) await irParaEtapa(ROTA_ETAPA[etapa])
  else if (segundos != null) await naEtapaDoVideo()
  const { p } = previaAtual
  if (!p) return { texto: 'O editor está em ' + (etapa ?? 'outra etapa') + ', mas o vídeo ainda não apareceu.' }
  // (a prévia pode ainda não saber dos trechos que acabaram de mudar)
  const { ranges, edDur, fontes } = trechosAgora()
  p.setRanges(ranges, edDur, fontes)
  if (i >= 0) irParaFala(i)
  else if (segundos != null) p.irPara(ed2src(ranges, Math.min(segundos, Math.max(0, edDur - 0.05))), true)
  if (tocar) void p.play()
  return { texto: 'O editor está ' + [etapa && 'na etapa ' + etapa, i >= 0 && 'na fala ' + fala, i < 0 && segundos != null && 'em ' + relogio(segundos)].filter(Boolean).join(', ') + (tocar ? ', tocando.' : '.') }
}

// ---------- cortar ----------

/** A fala que ficou mais perto de uma que saiu: é para onde o "Ver" leva. */
function vizinha(i: number): number | undefined {
  const { items } = ED()
  const ficou = (k: number) => items[k]?.type === 'row' && !(items[k] as Fala).cut && !(items[k] as Fala).silencio
  for (let d = 0; d < items.length; d++) for (const k of [i + d, i - d]) if (ficou(k)) return items[k].uid
}
const agoraTem = (antes: number) => 'O vídeo editado tem agora ' + fmtTempo(duracao()) + ' (tinha ' + fmtTempo(antes) + ').'

export async function cortarFalas({ falas, devolver }: { falas: number[]; devolver?: boolean }): Promise<Resposta> {
  const antes = duracao()
  let { items } = ED()
  let primeira = -1
  const { feitos, erros } = await cada([...new Set(falas)], (uid) => {
    const { i, it } = falaDe(uid)
    if (it.cut !== !!devolver) nao('A fala ' + uid + (devolver ? ' já está no vídeo.' : ' já está cortada.'))
    items = alternarCorte(items, i)
    if (primeira < 0) primeira = i
    return String(uid)
  })
  if (!feitos.length) return conta('', [], erros)
  if (!porCortes(items)) nao('Não sobraria nada no vídeo.')
  return conta((devolver ? 'devolveu ' : 'cortou ') + plural(feitos.length, 'fala', 'falas'), [(devolver ? 'De volta ao vídeo: ' : 'Cortadas: ') + feitos.join(', ') + '. ' + agoraTem(antes)], erros, { uid: vizinha(primeira) })
}

export async function cortarPalavras({ trechos, devolver }: { trechos: { fala: number; palavras: string; vez?: number }[]; devolver?: boolean }): Promise<Resposta> {
  const antes = duracao()
  let { items } = ED()
  let [n, primeira] = [0, -1]
  const { feitos, erros } = await cada(trechos, ({ fala, palavras, vez }) => {
    const { i } = falaDe(fala)
    const it = items[i] as Fala
    if (it.cut) nao('A fala ' + fala + ' está cortada inteira' + (devolver ? ': devolva-a com cortar_falas.' : '.'))
    const ks = acharPalavras(it, palavras, !!devolver, vez) ?? nao('Na fala ' + fala + ' não achei ' + aspas(palavras) + (devolver ? ' entre as palavras cortadas.' : vez && vez > 1 ? ' pela ' + vez + 'ª vez.' : '. Copie as palavras como estão em ler_roteiro.'))
    for (const k of ks) items = setWord(items, i, k, !devolver)
    n += ks.length
    if (primeira < 0) primeira = i
    return aspas(palavras) + ' (fala ' + fala + ')'
  })
  if (!feitos.length) return conta('', [], erros)
  if (!porCortes(items)) nao('Não sobraria nada no vídeo.')
  return conta((devolver ? 'devolveu ' : 'cortou ') + plural(n, 'palavra', 'palavras'), [(devolver ? 'De volta: ' : 'Cortadas: ') + feitos.join('; ') + '. ' + agoraTem(antes)], erros, { uid: vizinha(primeira) })
}

export async function corrigirTexto({ correcoes }: { correcoes: { fala: number; de: string; para: string }[] }): Promise<Resposta> {
  const { feitos, erros } = await cada(correcoes, ({ fala, de, para }) => {
    falaDe(fala)
    if (!para.trim()) nao('Fala ' + fala + ': para tirar palavras, use cortar_palavras.')
    const { items } = ED()
    const f = falasTexto(items).find((x) => x.uid === fala) ?? nao('A fala ' + fala + ' está cortada.')
    const ps = acharCorrecoes(items, [f], [{ fala: f.n, de, para, tipo: 'termo' }])
    if (!ps.length) nao('Na fala ' + fala + ' não achei ' + aspas(de) + ', ou já está assim.')
    porCorrecoes(ps)
    return aspas(de) + ' → ' + aspas(para)
  })
  return conta(feitos.length ? 'corrigiu ' + plural(feitos.length, 'trecho', 'trechos') + ' do texto' : '', [feitos.length > 0 && 'Corrigido: ' + feitos.join('; ') + '.'], erros, { uid: correcoes[0]?.fala })
}

// ---------- o vídeo base ----------

export function moverFala({ fala, antes_de: outra, voltar }: { fala: number; antes_de?: number; voltar?: boolean }): Resposta {
  falaNoVideo(fala)
  if (outra != null) falaNoVideo(outra)
  if (outra === fala) nao('"antes_de" precisa ser outra fala.')
  if (!(voltar ? voltarBloco(fala) : porAntesDe(fala, outra ?? null))) nao('A fala ' + fala + ' já está nesse lugar.')
  const { f } = falaNoVideo(fala)
  return conta('mudou uma fala de lugar', ['A fala ' + fala + ' agora vai de ' + relogio(f.ini) + ' a ' + relogio(f.fim) + '.'], [], { uid: fala })
}

/** As falas pedidas que estão no vídeo (sem nenhuma, todas). */
async function quais(falas?: number[]): Promise<{ uids: number[]; erros: string[] }> {
  if (!falas?.length) return { uids: todosOsBlocos(), erros: [] }
  const uids: number[] = []
  const { erros } = await cada([...new Set(falas)], (uid) => (falaNoVideo(uid), uids.push(uid), ''))
  return { uids, erros }
}
const emQuantas = (uids: number[], falas?: number[]) => (falas?.length ? 'em ' + plural(uids.length, 'fala', 'falas') : 'no vídeo todo')

export async function mudarVelocidade({ falas, velocidade }: { falas?: number[]; velocidade: number }): Promise<Resposta> {
  const antes = duracao()
  const { uids, erros } = await quais(falas)
  if (!uids.length) return conta('', [], erros)
  velocidadeDosBlocos(uids, Math.round(velocidade * 100) / 100)
  return conta('pôs a velocidade em ' + vezes(velocidade) + ' ' + emQuantas(uids, falas), ['Velocidade ' + vezes(velocidade) + ' ' + emQuantas(uids, falas) + '. ' + agoraTem(antes)], erros, { uid: uids[0] })
}

export async function mudarEfeitosIA({ falas, efeito, forca, tirar }: { falas?: number[]; efeito?: string; forca?: number; tirar?: boolean }): Promise<Resposta> {
  const e = efeito?.trim() ? (efeitoVideo(efeito.trim()) ?? nao('Não existe o efeito "' + efeito + '": os ids estão em ver_opcoes "efeitos".')) : null
  if (!e && !tirar) nao('Diga o efeito (ver_opcoes "efeitos") ou use tirar.')
  const { uids, erros } = await quais(falas)
  if (!uids.length) return conta('', [], erros)
  if (tirar) {
    mudarEfeitos(uids, (l) => (e ? l.filter((x) => x.id !== e.id) : []))
    return conta('tirou ' + (e ? 'o efeito ' + e.nome : 'os efeitos') + ' ' + emQuantas(uids, falas), ['Tirado ' + emQuantas(uids, falas) + '.'], erros, { uid: uids[0] })
  }
  // (a câmera se aproxima do rosto, que está num lugar em cada parte da gravação)
  const { fontes } = ED()
  const porParte = new Map<number, number[]>()
  for (const uid of uids) {
    const k = fonteDe(fontes, blocoDe(uid)!.s)
    porParte.set(k, [...(porParte.get(k) ?? []), uid])
  }
  const centros = new Map<number, [number, number] | null>()
  if (usaPonto(e!.id)) for (const k of porParte.keys()) centros.set(k, await centroDoRosto(fontes[k]))
  for (const [k, dela] of porParte) {
    const c = centros.get(k)
    const novo: EfeitoFala = { id: e!.id, ...(c && { c }), ...(forca != null && { f: forca / 100 }) }
    mudarEfeitos(dela, (l) => [...l.filter((x) => x.id !== e!.id), novo])
  }
  return conta('pôs o efeito ' + e!.nome + ' ' + emQuantas(uids, falas), [e!.nome + (forca != null ? ' com força ' + pct(forca / 100) : '') + ' ' + emQuantas(uids, falas) + '.'], erros, { uid: uids[0] })
}

// ---------- motions ----------

const kitCerto = (id: string) => (todosKits().some((k) => k.id === id) ? id : nao('Não existe o template "' + id + '": os ids estão em ver_opcoes "templates".'))
/** kit = o template do motion: o que a pessoa fez do zero ("lv") só existe no dele. */
const tipoCerto = (k: string, kit?: string): TplId => (ehTpl(k) || (k === 'lv' && motionDela(kit)) ? (k as TplId) : nao('Não existe o tipo de motion "' + k + '": os ids estão em ver_opcoes "motions".'))
/** Os textos com que o motion que a pessoa fez do zero começa. */
const comeca = (tpl: TplId, kit?: string): Campos => (tpl === 'lv' ? camposDoDesenho(motionDela(kit)!.d) : {})
/** era = os textos que o motion já tem: um feito do zero só usa os do desenho dele. */
function textosCertos(tpl: TplId, textos: Record<string, string>, era: Campos = {}) {
  const campos = camposDe(tpl, era).map(([c]) => c)
  const fora = Object.keys(textos).filter((c) => !campos.includes(c))
  if (fora.length) nao('O tipo ' + tpl + ' (' + MO_TPL[tpl].n + ') usa ' + campos.join(', ') + ', e não ' + fora.join(', ') + '.')
  if (!Object.values(textos).some((t) => t.trim())) nao('Faltam os textos do tipo ' + tpl + ': ' + campos.join(', ') + '.')
}
/** As cores que a IA pediu para os motions, para os que ela ainda vai criar neste vídeo. */
let pintura: { token: number; cores: Esquema | null } | null = null
/** As cores dos motions que já estão no vídeo, se são as mesmas em todos: os novos entram iguais. */
function coresDeAgora(): Esquema | null {
  const { motions, token } = ED()
  const c = motions[0]?.tx?.marca
  if (!motions.length) return pintura?.token === token ? pintura.cores : null
  return c && motions.every((m) => m.tx?.marca?.join() === c.join()) ? c : null
}
const seguidas = (it: Fala, trecho?: string) => !trecho?.trim() || !!acharPalavras(it, trecho)

export async function criarMotions({ motions, template }: { motions: { fala: number; tipo: string; trecho?: string; textos: Record<string, string> }[]; template?: string }): Promise<Resposta> {
  const kit = template ? kitCerto(template) : undefined
  const { items } = ED()
  const cores = coresDeAgora()
  const jaTem = new Map(ED().motions.map((m) => [moFalaDe(items, m.srcT)?.uid, m.id]))
  const pedidos: (RespostaMotion & { uid: number })[] = []
  const avisos: string[] = []
  const { erros } = await cada(motions, ({ fala, tipo, trecho, textos }) => {
    const { it } = falaNoVideo(fala)
    const tpl = tipoCerto(tipo, kit)
    textosCertos(tpl, textos, comeca(tpl, kit))
    const id = jaTem.get(fala)
    if (id != null) nao('A fala ' + fala + (id ? ' já tem o motion ' + id + ': mude-o com mudar_motion.' : ' aparece duas vezes: cada fala leva um só.'))
    jaTem.set(fala, '')
    if (!seguidas(it, trecho)) avisos.push('Na fala ' + fala + ' não achei o trecho ' + aspas(trecho!) + ': o motion acompanha a fala inteira.')
    const escritos = tpl === 'lv' ? Object.fromEntries(camposNaIA(motionDela(kit)!.d).map(([c, k]) => [k, textos[c.campo] ?? ''])) : textos
    pedidos.push({ ...escritos, uid: fala, template: tpl, trecho })
    return ''
  })
  const novos = pedidos.length ? porMotions(pedidos, kit) : []
  if (cores && novos.length) pintarMotions(novos.map((m) => m.id), cores)
  const n = pedidos.length - novos.length
  if (n) erros.push(plural(n, 'motion não coube', 'motions não couberam') + ' no vídeo.')
  if (!novos.length) return conta('', [], erros)
  return conta('criou ' + plural(novos.length, 'motion', 'motions'), ['No vídeo (id · tipo · tempo · fala · textos):', ...noTempo(novos).map(linhaMotion), ...avisos], erros, { motion: noTempo(novos)[0].id })
}

export function mudarMotionIA({ id, tipo, textos, segundos, template }: { id: string; tipo?: string; textos?: Record<string, string>; segundos?: number; template?: string }): Resposta {
  const era: Motion = acharMotion(id) ?? nao('Não existe o motion "' + id + '": os ids estão em ver_projeto.')
  if (!tipo && !textos && segundos == null && !template) nao('Diga o que muda: tipo, textos, segundos ou template.')
  const kit = template && kitCerto(template)
  const doKit = kit || era.kit
  // (um feito do zero, num template pronto, vira o tipo que combina com o texto dele)
  const vira = !!kit && era.tpl === 'lv' && (!tipo || tipo === 'lv') && !motionDela(kit)
  if (vira && (tipo || textos)) nao('O template ' + kit + ' não tem um motion feito do zero: ' + (tipo ? 'escolha outro tipo.' : 'diga também o tipo, com os textos dele.'))
  if (vira) trocarKit(id, kit)
  const tpl = vira ? acharMotion(id)!.tpl : tipo && tipo !== era.tpl ? tipoCerto(tipo, doKit) : era.tpl
  if (textos) textosCertos(tpl, textos, tpl === era.tpl && !(kit && tpl === 'lv') ? era.campos : comeca(tpl, doKit))
  // (o que a pessoa fez do zero vem do template: ele entra antes)
  if (kit && tpl === 'lv') trocarKit(id, kit)
  if (tpl !== acharMotion(id)!.tpl) trocarTemplate(id, tpl)
  if (textos)
    mudarMotion(id, (m) => {
      const { campos, diz } = textosNovos(tpl, textos, ED().items, m.srcT)
      return comTempo({ ...m, campos: { ...m.campos, ...campos } as Campos, ...(diz && { diz: { ...m.diz, ...diz } }) })
    })
  if (kit) trocarKit(id, kit)
  if (segundos != null) {
    const { ranges, edDur } = trechosAgora()
    mudarMotion(id, (m) => ({ dur: Math.max(0.5, Math.min(segundos, edDur - src2ed(ranges, edDur, m.srcT))) }))
  }
  return conta('mudou um motion', ['Agora: ' + linhaMotion(acharMotion(id)!).slice(2)], [], { motion: id })
}

export async function tirarMotions({ ids }: { ids: string[] }): Promise<Resposta> {
  const { feitos, erros } = await cada([...new Set(ids)], (id) => {
    if (!acharMotion(id)) nao('Não existe o motion "' + id + '".')
    removerMotion(id)
    return id
  })
  return conta(feitos.length ? 'tirou ' + plural(feitos.length, 'motion', 'motions') : '', [feitos.length > 0 && 'Tirados: ' + feitos.join(', ') + '.'], erros)
}

export function usarTemplate({ template, cores }: { template: string; cores?: string[] }): Resposta {
  const kit = kitCerto(template)
  const par = cores?.length ? asCoresDela(cores) : null
  escolherKit(kit)
  usarKitNosMotions(kit)
  if (cores) {
    pintura = { token: ED().token, cores: par }
    pintarMotions(ED().motions.map((m) => m.id), par)
  }
  const { motions } = ED()
  return conta('trocou o template dos motions', ['Template ' + kit + ' (' + resolverKit(kit).n + ')' + (par ? ', com ' + par.join(' e ') : '') + ': ' + (motions.length ? 'nos ' + motions.length + ' motions do vídeo e nos próximos.' : 'nos próximos motions.')], [], motions[0] && { motion: noTempo(motions)[0].id })
}

// ---------- legendas, abertura, mídias e trilha ----------

export function mudarLegendasIA(e: { ligadas?: boolean; estilo?: string; cor?: string; destaque?: string; tamanho?: number; linhas?: number; lugar?: 'baixo' | 'meio' | 'alto'; maiusculas?: boolean }): Resposta {
  const estilo = e.estilo?.trim() ? (ESTILOS_LEG.find((x) => x.id === e.estilo!.trim()) ?? nao('Não existe o estilo "' + e.estilo + '". Os que existem: ' + ESTILOS_LEG.map((x) => x.id).join(', ') + '.')) : null
  if (e.linhas != null && e.linhas !== 1 && e.linhas !== 2) nao('"linhas" é 1 ou 2.')
  const p: Partial<CfgLeg> = {
    ...(estilo && { estilo: estilo.id, on: true }),
    ...(e.ligadas != null && { on: e.ligadas }),
    ...(e.cor && { cor: cor(e.cor) }),
    ...(e.destaque && { ac: cor(e.destaque) }),
    ...(e.tamanho != null && { tam: Math.round(e.tamanho) }),
    ...(e.linhas != null && { linhas: e.linhas as 1 | 2 }),
    ...(e.lugar && { x: 50, y: alturaLeg(e.lugar, ehVertical(ED().fontes)) }),
    ...(e.maiusculas != null && { caixa: e.maiusculas }),
  }
  if (!Object.keys(p).length) nao('Diga o que muda: ligadas, estilo, cor, destaque, tamanho, linhas, lugar ou maiusculas.')
  const antes = linhaLegendas()
  mudarLegendas(p)
  const { on } = useLegendas.getState()
  return conta(Object.keys(p).join() === 'on' ? (on ? 'ligou' : 'desligou') + ' as legendas' : 'mudou as legendas', ['Agora: ' + linhaLegendas(), 'Antes: ' + antes, !on && 'Elas estão desligadas: não aparecem no vídeo.'])
}

export function mudarAbertura(e: { lado?: 'abertura' | 'encerramento'; modelo?: string; titulo?: string; texto?: string; segundos?: number; cores?: string[]; tirar?: boolean }): Resposta {
  const lado: LadoVinheta = e.lado === 'encerramento' ? 'fecha' : 'abre'
  const nome = lado === 'abre' ? 'a abertura' : 'o encerramento'
  const era = noVideo(lado)
  if (e.tirar) {
    if (!era) nao('O vídeo não tem ' + (lado === 'abre' ? 'abertura.' : 'encerramento.'))
    removerVinheta(lado)
    return conta('tirou ' + nome, ['Tirad' + (lado === 'abre' ? 'a' : 'o') + '. O vídeo tem agora ' + fmtTempo(duracao()) + '.'])
  }
  const modelos = modelosDaIA(lado)
  const id = e.modelo?.trim()
  if (id && !modelos.some((m) => m.id === id)) nao('Não existe o modelo "' + id + '": os ids estão em ver_opcoes "' + (lado === 'abre' ? 'aberturas' : 'encerramentos') + '".')
  const [c1, c2, c3] = e.cores?.length ? asCoresDela(e.cores) : []
  const textos = { ...(e.titulo != null && { titulo: e.titulo.trim() }), ...(e.texto != null && { sub: e.texto.trim() }), ...(c1 && { c1, c2, c3 }) }
  if (!era) {
    const m = modeloDe(id ?? modelos[0].id)
    if (lado === 'abre' && !e.titulo?.trim()) nao('Diga o titulo da abertura: é o que fica escrito nela.')
    usarPronta(lado, { id: m.id, ...coresDoModeloDe(m.id), ...(lado === 'abre' && { sub: '' }), ...textos })
  } else {
    if (era.midia && !id) nao(nome[0].toUpperCase() + nome.slice(1) + ' é um arquivo da pessoa, sem textos nem cores para mudar. Para trocá-lo, diga um modelo.')
    if (id && (era.midia || id !== era.modelo.id)) trocarModelo(lado, id)
    if (Object.keys(textos).length) mudarModelo(lado, { ...textos, ...(c1 && daPaleta(vinhetaAtual(lado).modelo, { c1, c2: c2!, c3 })) })
  }
  if (e.segundos != null) mudarVinheta(lado, { dur: e.segundos })
  if (!era) inserirVinheta(lado, false)
  return conta((era ? 'mudou ' : 'pôs ') + nome, ['No vídeo: ' + linhaVinheta(lado) + '. O vídeo tem agora ' + fmtTempo(duracao()) + '.'])
}

export async function inserirMidias({ midias }: { midias: { midia: string; fala: number; palavras?: string }[] }): Promise<Resposta> {
  await carregarPool()
  const livre = (falasDoVideo()[0]?.ini ?? 0) + COMECO_S
  let primeira: number | undefined
  const { feitos, erros } = await cada(midias, async ({ midia, fala, palavras }) => {
    const m = midiaPorId(midia.trim()) ?? nao('Não existe a mídia "' + midia + '": os ids estão em ver_midias.')
    const { it, f } = falaNoVideo(fala)
    const { ranges, edDur } = trechosAgora()
    const ks = palavras?.trim() ? (acharPalavras(it, palavras) ?? nao('Na fala ' + fala + ' não achei ' + aspas(palavras) + '.')) : null
    const x = ks ? src2ed(ranges, edDur, it.words![ks[0]].s) : f.ini
    if (x < livre) nao(m.nome + ': no começo do vídeo precisa aparecer quem fala. Escolha uma fala (ou palavras) depois de ' + relogio(livre) + '.')
    const onde = (await soltarDaIA(x, m.id, 0, { mudo: true })) ?? nao(m.nome + ' não coube na fala ' + fala + '.')
    const y = midiasNoVideo().find((z) => z.uid === onde.uid && z.camada === onde.camada + 1)
    primeira ??= fala
    return '- ' + m.nome + (y ? ' · ' + relogio(y.a) + ' a ' + relogio(y.b) + ' · fala ' + y.uid + ', camada ' + y.camada : '')
  })
  return conta(feitos.length ? 'pôs ' + plural(feitos.length, 'mídia', 'mídias') + ' no vídeo' : '', [feitos.length > 0 && 'No vídeo:', ...feitos], erros, { uid: primeira })
}

export async function tirarMidias({ midias }: { midias: { fala: number; camada: number }[] }): Promise<Resposta> {
  const { feitos, erros } = await cada(midias, ({ fala, camada }) => {
    const { it } = falaDe(fala)
    const v = insDe(it, camada - 1)
    if (camada < 1 || !v || v.kind === 'ap') nao('A fala ' + fala + ' não tem mídia na camada ' + camada + ': veja em ver_midias.')
    removerInsert(fala, camada - 1)
    return String(v!.name || 'mídia')
  })
  return conta(feitos.length ? 'tirou ' + plural(feitos.length, 'mídia', 'mídias') + ' do vídeo' : '', [feitos.length > 0 && 'Tiradas: ' + feitos.join(', ') + '.'], erros, { uid: midias[0]?.fala })
}

export function mudarTrilha({ som, volume, sobe_nas_pausas: sobe, tirar }: { som?: string; volume?: number; sobe_nas_pausas?: boolean; tirar?: boolean }): Resposta {
  const era = trilhaDe(ED().sons)
  if (tirar) {
    if (!era) nao('O vídeo não tem trilha.')
    usarTrilha(null)
    return conta('tirou a trilha', ['O vídeo está sem trilha. A música continua no projeto.'])
  }
  const l = musicas()
  const c = som?.trim() ? (l.find((x) => x.id === som.trim()) ?? nao('Não existe a música "' + som + '": os ids estão em ver_opcoes "sons".')) : null
  if (!c && volume == null && sobe == null) nao('Diga o que muda: som, volume, sobe_nas_pausas ou tirar.')
  if (!c && !era) nao(l.length ? 'O vídeo não tem trilha: diga qual música usar (ver_opcoes "sons").' : 'O projeto ainda não tem músicas. A pessoa cria ou envia uma em Trilha e Efeitos Sonoros.')
  if (c && c.id !== era?.som) usarTrilha(c.id, false)
  const { min, max } = VOL_SOM.trilha
  mudarSom('trilha', { ...(volume != null && { vol: Math.max(min, Math.min(max, volume)) }), ...(sobe != null && { sobe }) })
  return conta(c && c.id !== era?.som ? 'pôs a música ' + aspas(c.nome) : 'mudou a trilha', ['Trilha: ' + linhaTrilha() + '.'])
}

// ---------- textos ----------

const VAZIA: Publicacao = { titulos: [], sel: 0, descricao: '', capitulos: [], tags: [], hashtags: [], capas: [], posts: {} }
const limpos = (l: string[]) => l.map((s) => s.trim()).filter(Boolean)
export async function guardarTextos(e: { titulos?: string[]; descricao?: string; capitulos?: { fala: number; titulo: string }[]; tags?: string[]; hashtags?: string[]; capas?: string[]; posts?: { rede: Rede; texto: string }[] }): Promise<Resposta> {
  const { r: antes, indo } = usePublicar.getState()
  if (indo != null) nao('A Zivo IA está escrevendo esses textos agora: espere ela terminar.')
  if (!Object.keys(e).length) nao('Mande o que você escreveu: titulos, descricao, capitulos, tags, hashtags, capas ou posts.')
  const capitulos: Publicacao['capitulos'] = []
  const { erros } = await cada(e.capitulos ?? [], ({ fala, titulo }) => {
    if (!titulo.trim()) nao('O capítulo da fala ' + fala + ' está sem título.')
    capitulos.push({ ...pontoDe(ED().fontes, falaNoVideo(fala).f.T[0]), titulo: titulo.trim() })
    return ''
  })
  const r: Publicacao = {
    ...(antes ?? VAZIA),
    ...(e.titulos && { titulos: limpos(e.titulos), sel: 0 }),
    ...(e.descricao != null && { descricao: e.descricao.trim() }),
    ...(e.capitulos && { capitulos }),
    ...(e.tags && { tags: limpos(e.tags) }),
    ...(e.hashtags && { hashtags: limpos(e.hashtags).map(hashtag) }),
    ...(e.capas && { capas: limpos(e.capas) }),
    ...(e.posts && { posts: { ...antes?.posts, ...Object.fromEntries(e.posts.map((p) => [p.rede, p.texto.trim()])) } }),
  }
  usePublicar.setState({ antes, r, voltou: false, tirado: null, erro: '' })
  const noVideoAgora = capitulosAgora(r)
  const partes = [e.titulos && plural(r.titulos.length, 'título', 'títulos'), e.descricao != null && 'descrição', e.capitulos && plural(capitulos.length, 'capítulo', 'capítulos'), e.tags && 'tags', e.hashtags && 'hashtags', e.capas && 'textos de miniatura', e.posts && 'posts'].filter(Boolean)
  return conta(
    'escreveu ' + partes.join(', ').replace(/, ([^,]*)$/, ' e $1'),
    [
      'Guardado em Finalização, em Títulos e capítulos: ' + partes.join(', ') + '.',
      e.capitulos && noVideoAgora.length < capitulos.length && (noVideoAgora.length ? 'Só ' + noVideoAgora.length + ' capítulos aparecem' : 'Os capítulos não aparecem') + ': o YouTube pede pelo menos 3, cada um com 10 segundos ou mais.',
    ],
    erros,
  )
}

export function guardarTraducao({ idioma, codigo, legendas = [], tela = [], mostrar }: { idioma: string; codigo: string; legendas?: { n: number; t: string }[]; tela?: { n: number; t: string }[]; mostrar?: boolean }): Resposta {
  const { id, n: nome } = idiomaCerto(idioma)
  const agora = paraTraduzir()
  if (codigo.trim() !== agora.codigo) nao('O roteiro ou os textos da tela mudaram desde que você leu: os números não são mais os mesmos. Leia de novo com ler_para_traduzir.')
  const novas = new Map<BaseTrad, string>()
  for (const { n, t } of legendas) if (agora.base[n - 1] && t.trim()) novas.set(agora.base[n - 1], t.trim().replace(/\s+/g, ' '))
  const daTela: MapaTela = {}
  for (const { n, t } of tela) {
    const o = agora.tela[n - 1]?.o
    const pronto = o ? arrumarTela(t, o) : ''
    if (pronto) daTela[o] = pronto
  }
  const quantos = Object.keys(daTela).length
  if (!novas.size && !quantos && !mostrar) nao('Nenhuma tradução veio: mande legendas e tela com os números de ler_para_traduzir.')
  if (novas.size) porTraducao(juntarTraducao(useTraducoes.getState().lista.find((x) => x.id === id), id, agora.base, novas))
  if (quantos) porTela(id, daTela)
  const resta = faltaTraduzir(agora.base, id).length + faltaTela(id).length
  const feita = useTraducoes.getState().lista.some((x) => x.id === id)
  const naTela = !!mostrar && feita && !soEmArquivo(id)
  if (naTela) {
    useTraducoes.setState({ noVideo: id })
    mudarLegendas({ on: true })
  }
  return conta('guardou a tradução para ' + nome.toLowerCase(), [
    'Guardado: ' + [novas.size && plural(novas.size, 'legenda', 'legendas'), quantos && plural(quantos, 'texto da tela', 'textos da tela')].filter(Boolean).join(' e ') + '. ' + (resta ? 'Ainda faltam ' + resta + ': chame ler_para_traduzir.' : 'Está tudo em ' + nome.toLowerCase() + '.'),
    naTela && 'O vídeo está com as legendas nesse idioma. Os textos dos motions mudam de idioma no vídeo pronto, em Finalização, e na exportação.',
    mostrar && !naTela && (feita ? 'A legenda nesse idioma, escrita da direita para a esquerda, sai só num arquivo separado.' : 'Ainda não há legendas nesse idioma para mostrar.'),
  ])
}

// ---------- desfazer ----------

export function desfazerIA({ passos = 1, refazer: deNovo }: { passos?: number; refazer?: boolean }): Resposta {
  let n = 0
  while (n < Math.max(1, passos) && (deNovo ? podeRefazer() : podeDesfazer())) {
    ;(deNovo ? refazer : desfazer)()
    n++
  }
  if (!n) nao('Não há o que ' + (deNovo ? 'refazer.' : 'desfazer.'))
  return conta((deNovo ? 'refez ' : 'desfez ') + plural(n, 'mudança', 'mudanças'), [plural(n, 'passo', 'passos') + (deNovo ? ' de volta.' : ' desfeitos.').replace('desfeitos', n > 1 ? 'desfeitos' : 'desfeito') + ' O vídeo tem agora ' + fmtTempo(duracao()) + '.'])
}
