// A janela em que a pessoa faz um motion do zero, ou muda um que já fez (Estudio.tsx): o desenho que ela está montando, o que está escolhido, o
// desfazer, o relógio da prévia, o rascunho que sobrevive a fechar a página e para onde ele vai no fim (o vídeo, a fala marcada, o template). As contas
// estão em core/estudio.ts; as peças novas, em partidas.ts.
import { create } from 'zustand'
import {
  adiar, alinhar, apagar, campoLivre, cheio, comDuracao, distribuir, duplicar, escolhidas, girar, incluir, linhaLivre, mover, ordenar, type Alinhar, type Cheio, type Ordem,
} from '../core/estudio'
import {
  assentado, caixaDoDesenho, desenhoGuardado, ehTexto, MAX_CAMADAS, MAX_IMAGENS, MAX_TEXTOS, mesmoDesenho, numerar, quadroDoDesenho,
  type CamadaForma, type CamadaImagem, type CamadaLivre, type CamadaTexto, type DesenhoLivre, type FormaLivre,
} from '../core/motionLivre'
import { useAbaMeio } from './abaMeio'
import { carregarFonte, fonteMo, IDS_FONTES, pesoPerto, versaoFontes } from './fontesMo'
import { renomearKit, resolverKit } from './kits'
import { useMarca } from './marca'
import { carregarKit, desenhoDe, moXfEf, quadroMo } from './motionDesenho'
import { acharMotion, atualizarDesenho, guardarDesenho, ondeFoiFeito, porDesenho, porDesenhoNaFala, quadroAgora, redesenharMotion, useMotion } from './motionEstado'
import { comoEsta, fichaLivre, motionDe, pecaDo } from './motionLivre'
import { situar } from './motionSituado'
import { moSomParar, moSomTocar } from './motionSom'
import { FORMA_NOVA, imagemPequena, medida, novaForma, novaImagem, novoTexto, paletaDaqui } from './partidas'
import { previaAtual } from './previa'

/** De onde ela veio: é para lá que o desenho volta. novo = da galeria; pedido = de um trecho marcado no roteiro. */
export type Origem = { k: 'novo' } | { k: 'motion'; id: string } | { k: 'kit'; id: string } | { k: 'pedido'; uid: number }

interface EstEstudio {
  aberto: boolean
  de: Origem
  /** null = ela ainda escolhe por onde começar. */
  d: DesenhoLivre | null
  sel: string[]
  nome: string
  /** O template em que este desenho está guardado, e como ele está lá. */
  kit: string | null
  salvo: DesenhoLivre | null
  antes: DesenhoLivre[]
  depois: DesenhoLivre[]
  /** Mudou alguma coisa que ainda não foi usada. */
  mudou: boolean
  tocando: boolean
  /** galeria = ele leva até o template que acabou de ser guardado. */
  aviso: { txt: string; erro?: boolean; galeria?: boolean } | null
  /** Pedido de escrever no texto escolhido (cada pedido é um número novo). */
  escrever: number
}
const FECHADO: EstEstudio = { aberto: false, de: { k: 'novo' }, d: null, sel: [], nome: '', kit: null, salvo: null, antes: [], depois: [], mudou: false, tocando: false, aviso: null, escrever: 0 }
export const useEstudio = create<EstEstudio>(() => FECHADO)
const E = () => useEstudio.getState()

// ---------- o rascunho ----------
const CH = 'edv-estudio'
export interface RascunhoEstudio {
  d: DesenhoLivre
  nome: string
  kit: string | null
}
/** O que ela deixou pela metade (null = nada). */
export function rascunhoEstudio(): RascunhoEstudio | null {
  try {
    const j = JSON.parse(localStorage.getItem(CH) ?? 'null') as { d?: unknown; nome?: unknown; kit?: unknown } | null
    const d = desenhoGuardado(j?.d, IDS_FONTES)
    if (!d) return null
    const kit = typeof j!.kit === 'string' && resolverKit(j!.kit).id === j!.kit && resolverKit(j!.kit).livre ? j!.kit : null
    return { d, nome: typeof j!.nome === 'string' ? j!.nome.slice(0, 40) : '', kit }
  } catch {
    return null
  }
}
export function jogarRascunhoFora() {
  try {
    localStorage.removeItem(CH)
  } catch {
    /* navegação privada */
  }
}
let espera = 0
function gravarRascunho() {
  clearTimeout(espera)
  espera = 0
  const { d, nome, kit } = E()
  if (!d?.camadas.length) return
  try {
    localStorage.setItem(CH, JSON.stringify({ d, nome, kit }))
  } catch {
    // (sem espaço no navegador: ele vale até fechar a página)
  }
}
const rascunhar = () => {
  clearTimeout(espera)
  espera = window.setTimeout(gravarRascunho, 600)
}

