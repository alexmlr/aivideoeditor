// "Corrigir palavra" (Melhorar com Zivo IA, no Tratamento da Voz). A frase vai para a Edge Function "regravar-palavra" com até um
// minuto da voz de quem fala; a ElevenLabs fala a frase com a palavra certa, e daqui sai só a palavra, encaixada na gravação
// (core/audio/palavra.ts). O vídeo não sobe. Cada pedido traz três versões: trocar de uma para outra não custa.
import { create } from 'zustand'
import { aplicarIA, cursorIA } from '../core/audio/ia'
import { palavrasDasLetras, type Encaixe, type Letras, type PedidoEncaixe } from '../core/audio/palavra'
import { fonteDe } from '../core/partes'
import { correcaoDe, montarFrase, remarcar, trocarPalavras, type Frase } from '../core/regravar'
import type { Fala, ItemRoteiro, PalavraFala } from '../core/tipos'
import { useAchar } from './acharPalavra'
import { somarCustoIA } from './consumo'
import { andamento, chamarIA } from './funcaoIA'
import { semPasso } from './historico'
import { marcarPrevia, tocarPassagem } from './passagem'
import type { Achado } from './procura'
import { correcao, correcoesAtivas, guardarCorrecao, remendosDe, type Correcao, type VersaoPalavra } from './remendos'
import { useEditor, type FonteVideo } from './store'
import { pedir, useVoz } from './vozEstado'
import { lerCanais, lerOriginal, para16, wav } from './vozIA'

const SR = 48000
/** Versões por pedido. */
export const VERSOES = 3
/** Quanto da voz vai para a cópia (s): com menos que o mínimo ela não fica parecida. */
const AMOSTRA = 60
const AMOSTRA_MIN = 5
/** Som lido em volta da frase (s). */
const MARGEM = 1

interface Estado {
  fase: '' | 'gravando' | 'erro'
  /** Andamento estimado (0 a 1). */
  pct: number
  erro: string
  /** A correção que acabou de ficar pronta: fica na tela até a pessoa ir para outra palavra. */
  feita: string
  /** Onde a IA está trabalhando (tempo T). */
  onde: [number, number] | null
  /** Tocando a passagem da palavra. */
  ouvindo: boolean
}
const vazio: Estado = { fase: '', pct: 0, erro: '', feita: '', onde: null, ouvindo: false }
export const usePalavraIA = create<Estado>(() => vazio)
const semEd = useEditor.subscribe((s, a) => {
  if (s.token !== a.token) usePalavraIA.setState(vazio)
})
// outra palavra na busca: o resultado de antes sai da tela
const semBusca = useAchar.subscribe((s, a) => {
  if (s.texto === a.texto && s.certa === a.certa && s.ida === a.ida) return
  usePalavraIA.setState((x) => (x.feita || x.erro ? { feita: '', erro: '', fase: x.fase === 'erro' ? '' : x.fase } : x))
})
import.meta.hot?.dispose(() => {
  semEd()
  semBusca()
})

const AUTORIZO = 'edv-voz-autorizo'
/** Quem edita já confirmou que a voz é dele ou que tem autorização para usá-la (vale para as próximas vezes neste navegador). */
export const useAutorizo = create<{ ok: boolean }>(() => ({ ok: localStorage.getItem(AUTORIZO) === '1' }))
export function autorizar(ok: boolean) {
  if (ok) localStorage.setItem(AUTORIZO, '1')
  else localStorage.removeItem(AUTORIZO)
  useAutorizo.setState({ ok })
}

type Roteiro = { items: ItemRoteiro[]; fontes: FonteVideo[] }
const noTempo = (ws: PalavraFala[], off: number) => ws.map((w) => ({ ...w, s: w.s + off, e: w.e + off }))