// ---------- abrir e fechar ----------
/** Abre a janela: num desenho que já existe (um motion do vídeo, um template dela) ou em "Por onde você quer começar?". */
export async function abrirEstudio(de: Origem = { k: 'novo' }) {
  previaAtual.p?.pause()
  if (de.k === 'motion') {
    const m = acharMotion(de.id)
    if (m?.tpl !== 'lv') return
    const [Q, d0] = [quadroAgora(), desenhoDe(m)]
    await carregarKit(fichaLivre(d0))
    const k = m.kit ? resolverKit(m.kit) : null
    const dele = k?.id === m.kit && k?.livre ? k : null
    // (ele abre como está no vídeo: com os textos, o lugar e o tamanho de agora)
    const d = { ...assentado(comoEsta(d0, m.campos), moXfEf(situar(m), Q) ?? ondeFoiFeito(d0), caixaDoDesenho(d0)), pe: Q.h > Q.w, dur: m.dur }
    comecar(d, { de, nome: dele?.n ?? '', kit: dele?.id ?? null, salvo: dele?.livre ?? null })
  } else if (de.k === 'kit') {
    const k = resolverKit(de.id)
    if (k.id !== de.id || !k.livre) return
    await carregarKit(k)
    comecar(k.livre, { de, nome: k.n, kit: k.id, salvo: k.livre })
  } else useEstudio.setState({ ...FECHADO, aberto: true, de })
}
/** O desenho entra na mesa. */
export function comecar(d: DesenhoLivre, x: Partial<Pick<EstEstudio, 'de' | 'nome' | 'kit' | 'salvo' | 'mudou'>> = {}) {
  relogio.t = null
  relogio.so = null
  vista = versaoFontes.v
  useEstudio.setState({ ...FECHADO, aberto: true, de: E().de, ...x, d })
}
/** Volta para "Por onde você quer começar?". O que ela fez continua guardado como rascunho. */
export function recomecar() {
  pararEstudio()
  if (E().mudou) gravarRascunho()
  useEstudio.setState({ ...FECHADO, aberto: true, de: E().de.k === 'pedido' ? E().de : { k: 'novo' } })
}
/** jogarFora = ela saiu sem querer guardar o que mudou. Sem isso, o que não foi usado espera por ela em "Criar do zero". */
export function fecharEstudio(jogarFora = false) {
  pararEstudio()
  clearTimeout(espera)
  if (E().mudou) {
    if (jogarFora) jogarRascunhoFora()
    else gravarRascunho()
  }
  useEstudio.setState(FECHADO)
}

// ---------- mudar ----------
let ultima = { chave: '', t: 0 }
const PASSOS = 60
function por(d: DesenhoLivre, base: DesenhoLivre, junta: boolean, sel = E().sel, doTempo = false) {
  const { antes, tocando } = E()
  if (tocando || (relogio.t != null && !doTempo)) pararEstudio()
  useEstudio.setState({ d, sel: sel.filter((id) => d.camadas.some((c) => c.id === id)), depois: [], mudou: true, aviso: null, ...(!junta && { antes: [...antes, base].slice(-PASSOS) }) })
  rascunhar()
}
/** Uma mudança no desenho. Com a mesma chave e sem pausa, várias são um passo só do desfazer (uma régua, um texto que está sendo escrito). */
export function mudar(f: (d: DesenhoLivre) => DesenhoLivre, chave = '', sel?: string[]) {
  const { d, antes } = E()
  if (!d) return
  const n = f(d)
  const agora = performance.now()
  const junta = !!chave && chave === ultima.chave && agora - ultima.t < 700 && antes.length > 0
  ultima = { chave, t: agora }
  if (n !== d) por(n, d, junta, sel, chave === 'quando' || chave === 'dur')
}
/** Um arrasto no palco ou na linha do tempo (doTempo): ele todo é um passo só, a partir de como estava (base). */
export function arrastar(n: DesenhoLivre, base: DesenhoLivre, gesto: string, doTempo = false) {
  if (n === E().d) return
  const junta = ultima.chave === gesto
  ultima = { chave: gesto, t: 0 }
  por(n, base, junta, E().sel, doTempo)
}
/** Muda as escolhidas. Os textos voltam a ter o tamanho que pedem. */
export function mudarCamadas(f: (c: CamadaLivre) => CamadaLivre, chave = '') {
  const { sel } = E()
  mudar((d) => {
    let mudou = false
    const camadas = d.camadas.map((c) => {
      if (!sel.includes(c.id)) return c
      const n0 = f(c)
      const n = n0 !== c && ehTexto(n0) ? medida(n0, d.pe, undefined, linhaLivre(n0, d.pe)) : n0
      mudou ||= n !== c
      return n
    })
    return mudou ? { ...d, camadas } : d
  }, chave && chave + sel.join())
}
export const mudarTextos = (p: Partial<CamadaTexto>, chave = '') => {
  mudarCamadas((c) => (ehTexto(c) ? { ...c, ...p } : c), chave)
  if (!p.fonte && !p.peso) return
  // (a letra nova pode ainda estar chegando: quando ela chega, o texto é medido de novo)
  const { d, sel } = E()
  for (const c of d ? escolhidas(d, sel) : []) if (ehTexto(c)) void carregarFonte(fonteMo(c.fonte), pesoPerto(fonteMo(c.fonte), c.peso))
}
export const mudarFormas = (p: Partial<CamadaForma>, chave = '') => mudarCamadas((c) => (c.tipo === 'forma' ? limpa({ ...c, ...p }) : c), chave)
export const mudarImagens = (p: Partial<CamadaImagem>, chave = '') => mudarCamadas((c) => (c.tipo === 'imagem' ? limpa({ ...c, ...p }) : c), chave)
/** O que vale para qualquer camada (a transparência, a sombra, o movimento…). undefined tira. */
export const mudarTodas = (p: Partial<Pick<CamadaLivre, 'opaco' | 'sombra' | 'vivo' | 'quando'>>, chave = '') => mudarCamadas((c) => limpa({ ...c, ...p }), chave)
/** Sem os campos vazios: dois desenhos iguais têm de ser iguais também guardados. */
function limpa<T extends CamadaLivre>(c: T): T {
  const n = { ...c }
  for (const k of Object.keys(n) as (keyof T)[]) if (n[k] === undefined) delete n[k]
  return n
}
export const mudarDesenho = (p: Partial<Pick<DesenhoLivre, 'saida' | 'som'>>) => mudar((d) => ({ ...d, ...p }))
export const mudarDuracao = (dur: number) => mudar((d) => comDuracao(d, dur), 'dur')

export function desfazer() {
  const { d, antes, depois } = E()
  if (!d || !antes.length) return
  por2(antes[antes.length - 1], antes.slice(0, -1), [...depois, d])
}
export function refazer() {
  const { d, antes, depois } = E()
  if (!d || !depois.length) return
  por2(depois[depois.length - 1], [...antes, d], depois.slice(0, -1))
}
function por2(d: DesenhoLivre, antes: DesenhoLivre[], depois: DesenhoLivre[]) {
  ultima = { chave: '', t: 0 }
  pararEstudio()
  useEstudio.setState({ d, antes, depois, sel: E().sel.filter((id) => d.camadas.some((c) => c.id === id)), mudou: true, aviso: null })
  rascunhar()
}