/** O roteiro sem esta correção (e sem as mais novas, feitas em cima dela). */
function semCorrecao(s: Roteiro, c: Correcao) {
  const off = s.fontes.find((f) => f.id === c.fonte)?.off ?? 0
  const porCima = correcoesAtivas(s).filter((x) => x.n > c.n && x.antes.some((w) => correcaoDe(w) === c.id))
  let items = s.items
  const mudou: ReturnType<typeof trocarPalavras>['mudou'] = []
  for (const x of [...porCima.reverse(), c]) {
    const r = trocarPalavras(items, x.id, noTempo(x.antes, off))
    items = r.items
    mudou.push(...r.mudou)
  }
  return { items, mudou }
}

export interface Alvo {
  /** O roteiro em que a troca é feita: numa palavra já regravada, a da gravação volta antes. */
  items: ItemRoteiro[]
  frase: Frase
  fonte: FonteVideo
  velha: Correcao | null
}
/** O que será trocado e a frase que vai para a IA (null = não dá para regravar aqui). */
export function alvoDe(x: Achado | undefined, certa: string, s: Roteiro = useEditor.getState()): Alvo | null {
  const it = x && s.items[x.i]
  if (!it || it.type !== 'row' || it.start == null || !certa.trim()) return null
  let { items } = s
  let { i, de, ate } = x
  const ws = it.words!.slice(de, ate + 1)
  const id = correcaoDe(ws.find((w) => w.nova) ?? {})
  const velha = (id && correcao(id)) || null
  if (velha) {
    items = semCorrecao(s, velha).items
    const off = s.fontes.find((f) => f.id === velha.fonte)?.off ?? 0
    const outras = ws.filter((w) => correcaoDe(w) !== id)
    const t0 = Math.min(off + velha.antes[velha.de].s, ...outras.map((w) => w.s)) - 1e-6
    const t1 = Math.max(off + velha.antes[velha.ate].e, ...outras.map((w) => w.e)) + 1e-6
    const dentro = (w: PalavraFala) => w.s >= t0 && w.e <= t1
    i = items.findIndex((y) => y.type === 'row' && y.words?.some(dentro))
    const dela = (items[i] as Fala | undefined)?.words
    if (!dela) return null
    de = dela.findIndex(dentro)
    ate = dela.findLastIndex(dentro)
  }
  const { fontes } = s
  const parte = (f: Fala) => (fontes.length > 1 ? fonteDe(fontes, f.start!) : 0)
  const frase = montarFrase(items, i, de, ate, certa, (a, b) => parte(a) === parte(b) && (a.spk ?? null) === (b.spk ?? null))
  return frase && { items, frase, fonte: fontes[parte(items[i] as Fala)], velha }
}

/** A voz de quem fala, para a cópia: as falas mais perto daqui, da mesma pessoa. */
export async function lerAmostra(quem: Fala, fonte: FonteVideo, s: Roteiro): Promise<Float32Array> {
  const { items, fontes } = s
  const falas = items.flatMap((it) => {
    if (it.type !== 'row' || it.silencio || it.start == null || !it.words?.length) return []
    const f = fontes[fontes.length > 1 ? fonteDe(fontes, it.start) : 0]
    // (com mais de uma pessoa, o "falante 1" de outro arquivo pode ser outra)
    if ((it.spk ?? null) !== (quem.spk ?? null) || (it.spk != null && f !== fonte)) return []
    const a = Math.max(f.off, it.start - 0.12)
    const b = Math.min(f.off + (f.dur || 0), it.end + 0.2)
    return b - a > 0.5 ? [{ a, b, peso: (it.cut ? 1e6 : 0) + (f === fonte ? 0 : 1e5) + Math.abs(it.start - quem.start!) }] : []
  })
  falas.sort((x, y) => x.peso - y.peso)
  const usa: typeof falas = []
  let total = 0
  for (const f of falas) {
    if (total >= AMOSTRA || (f.peso >= 1e6 && total >= AMOSTRA / 3)) break
    usa.push({ ...f, b: Math.min(f.b, f.a + AMOSTRA * 1.2 - total) })
    total += f.b - f.a
  }
  if (total < AMOSTRA_MIN) throw new Error('Este vídeo tem pouca fala para a Zivo IA aprender a sua voz: são precisos uns ' + AMOSTRA_MIN + ' segundos.')
  usa.sort((x, y) => x.a - y.a)
  const sons = await Promise.all(usa.map((f) => lerOriginal(f.a, f.b)))
  const out = new Float32Array(sons.reduce((n, x) => n + x.length, 0))
  const borda = Math.round(0.008 * SR)
  let p = 0
  let pico = 1e-4
  for (const x of sons) {
    for (let i = 0; i < x.length; i++) {
      const v = x[i] * Math.min(1, (i + 1) / borda, (x.length - i) / borda)
      out[p++] = v
      if (Math.abs(v) > pico) pico = Math.abs(v)
    }
  }
  // gravação baixa: sobe, para a cópia não sair com o ruído do formato
  const g = Math.min(12, 0.7 / pico)
  if (g > 1) for (let i = 0; i < out.length; i++) out[i] *= g
  return out
}

interface VersaoFalada {
  audio: string
  letras: Letras | null
}
async function pedirFala(frase: Frase, amostra: Float32Array): Promise<VersaoFalada[]> {
  const dados = {
    texto: frase.texto, antes: frase.antes, depois: frase.depois,
    idioma: { 'PT-BR': 'pt', EN: 'en', ES: 'es', auto: '' }[useEditor.getState().idioma],
    versoes: VERSOES, autorizo: true,
    limpar: (useVoz.getState().analise?.limpeza ?? 99) < 28,
  }
  const r = await chamarIA('regravar-palavra', dados, { amostra: wav(amostra) })
  const j: { versoes?: VersaoFalada[]; custo?: number } = await r.json().catch(() => ({}))
  if (!j.versoes?.length) throw new Error('A Zivo IA respondeu num formato inesperado.')
  somarCustoIA(j.custo)
  return j.versoes
}
/** O áudio que voltou (PCM de 16 bits em 48 kHz, ou MP3) → amostras. */
async function decodificar(b64: string): Promise<Float32Array> {
  const b = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
  const mp3 = (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) || (b[0] === 0xff && (b[1] & 0xe6) === 0xe2)
  if (mp3) return (await new OfflineAudioContext(1, 1, SR).decodeAudioData(b.buffer)).getChannelData(0)
  const dv = new DataView(b.buffer)
  return Float32Array.from({ length: b.length >> 1 }, (_, i) => dv.getInt16(i * 2, true) / 32768)
}

/** Quanto do som de um canal é a voz do meio (os dois lados juntos). */
function lado(x: Float32Array, meio: Float32Array): number {
  let a = 0
  let b = 1e-12
  for (let i = 0; i < x.length; i += 2) {
    a += x[i] * meio[i]
    b += meio[i] * meio[i]
  }
  const k = a / b
  return Math.abs(k - 1) < 0.03 ? 1 : Math.max(0, Math.min(2, k))
}