// ---------- escolher ----------
export const escolher = (sel: string[]) => useEstudio.setState({ sel })
export const alternar = (id: string) => useEstudio.setState((s) => ({ sel: s.sel.includes(id) ? s.sel.filter((x) => x !== id) : [...s.sel, id] }))
export const escolherTudo = () => useEstudio.setState((s) => ({ sel: s.d?.camadas.map((c) => c.id) ?? [] }))
/** O campo do texto fica pronto para escrever. */
export const escreverEm = (id: string) => useEstudio.setState((s) => ({ sel: [id], escrever: s.escrever + 1 }))

// ---------- pôr ----------
const CHEIO: Record<Cheio, string> = { textos: 'Um motion tem até ' + MAX_TEXTOS + ' textos.', imagens: 'Um motion tem até ' + MAX_IMAGENS + ' imagens.', camadas: 'Um motion tem até ' + MAX_CAMADAS + ' camadas.' }
export const avisar = (txt: string, erro = false) => useEstudio.setState({ aviso: { txt, erro } })
/** O que chega depois entra um instante depois: a animação já nasce em ordem. */
const horaNova = (d: DesenhoLivre) => (d.camadas.length ? Math.min(d.dur - 1, 1.5, Math.round((Math.max(...d.camadas.map((c) => c.quando)) + 0.15) * 100) / 100) : 0)
/** No meio do quadro; se já houver algo ali, um pouco para o lado. */
function noMeio<T extends CamadaLivre>(d: DesenhoLivre, c: T): T {
  const Q = quadroDoDesenho(d.pe)
  let [x, y] = [Math.round((Q.w - c.w) / 2), Math.round((Q.h - c.h) / 2)]
  while (d.camadas.some((o) => Math.abs(o.x + o.w / 2 - x - c.w / 2) < 8 && Math.abs(o.y + o.h / 2 - y - c.h / 2) < 8)) [x, y] = [x + 36, y + 36]
  return { ...c, x, y }
}
function entra(c: CamadaLivre) {
  const { d } = E()
  if (!d) return false
  const falta = cheio(d, c.tipo)
  if (falta) {
    avisar(CHEIO[falta], true)
    return false
  }
  const nova = { ...noMeio(d, c), quando: horaNova(d), ...(ehTexto(c) && { campo: campoLivre(d)! }) } as CamadaLivre
  mudar((x) => ({ ...x, camadas: [...x.camadas, nova] }), '', [nova.id])
  return true
}
/** Um texto novo, com a letra e a cor do último que ela pôs. Já fica pronto para escrever. s = o que ela copiou de outro lugar. */
export function porTexto(s = '') {
  const { d } = E()
  if (!d) return
  const u = d.camadas.findLast(ehTexto)
  const novo = novoTexto(d.pe, s || 'Seu texto', Math.round(quadroDoDesenho(d.pe).w * 0.058), { alinha: 'centro', ...(u ? { fonte: u.fonte, peso: u.peso, cor: u.fundo ? '#ffffff' : u.cor, realce: u.realce, caixa: u.caixa, ent: u.ent } : { realce: paletaDaqui().a }) })
  if (entra(novo)) useEstudio.setState((s) => ({ escrever: s.escrever + 1 }))
}
export function porForma(qual: FormaLivre) {
  const { d } = E()
  if (!d) return
  const { w, h, ...p } = FORMA_NOVA[qual]
  const { a, b } = paletaDaqui()
  // (a cor que marca; se a última forma já é dela, a segunda)
  const u = d.camadas.findLast((c) => c.tipo === 'forma')
  entra(novaForma(qual, w, h, { cor: u && u.tipo === 'forma' && u.cor === a ? b : a, ...p }))
}
export async function porImagem(f: File | string) {
  const { d } = E()
  if (!d) return
  const falta = cheio(d, 'imagem')
  if (falta) return avisar(CHEIO[falta], true)
  try {
    const im = await imagemPequena(f)
    const Q = quadroDoDesenho(d.pe)
    entra(novaImagem(im, Q.w * (d.pe ? 0.6 : 0.34), Q.h * (d.pe ? 0.32 : 0.46)))
  } catch (e) {
    avisar((e as Error).message || 'Não deu para ler esta imagem.', true)
  }
}
export const porLogo = () => {
  const { logo } = useMarca.getState()
  if (logo) void porImagem(logo)
}