/** Monta a correção com o que voltou da IA. */
async function encaixarVersoes({ items, frase, fonte }: Alvo, faladas: VersaoFalada[], som: { ini: number; cru: Float32Array; orig: Float32Array; l: number; r: number }): Promise<Omit<Correcao, 'n' | 'errada' | 'certa'>> {
  const { pals, de, ate, novas, min, max } = frase
  const { ini, cru, orig, l, r } = som
  const { off } = fonte
  const ws = pals.map((p) => (items[p.i] as Fala).words![p.k])
  const esperadas = pals.length - (ate - de + 1) + novas.length
  const pedidos: PedidoEncaixe[] = []
  for (const f of faladas) {
    const ditas = f.letras ? palavrasDasLetras(f.letras) : []
    if (ditas.length !== esperadas) continue
    pedidos.push({ sr: SR, orig, palavras: ws.map((w) => ({ s: w.s - off - ini, e: w.e - off - ini })), de, ate, min, max, fala: await decodificar(f.audio), ditas, novas: novas.length })
  }
  const bons = ((await pedir({ tipo: 'encaixar', pedidos })).encaixes ?? []).filter((e): e is Encaixe => !!e).sort((a, b) => a.custo - b.custo)
  if (!bons.length) throw new Error('Não deu para encaixar a palavra nova nesta frase. Tente de novo ou use uma palavra mais curta.')
  // as palavras mexidas por alguma das versões: trocar de versão troca todas elas
  const u0 = Math.min(...bons.map((e) => e.de))
  const u1 = Math.max(...bons.map((e) => e.ate))
  const daParte = (w: PalavraFala): PalavraFala => ({ ...w, s: w.s - off, e: w.e - off })
  const id = crypto.randomUUID().slice(0, 8)
  const fala = (items[pals[de].i] as Fala).words!
  const fimAntes = (fala[pals[u0].k - 1]?.e ?? -Infinity) - off
  const comecoDepois = (fala[pals[u1].k + 1]?.s ?? Infinity) - off
  const versoes = await Promise.all(
    bons.map(async (e, v): Promise<VersaoPalavra> => {
      const textos = [...ws.slice(e.de, de).map((w) => ({ t: w.t })), ...novas.map((t) => ({ t, nova: true })), ...ws.slice(ate + 1, e.ate + 1).map((w) => ({ t: w.t }))]
      const palavras = [
        ...ws.slice(u0, e.de).map(daParte),
        ...e.palavras.map((t, k) => ({ ...textos[k], s: ini + t.s, e: ini + t.e, cut: false })),
        ...ws.slice(e.ate + 1, u1 + 1).map(daParte),
      ].map((w): PalavraFala => ({ ...w, r: id + '.' + v }))
      // (a pausa medida no som e o tempo da transcrição nem sempre batem: as palavras não passam uma por cima da outra)
      const p = palavras[0]
      p.s = Math.min(p.e - 0.02, Math.max(p.s, fimAntes))
      const q = palavras[palavras.length - 1]
      q.e = Math.max(q.s + 0.02, Math.min(q.e, comecoDepois))
      const a = Math.max(0, e.ini - Math.round(0.4 * SR))
      return {
        palavras,
        s: ini + e.ini / SR,
        som: { 48000: { x: e.voz, fundo: e.fundo }, 16000: { x: await para16(e.voz), fundo: await para16(e.fundo) } },
        entra: e.entra / SR, sai: e.sai / SR, l, r,
        ref: cru.slice(a, e.ini + e.voz.length + Math.round(0.2 * SR)),
        refS: ini + a / SR,
        estica: e.conta.estica,
      }
    }),
  )
  return { id, fonte: fonte.id, antes: ws.slice(u0, u1 + 1).map(daParte), de: de - u0, ate: ate - u0, versoes }
}