// ---------- as ações das escolhidas ----------
export function duplicarEscolhidas() {
  const { d, sel } = E()
  if (!d || !sel.length) return
  const r = duplicar(d, sel)
  mudar(() => r.d, '', r.ids)
  if (r.nao) avisar(CHEIO[r.nao], true)
}
export function apagarEscolhidas(ids = E().sel) {
  if (ids.length) mudar((d) => apagar(d, ids))
}
export const ordenarEscolhidas = (para: Ordem) => mudar((d) => ordenar(d, E().sel, para))
export const alinharEscolhidas = (como: Alinhar) => mudar((d) => alinhar(d, E().sel, como))
export const distribuirEscolhidas = (eixo: 'h' | 'v') => mudar((d) => distribuir(d, E().sel, eixo))
export const moverEscolhidas = (dx: number, dy: number) => mudar((d) => mover(d, E().sel, dx, dy), 'setas')
export const girarEscolhidas = (giro: number, chave = '') => mudar((d) => girar(d, E().sel, giro), chave)
export const adiarEscolhidas = (ds: number) => mudar((d) => adiar(d, E().sel, ds), 'quando')
let copiadas: CamadaLivre[] = []
let coladas = 0
export function copiarEscolhidas() {
  const { d, sel } = E()
  if (!d || !sel.length) return
  copiadas = escolhidas(d, sel)
  coladas = 0
}
export function colar() {
  const { d } = E()
  if (!d || !copiadas.length) return
  const r = incluir(d, copiadas, { desvio: 32 * ++coladas })
  mudar(() => r.d, '', r.ids)
  if (r.nao) avisar(CHEIO[r.nao], true)
}

// ---------- o relógio ----------
/** O instante que o palco mostra (null = parado, com tudo na tela) e, se só uma camada está se mostrando, qual. Fica fora do React: o palco o lê a cada quadro e avisa quem `ouve`. */
export const relogio = { t: null as number | null, ini: 0, ate: 0, so: null as string | null, ouvem: new Set<(t: number | null, dur: number) => void>() }
const andando = (t: number, ate: number, so: string | null) => {
  relogio.t = t
  relogio.ini = performance.now() - t * 1000
  relogio.ate = ate
  relogio.so = so
}
/** Toca o motion inteiro, com os sons dele, a partir de onde a agulha está. */
export function tocarEstudio() {
  const { d } = E()
  if (!d?.camadas.length) return
  const de = relogio.t != null && !relogio.so && relogio.t < d.dur - 0.1 ? relogio.t : 0
  andando(de, d.dur, null)
  useEstudio.setState({ tocando: true })
  moSomTocar('estudio', motionDe(d), de, useMotion.getState().somOn, quadroMo(d.pe))
}
export function pararEstudio() {
  relogio.t = relogio.so = null
  moSomParar('estudio')
  if (E().tocando) useEstudio.setState({ tocando: false })
}
/** Pausa onde está. */
export function pausarEstudio() {
  moSomParar('estudio')
  if (E().tocando) useEstudio.setState({ tocando: false })
}
/** A agulha vai para um instante, sem tocar. */
export function irParaInstante(t: number) {
  const { d } = E()
  if (!d) return
  pausarEstudio()
  relogio.so = null
  relogio.t = Math.max(0, Math.min(d.dur - 0.001, t))
}
/** A escolhida chega de novo, para a pessoa ver a animação que acabou de escolher; o resto fica parado. depois = quanto tempo a mais (o movimento que continua). */
export function mostrarEntrada(depois = 0.3) {
  const { d, sel, tocando } = E()
  const c = d && escolhidas(d, sel)[0]
  if (!c || tocando) return
  andando(Math.max(0, c.quando - 0.12), (pecaDo(d).entram.get(c.id) ?? c.quando) + depois, c.id)
}
/** O instante de agora; no fim, ele volta a ficar parado. */
export function instanteAgora(): number | null {
  if (relogio.t == null || (!E().tocando && !relogio.so)) return relogio.t
  relogio.t = (performance.now() - relogio.ini) / 1000
  if (relogio.t >= relogio.ate) pararEstudio()
  return relogio.t
}