/** Onde estão estas palavras no roteiro (tempo T): elas são achadas pelo tempo e pelo texto. */
function acharPalavras(items: ItemRoteiro[], ws: PalavraFala[]): { i: number; k0: number; k1: number } | undefined {
  const mesma = (w: PalavraFala | undefined, y: PalavraFala) => !!w && w.t === y.t && Math.abs(w.s - y.s) < 1e-3
  for (const [i, it] of items.entries()) {
    const words = it.type === 'row' ? it.words : undefined
    const k0 = words?.findIndex((w) => mesma(w, ws[0])) ?? -1
    if (k0 >= 0 && ws.every((y, j) => mesma(words![k0 + j], y))) return { i, k0, k1: k0 + ws.length - 1 }
  }
}
/** Põe no roteiro a versão v de uma correção (-1 = como era), no lugar da que estiver lá ou das palavras da gravação. */
function por(c: Correcao, v: number, velha: Correcao | null = null): boolean {
  const s = useEditor.getState()
  const off = s.fontes.find((f) => f.id === c.fonte)?.off ?? 0
  const la = lugarDe(c.id, s.items)
  let { items } = s
  const mudou: ReturnType<typeof trocarPalavras>['mudou'] = []
  // (o que foi corrigido em cima desta sai junto: foi feito com o som de antes)
  const presa = la && correcoesAtivas(s).some((x) => x.n > c.n && x.antes.some((w) => correcaoDe(w) === c.id))
  const tirar = velha && lugarDe(velha.id, items) ? velha : v < 0 || presa ? (la ? c : null) : null
  if (tirar) {
    const r = semCorrecao(s, tirar)
    items = r.items
    mudou.push(...r.mudou)
  }
  if (v >= 0) {
    const onde = lugarDe(c.id, items) ? undefined : acharPalavras(items, noTempo(c.antes, off))
    if (!onde && !lugarDe(c.id, items)) return false
    const r = trocarPalavras(items, c.id, noTempo(c.versoes[v].palavras, off), onde)
    items = r.items
    mudou.push(...r.mudou)
  }
  useEditor.setState((x) => ({
    items,
    // as palavras marcadas para motion continuam as mesmas, se a conta delas mudou
    ...(mudou.length ? { moPeds: x.moPeds.map((p) => mudou.reduce((y, m) => (m.uid === y.uid ? { ...y, sel: remarcar(y.sel, m.de, m.ate, m.novas) } : y), p)) } : {}),
  }))
  return true
}

/** Tempo esperado da resposta (s): copiar a voz e falar a frase três vezes. */
const ESPERADO = 11
/** Regrava a palavra achada na busca. */
export async function regravar(x: Achado | undefined, certa: string): Promise<void> {
  const s = useEditor.getState()
  const alvo = alvoDe(x, certa, s)
  if (!x || !alvo || usePalavraIA.getState().fase === 'gravando' || !useAutorizo.getState().ok) return
  const { frase, fonte } = alvo
  const ws = frase.pals.map((p) => (alvo.items[p.i] as Fala).words![p.k])
  const errada = ws.slice(frase.de, frase.ate + 1).map((w) => w.t).join(' ')
  usePalavraIA.setState({ ...vazio, fase: 'gravando', pct: 0.03, onde: [ws[frase.de].s, ws[frase.ate].e] })
  const naTela = marcarPrevia()
  const parar = andamento(ESPERADO, (pct) => usePalavraIA.setState({ pct }))
  try {
    const { off, dur = 0 } = fonte
    // (o começo cai numa amostra exata: o som novo entra sem ser lido entre duas)
    const ini = Math.round(Math.max(0, ws[0].s - off - MARGEM) * SR) / SR
    const fim = Math.min(dur, ws[ws.length - 1].e - off + MARGEM)
    const [canais, amostra] = await Promise.all([lerCanais(off + ini, off + fim, 2), lerAmostra(alvo.items[frase.pals[frase.de].i] as Fala, fonte, s)])
    const e = canais.getChannelData(0)
    const d = canais.getChannelData(1)
    const cru = Float32Array.from(e, (v, i) => (v + d[i]) / 2)
    // as palavras já regravadas em volta valem como parte da gravação
    const orig = cru.slice()
    aplicarIA({ sr: SR, pedacos: [], faixas: [], remendos: remendosDe({ items: alvo.items, fontes: s.fontes }, SR) }, orig, orig, 0, orig.length, (i) => off + ini + i / SR, cursorIA())
    const faladas = await pedirFala(frase, amostra)
    const nova = await encaixarVersoes(alvo, faladas, { ini, cru, orig, l: lado(e, cru), r: lado(d, cru) })
    parar()
    usePalavraIA.setState({ pct: 1 })
    await new Promise((ok) => setTimeout(ok, 350))
    const agora = useEditor.getState()
    if (agora.token !== s.token) return
    // (numa palavra que já tinha sido regravada, a da gravação volta antes)
    const c = guardarCorrecao({ ...nova, errada, certa: frase.novas.join(' ') })
    if (!por(c, 0, alvo.velha)) throw new Error('A fala mudou enquanto a Zivo IA gravava. Tente de novo.')
    usePalavraIA.setState({ ...vazio, feita: c.id })
    if (naTela()) ouvir(c.id)
  } catch (e) {
    usePalavraIA.setState({ ...vazio, fase: 'erro', erro: (e as Error).message || String(e) })
  } finally {
    parar()
    usePalavraIA.setState((x) => ({ pct: 0, onde: null, fase: x.fase === 'gravando' ? '' : x.fase }))
  }
}

/** Uma correção no roteiro: a fala, as palavras dela e a versão que está valendo (null = está como era). */
export function lugarDe(id: string, items: ItemRoteiro[] = useEditor.getState().items) {
  for (const [i, it] of items.entries()) {
    const ws = it.type === 'row' ? it.words?.filter((w) => correcaoDe(w) === id) : undefined
    if (ws?.length) return { i, fala: it as Fala, ws, versao: +ws[0].r!.slice(ws[0].r!.lastIndexOf('.') + 1) }
  }
  return null
}
/** As palavras que estão agora no lugar desta correção (as novas ou, em "Como era", as da gravação) e a fala delas. */
export function agoraEm(c: Correcao, items: ItemRoteiro[] = useEditor.getState().items): { i: number; ws: PalavraFala[] } | null {
  const off = useEditor.getState().fontes.find((x) => x.id === c.fonte)?.off
  if (off == null) return null
  const la = lugarDe(c.id, items)
  if (la) return { i: la.i, ws: la.ws.filter((w) => w.nova) }
  const onde = acharPalavras(items, noTempo(c.antes, off))
  return onde ? { i: onde.i, ws: noTempo(c.antes.slice(c.de, c.ate + 1), off) } : null
}
/** Esta vizinha também tem o som novo: ela entra junto quando a emenda fica melhor mais longe da palavra corrigida. */
export function foiJunto(c: Correcao, v: number, w: PalavraFala): boolean {
  const x = c.versoes[v]
  const a = (useEditor.getState().fontes.find((f) => f.id === c.fonte)?.off ?? 0) + (x?.s ?? 0)
  return !!x && !w.nova && w.e > a + 0.06 && w.s < a + x.som[48000].x.length / SR - 0.06
}
/** Escolhe uma versão (-1 = como era) e toca a passagem. Não custa, e não vira um passo do desfazer: o Ctrl+Z tira a correção. */
export function escolherVersao(id: string, v: number) {
  const c = correcao(id)
  if (!c) return
  semPasso(() => por(c, v))
  usePalavraIA.setState({ feita: id })
  ouvir(id)
}

/** Toca só a passagem da palavra, como ela está agora. */
export function ouvir(id: string) {
  const c = correcao(id)
  const onde = c && agoraEm(c)
  if (!onde) return
  const vivas = (useEditor.getState().items[onde.i] as Fala).words!.filter((w) => !w.cut)
  const dela = onde.ws
  if (!vivas.length || !dela.length) return
  // de um segundo e pouco antes (no começo de uma palavra) até um pouco depois
  const ini = Math.max(0, (vivas.findLast((w) => w.s <= dela[0].s - 1.1) ?? vivas[0]).s - 0.05)
  const fim = Math.min(vivas[vivas.length - 1].e + 0.12, dela[dela.length - 1].e + 1)
  // (tocando até o fim, a agulha volta para a palavra: a fala dela continua acesa no roteiro)
  if (tocarPassagem(ini, fim, dela[0].s + 0.01, () => usePalavraIA.setState({ ouvindo: false }))) usePalavraIA.setState({ ouvindo: true })
}