/** O nome com que ele vai para "Meus templates". */
export const MAX_NOME = 28
export function nomear(nome: string) {
  useEstudio.setState({ nome: nome.slice(0, MAX_NOME) })
  if (E().mudou) rascunhar()
}

// ---------- as letras que chegam depois ----------
let vista = 0
/** Uma letra acabou de chegar: os textos voltam a ter o tamanho certo. Não conta como uma mudança dela. */
export function letrasChegaram() {
  if (vista === versaoFontes.v) return
  vista = versaoFontes.v
  const { d, salvo } = E()
  if (!d) return
  const camadas = d.camadas.map((c) => (ehTexto(c) ? medida(c, d.pe, undefined, linhaLivre(c, d.pe)) : c))
  if (camadas.every((c, i) => c === d.camadas[i])) return
  const n = { ...d, camadas }
  useEstudio.setState({ d: n, ...(salvo === d && { salvo: n }) })
}

// ---------- para onde ele vai ----------
/** Está igual ao template em que foi guardado? */
export const guardadoComoEsta = ({ d, salvo }: Pick<EstEstudio, 'd' | 'salvo'>) => !!d && !!salvo && (d === salvo || mesmoDesenho(numerar(d), salvo))
const LADO_CAPA = 640
/** O desenho numa imagem, num fundo neutro que deixa as cores dele aparecerem: é o que a Zivo IA vê, e só ele, sem o vídeo. */
export function capaDoDesenho(d: DesenhoLivre, lado = LADO_CAPA): string {
  const Q = quadroDoDesenho(d.pe)
  const k = lado / Math.max(Q.w, Q.h)
  const cv = Object.assign(document.createElement('canvas'), { width: Math.round(Q.w * k), height: Math.round(Q.h * k) })
  const c = cv.getContext('2d')!
  const g = c.createLinearGradient(0, 0, cv.width, cv.height)
  g.addColorStop(0, '#8a93a8')
  g.addColorStop(1, '#5d667c')
  c.fillStyle = g
  c.fillRect(0, 0, cv.width, cv.height)
  c.scale(k, k)
  pecaDo(d).parado(c)
  return cv.toDataURL('image/jpeg', 0.84)
}
/** Guarda em "Meus templates" (ou atualiza o que já está lá). false = não coube no navegador. */
export function guardarComoTemplate(outro = false): boolean {
  const { d, kit } = E()
  const nome = E().nome.trim()
  if (!d?.camadas.length) return false
  const n = numerar(d)
  const capa = capaDoDesenho(n, 480)
  const novo = outro || !kit
  const id = novo ? guardarDesenho(n, nome || 'Meu motion', capa) : atualizarDesenho(kit, n, capa) ? kit : null
  if (id && !novo && nome && nome !== resolverKit(id).n) renomearKit(id, nome)
  if (!id) {
    avisar('Não há espaço no navegador para guardar. Exclua um template que não usa mais e tente de novo.', true)
    return false
  }
  useEstudio.setState({ d: n, kit: id, salvo: n, nome: resolverKit(id).n, ...(E().de.k === 'kit' && { mudou: false }), aviso: { txt: novo ? 'Guardado em Meus templates.' : 'Template atualizado.', galeria: true } })
  if (E().de.k === 'kit') jogarRascunhoFora()
  else rascunhar()
  return true
}
/** Põe no vídeo: no lugar do motion que ela estava mudando, na fala marcada ou onde a agulha está. */
export function usarNoVideo() {
  const { d, de, kit } = E()
  if (!d?.camadas.length) return
  const [n, k] = [numerar(d), kit ?? undefined]
  if (de.k === 'motion' && acharMotion(de.id)) redesenharMotion(de.id, n, k)
  else if (de.k !== 'pedido' || !porDesenhoNaFala(de.uid, n, k)) porDesenho(n, k)
  if (E().mudou) jogarRascunhoFora()
  useEstudio.setState({ mudou: false })
  fecharEstudio()
}
/** Fecha e deixa a galeria aberta nele. */
export function verNosTemplates() {
  fecharEstudio()
  useAbaMeio.setState({ aba: 'motion', sub: 'kits' })
}
