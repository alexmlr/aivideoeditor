// A abertura e o encerramento do vídeo (aba Aberturas): pôr no vídeo, mudar, tirar e escolher na linha do tempo.
// Fora do vídeo, o que a pessoa arruma na aba fica num rascunho; tirando a vinheta, ela volta para lá do jeito que estava.
import { terceiraCor } from '../core/kits'
import { useMemo } from 'react'
import { create } from 'zustand'
import { comALogo, type LogoArte } from '../core/arteAbertura'
import { quadrosEmS } from '../core/inserts'
import { ed2src, ehVinheta } from '../core/trechos'
import { trocaDe, VOL_SOM } from '../core/audio/sons'
import { ladoDe, PASSA_PADRAO, trechoVinheta, ZONA, type LadoVinheta, type MidiaVinheta, type ModeloVinheta, type SomVinheta, type TrilhaVinheta, type Vinheta } from '../core/vinheta'
import { trechosAgora } from './agora'
import { arteDe, comNome, mudarArte, porLogo, renomearArte, tirarArte, type MudaArte } from './artes'
import { vestirArte } from './logoArte'
import { tocarPassagem } from './passagem'
import { criarPasta, enviarParaPool, midiaPorId, usePool, type MidiaPool } from './pool'
import { previaAtual } from './previa'
import { useEditor } from './store'
import { instanteBom, modeloDe, temDesenho } from './vinhetaDesenho'
import { somDaVinheta, sonsDasVinhetas } from './vinhetaSom'

export const NOME_LADO: Record<LadoVinheta, string> = { abre: 'Abertura', fecha: 'Encerramento' }

const CANAL = '@seucanal'
/** O texto com que cada modelo começa. A pessoa troca pelo dela; sem trocar, mudar de modelo muda o texto também. */
const TEXTOS: Record<string, [string, string]> = {
  contagem: ['Vai começar', ''],
  inscreva: ['Inscreva-se no canal', 'e ative o sininho'],
  proximo: ['Assista também', ''],
  obrigado: ['Obrigado por assistir!', CANAL],
  marcafim: ['Até a próxima', CANAL],
}
const EXEMPLO = 'Título do vídeo'
/** O texto de exemplo do modelo: o título do vídeo, quando a decupagem já sugeriu um. (as feitas da arte da pessoa servem nos dois lados) */
export function textosDe(id: string, lado: LadoVinheta = 'abre'): [string, string] {
  if (lado === 'fecha') return modeloDe(id).lado === 'fecha' ? (TEXTOS[id] ?? TEXTOS.obrigado) : TEXTOS.obrigado
  return TEXTOS[id] ?? [useEditor.getState().titulo.trim() || EXEMPLO, '']
}
/** O texto de exemplo que ainda aparece nela ('' = nenhum): a Finalização avisa. */
export const textoDeExemplo = (v: Vinheta) =>
  (temDesenho(v) && [v.modelo.titulo, v.modelo.sub].map((x) => x.trim()).find((x) => x === EXEMPLO || x === CANAL)) || ''
const eraExemplo = (m: ModeloVinheta, lado: LadoVinheta) => {
  const [t, s] = textosDe(m.id, lado)
  return [t, EXEMPLO, ''].includes(m.titulo.trim()) && [s, ''].includes(m.sub.trim())
}

// ---------- duração ----------
/** Quantos segundos ela pode ter: um modelo, de 2 a 15; uma imagem, até 30; um vídeo, o tanto que ele tem (até 60). */
export function limitesDur(v: Pick<Vinheta, 'midia'>): [number, number] {
  const m = v.midia
  if (!m) return [2, 15]
  if (!m.video) return [1, 30]
  // (em quadros inteiros: assim o último nunca falta na exportação)
  const resta = Math.max(0.5, quadrosEmS(Math.floor(((m.dur ?? 10) - (m.mi ?? 0)) / quadrosEmS(1) + 0.01)))
  return [Math.min(1, resta), Math.min(60, resta)]
}
const cabeDur = (v: Vinheta, s: number) => {
  const [a, b] = limitesDur(v)
  // (o fim de um vídeo é o quadro dele: não arredonda)
  return Math.max(a, Math.min(b, Math.min(b, Math.round(s * 10) / 10)))
}

// ---------- o rascunho e a do vídeo ----------
/** O som que acompanha o visual: o do modelo ou, num vídeo da pessoa, o do próprio vídeo. */
const SOM_AUTO: SomVinheta = { id: 'auto', nome: 'Do modelo', vol: VOL_SOM.vinheta.padrao }
const SOM_VIDEO: SomVinheta = { ...SOM_AUTO, id: 'video', nome: 'Do vídeo' }
export const somDeFabrica = (v: Vinheta) => (v.midia?.video ? SOM_VIDEO : SOM_AUTO)
/** Quanto dura a troca com a trilha, até a pessoa mudar, e o máximo (s). */
export const TROCA_S = 1.2
export const TROCA_MAX = 4
/** As três cores com que um modelo vem. (Numa arte da pessoa, a terciária fica com a arte.) */
export function coresDoModeloDe(de: string | Pick<ModeloVinheta, 'id' | 'arte'>): Pick<ModeloVinheta, 'c1' | 'c2' | 'c3'> {
  const M = modeloDe(de)
  return { c1: M.cores[0], c2: M.cores[1], c3: typeof de !== 'string' && de.arte ? undefined : terceiraCor(M.cores) }
}
const nova = (lado: LadoVinheta): Vinheta => {
  const id = lado === 'abre' ? 'cinetica' : 'inscreva'
  return {
    lado,
    dur: lado === 'abre' ? 4 : 6,
    passa: { ...PASSA_PADRAO },
    modelo: { id, titulo: '', sub: '', ...coresDoModeloDe(id) },
    som: { ...SOM_AUTO },
    trilha: { modo: 'cruza', s: TROCA_S },
  }
}
/** `escrito`: a pessoa já mexeu nos textos (vazio também vale). Sem ele, aparecem os do exemplo. */
type Rascunho = Vinheta & { escrito?: boolean }
export const useRascunho = create<Record<LadoVinheta, Rascunho>>(() => ({ abre: nova('abre'), fecha: nova('fecha') }))
const comTexto = ({ escrito, ...v }: Rascunho): Vinheta => {
  if (escrito) return v
  const [titulo, sub] = textosDe(v.modelo.id, v.lado)
  return { ...v, modelo: { ...v.modelo, titulo, sub } }
}

/** A vinheta que está no vídeo (null = não tem). */
export const noVideo = (lado: LadoVinheta) => useEditor.getState().vinhetas.find((v) => v.lado === lado) ?? null
export const vinhetaAtual = (lado: LadoVinheta): Vinheta => noVideo(lado) ?? comTexto(useRascunho.getState()[lado])
/** A vinheta da aba (a do vídeo ou o rascunho) e se ela já está no vídeo. */
export function useVinheta(lado: LadoVinheta): { v: Vinheta; dentro: boolean } {
  const v = useEditor((s) => s.vinhetas.find((x) => x.lado === lado))
  const r = useRascunho((s) => s[lado])
  const titulo = useEditor((s) => s.titulo)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rasc = useMemo(() => comTexto(r), [r, titulo])
  return { v: v ?? rasc, dentro: !!v }
}

/** Muda a vinheta, no vídeo ou no rascunho. A duração se ajusta ao que ela passou a ser. */
export function mudarVinheta(lado: LadoVinheta, p: Partial<Vinheta>) {
  const antes = vinhetaAtual(lado)
  const v = { ...antes, ...p }
  // (o vídeo da pessoa saiu: o som dele também)
  if (v.som?.id === 'video' && !v.midia?.video) v.som = { ...SOM_AUTO, vol: v.som.vol }
  const n = { ...v, dur: cabeDur(v, v.dur) }
  if (!noVideo(lado)) {
    const [a, b] = [antes.modelo, v.modelo]
    const escrito = useRascunho.getState()[lado].escrito || (a.id === b.id && (a.titulo !== b.titulo || a.sub !== b.sub))
    return useRascunho.setState({ [lado]: { ...n, escrito } })
  }
  useEditor.setState((s) => ({ vinhetas: s.vinhetas.map((x) => (x.lado === lado ? n : x)) }))
}
export const mudarModelo = (lado: LadoVinheta, p: Partial<ModeloVinheta>) => mudarVinheta(lado, { modelo: { ...vinhetaAtual(lado).modelo, ...p } })

/** As cores são as do próprio modelo (a pessoa não escolheu outras). */
export const coresDoModelo = (m: ModeloVinheta) => {
  const { c1, c2, c3 } = coresDoModeloDe(m)
  return m.c1 === c1 && m.c2 === c2 && (!m.c3 || m.c3 === c3)
}
/** A logo que veio de uma arte é só dela. */
const semLogoDaArte = (m: ModeloVinheta): ModeloVinheta => (m.logo?.daArte ? { ...m, logo: undefined } : m)
/** Sem as palavras trocadas e com a logo no lugar do modelo. */
const semAjustes = (m: ModeloVinheta): ModeloVinheta => (m.trocas || m.lugar ? { ...m, trocas: undefined, lugar: undefined } : m)
/** O mesmo pedido em outro modelo: as cores que a pessoa escolheu ficam; as do modelo antigo dão lugar às do novo (e o texto de
 *  exemplo também). Um feito da arte dela vem sempre com as cores (e a logo) da arte, e a logo que veio de uma arte sai com ela. */
export function emOutroModelo(m: ModeloVinheta, id: string, lado: LadoVinheta = 'abre'): ModeloVinheta {
  if (id === m.id) return m
  m = semAjustes(m)
  const [titulo, sub] = eraExemplo(m, lado) ? textosDe(id, lado) : [m.titulo, m.sub]
  const arte = arteDe(id)
  if (arte) return vestirArte({ ...m, titulo, sub }, arte)
  const { arte: _, ...resto } = semLogoDaArte(m)
  return { ...resto, id, titulo, sub, ...(coresDoModelo(m) ? coresDoModeloDe(id) : { c3: m.c3 ?? (m.arte && m.arte.kit.cores.extra) }) }
}
/** A pessoa mudou o modelo: as cores, as palavras que são dele ou o lugar da logo. (Os textos, a logo e o fundo são dela.) */
export const mudouDoModelo = (m: ModeloVinheta) => !coresDoModelo(m) || !!m.cf || !!m.ct || !!m.trocas || !!m.lugar
/** Volta ao modelo como ele é, com os textos, a logo e o fundo da pessoa. */
export function resetarModelo(lado: LadoVinheta) {
  const m = vinhetaAtual(lado).modelo
  mudarModelo(lado, { ...semAjustes(m), trocas: undefined, lugar: undefined, ...coresDoModeloDe(m), cf: undefined, ct: undefined })
  mostrarVinheta(lado)
}
export const trocarModelo = (lado: LadoVinheta, id: string) => mudarVinheta(lado, { midia: undefined, modelo: emOutroModelo(vinhetaAtual(lado).modelo, id, lado) })
/** Usa um vídeo ou uma imagem da pessoa no lugar do modelo. O vídeo entra inteiro (até 60 s) e com o som dele. */
export function usarMidia(lado: LadoVinheta, m: MidiaVinheta) {
  mudarVinheta(lado, { midia: m, ...(m.video ? { dur: Math.min(60, m.dur ?? 5), som: { ...SOM_VIDEO, vol: vinhetaAtual(lado).som?.vol ?? SOM_VIDEO.vol } } : {}) })
}
/** Usa uma vinheta já escrita (uma ideia da IA): o modelo, os textos e as cores de uma vez. O logo e o fundo da pessoa ficam. */
export function usarPronta(lado: LadoVinheta, m: Partial<ModeloVinheta>) {
  // (o fundo e o texto que a pessoa tinha pintado eram das cores de antes)
  mudarVinheta(lado, { midia: undefined, modelo: { ...semAjustes(semLogoDaArte(vinhetaAtual(lado).modelo)), arte: undefined, c3: undefined, cf: undefined, ct: undefined, ...m } })
  if (!noVideo(lado)) useRascunho.setState((s) => ({ [lado]: { ...s[lado], escrito: true } }))
}
/** Troca o som dela (null = sem som: a trilha do vídeo toca por baixo dela inteira). */
export function escolherSom(lado: LadoVinheta, som: Pick<SomVinheta, 'id' | 'nome'> | null) {
  const { som: antes, trilha } = vinhetaAtual(lado)
  const modo = !som ? 'junto' : antes ? trilha.modo : 'cruza'
  mudarVinheta(lado, { som: som ? { id: som.id, nome: som.nome, vol: antes?.vol ?? VOL_SOM.vinheta.padrao } : undefined, trilha: { ...trilha, modo } })
}
export const mudarSomDela = (lado: LadoVinheta, vol: number) => {
  const { som } = vinhetaAtual(lado)
  if (som) mudarVinheta(lado, { som: { ...som, vol } })
}
export const mudarTroca = (lado: LadoVinheta, p: Partial<TrilhaVinheta>) => mudarVinheta(lado, { trilha: { ...vinhetaAtual(lado).trilha, ...p } })
const enderecos = new Map<string, string>()
/** Uma mídia de Minhas mídias, para usar na vinheta: inteira ou como logo ou fundo de um modelo. */
export function daPool(id: string): MidiaVinheta | null {
  const m: MidiaPool | null = midiaPorId(id)
  if (!m) return null
  let url = enderecos.get(id)
  if (!url) enderecos.set(id, (url = URL.createObjectURL(m.arquivo)))
  return { nome: m.nome, arquivo: m.arquivo, url, w: m.w ?? 0, h: m.h ?? 0, pool: id, ...(m.video ? { video: true, dur: m.dur ?? 5, mi: 0, thumb: m.thumb ?? undefined } : {}) }
}

// ---------- as feitas da arte da pessoa ----------
/** Esta arte como ela está agora: a que está neste lado (no vídeo ou no rascunho) ou a guardada. */
export const arteAgora = (lado: LadoVinheta, id: string) => {
  const { arte } = vinhetaAtual(lado).modelo
  return arte?.id === id ? arte : arteDe(id)
}
/** Troca o movimento, o cenário ou o ritmo: na guardada e, se for ela, na que está neste lado. */
export function ajustarArte(lado: LadoVinheta, id: string, p: MudaArte) {
  mudarArte(id, p)
  const { arte } = vinhetaAtual(lado).modelo
  if (arte?.id === id) mudarModelo(lado, { arte: { ...arte, ...p } })
}
/** Põe a logo da pessoa no meio desta arte (null = tira, e ela volta a ser só os elementos): na guardada e nas que estão em uso. */
export function porLogoNaArte(id: string, logo: LogoArte | null) {
  porLogo(id, logo)
  for (const lado of ORDEM) {
    const { arte, logo: _, ...m } = vinhetaAtual(lado).modelo
    if (arte?.id !== id) continue
    mudarVinheta(lado, { modelo: vestirArte(m, comALogo(arte, logo)) })
    mostrarVinheta(lado)
  }
}
export function nomearArte(id: string, n: string) {
  renomearArte(id, n)
  for (const lado of ORDEM) {
    const { arte } = vinhetaAtual(lado).modelo
    if (arte?.id === id) mudarModelo(lado, { arte: comNome(arte, n) })
  }
}
/** Apaga uma: a que já está num vídeo continua nele; o rascunho que a usava volta ao modelo do começo. */
export function apagarArte(id: string) {
  for (const lado of ORDEM) if (!noVideo(lado) && vinhetaAtual(lado).modelo.id === id) trocarModelo(lado, nova(lado).modelo.id)
  tirarArte(id)
}

// ---------- o arquivo da pessoa ----------
/** As aberturas da pessoa ficam nesta pasta de Minhas mídias: no próximo vídeo, já estão lá. */
export const PASTA_INTROS = 'Aberturas'
/** (quem já tem a pasta com o nome antigo continua com ela) */
export const pastaIntros = () => {
  const raiz = usePool.getState().pastas.filter((x) => !x.pai)
  return (raiz.find((x) => x.nome === PASTA_INTROS) ?? raiz.find((x) => x.nome === 'Intros'))?.id ?? null
}
/** Põe os arquivos em Minhas mídias › Aberturas (o formato é convertido, se precisar). */
export async function guardarNasIntros(files: File[]): Promise<MidiaPool[]> {
  return enviarParaPool(files, pastaIntros() ?? (await criarPasta(PASTA_INTROS, null))?.id ?? null)
}

// ---------- pôr e tirar ----------
const ORDEM: LadoVinheta[] = ['abre', 'fecha']
/**
 * Põe no vídeo: a fala anda para depois da abertura (ou o encerramento entra depois da última). Em seguida ela toca, para a pessoa já
 * ver como ficou (`tocar` = falso: só entra).
 */
export function inserirVinheta(lado: LadoVinheta, tocar = true) {
  const v = vinhetaAtual(lado)
  useEditor.setState((s) => ({ vinhetas: ORDEM.flatMap((l) => (l === lado ? [v] : s.vinhetas.filter((x) => x.lado === l))) }))
  if (!tocar) return
  useIntro.setState({ parte: 'visual' })
  selecionarVinheta(lado)
  verVinheta(lado)
}
export function removerVinheta(lado: LadoVinheta) {
  const v = noVideo(lado)
  if (!v) return
  useRascunho.setState({ [lado]: { ...v, escrito: true } })
  useEditor.setState((s) => ({ vinhetas: s.vinhetas.filter((x) => x.lado !== lado) }))
  if (useSelVinheta.getState().lado === lado) selecionarVinheta(null)
}

/** As duas mostram a mesma coisa? (O som, a duração e a transição de cada uma podem ser outros.) */
export function mesmaImagem(a: Vinheta | null | undefined, b: Vinheta | null | undefined): boolean {
  if (!a || !b) return false
  const ficha = ({ midia, modelo: { logo, foto, arte, trocas, lugar, ...m } }: Vinheta) =>
    JSON.stringify([midia && [midia.url, midia.mi, midia.titulo], Object.entries(m).filter(([, v]) => v != null).sort(), logo?.url, foto?.url, arte?.id, trocas, lugar])
  return a.modelo === b.modelo ? a.midia?.url === b.midia?.url : ficha(a) === ficha(b)
}
/** O encerramento passa a ser igual à abertura (a imagem, os textos, as cores, a logo, o som e a transição) e toca. Depois, cada um muda sozinho. */
export function repetirNoEncerramento() {
  const { depois: _, ...v } = vinhetaAtual('abre')
  const igual: Vinheta = { ...v, lado: 'fecha' }
  if (noVideo('fecha')) useEditor.setState((s) => ({ vinhetas: s.vinhetas.map((x) => (x.lado === 'fecha' ? igual : x)) }))
  else useRascunho.setState({ fecha: { ...igual, escrito: true } })
  irParaLado('fecha')
  useIntro.setState({ fonte: null, aba: null })
  selecionarVinheta('fecha')
  porOuVer('fecha')
}

/** Toca a vinheta; ainda fora do vídeo, antes a põe nele. */
export const porOuVer = (lado: LadoVinheta) => (noVideo(lado) ? verVinheta(lado) : inserirVinheta(lado))
/** Põe este modelo no vídeo: ele entra, ou toma o lugar do que já está lá, e toca. */
export function usarModelo(lado: LadoVinheta, id: string) {
  const { midia, modelo } = vinhetaAtual(lado)
  if (midia || modelo.id !== id) trocarModelo(lado, id)
  useIntro.setState({ fonte: null, aba: null })
  selecionarVinheta(lado)
  porOuVer(lado)
}
/** Usa uma mídia de Minhas mídias como a abertura (ou o encerramento); ainda fora do vídeo, já a põe nele. */
export function usarNaVinheta(lado: LadoVinheta, id: string) {
  const m = daPool(id)
  if (!m) return
  usarMidia(lado, m)
  selecionarVinheta(lado)
  porOuVer(lado)
  useIntro.setState({ fonte: null, aba: null })
}

/** A cena que a IA acabou de criar vira a vinheta, com o título por cima. O som continua o que a vinheta já tinha (o de alguns motores
 *  é só ambiente: em Som › Do vídeo, a pessoa o escolhe). */
export function usarCriada(lado: LadoVinheta, id: string, tocar: boolean) {
  const m = daPool(id)
  if (!m) return
  const { som } = vinhetaAtual(lado)
  mudarVinheta(lado, { midia: { ...m, titulo: true }, ...(m.video && { dur: Math.min(60, m.dur ?? 5) }), som: som?.id === 'video' ? { ...SOM_AUTO, vol: som.vol } : som })
  useIntro.setState({ fonte: null })
  if (!noVideo(lado)) inserirVinheta(lado, tocar)
  else if (tocar) verVinheta(lado)
}
/** A imagem que a IA acabou de criar vai para trás do modelo. */
export function fundoDaIA(lado: LadoVinheta, id: string, mostrar: boolean) {
  const foto = daPool(id)
  if (!foto) return
  mudarModelo(lado, { foto })
  if (mostrar) mostrarVinheta(lado)
}
/** Uma mídia da IA foi refeita: a nova toma o lugar da antiga também aqui, com os mesmos ajustes. */
export function trocarNasVinhetas(antiga: string, nova: string) {
  const n = daPool(nova)
  if (!n) return
  for (const lado of ORDEM) {
    const { midia, modelo, dur } = vinhetaAtual(lado)
    if (midia?.pool === antiga) mudarVinheta(lado, { midia: { ...n, titulo: midia.titulo, zoom: midia.zoom }, dur: n.video ? Math.min(dur, n.dur ?? dur) : dur })
    if (modelo.foto?.pool === antiga) mudarModelo(lado, { foto: n })
  }
}

const usa = (m: MidiaVinheta | undefined, ids: string[]) => !!m?.pool && ids.includes(m.pool)
/** A abertura e o encerramento do vídeo que usam alguma destas mídias (inteira, no logo ou no fundo). */
export const vinhetasCom = (ids: string[]) => useEditor.getState().vinhetas.filter((v) => usa(v.midia, ids) || usa(v.modelo.logo, ids) || usa(v.modelo.foto, ids)).map((v) => v.lado)
/** As mídias saíram de Minhas mídias: a vinheta feita de uma delas sai do vídeo; se era só o logo ou o fundo, sai a imagem. */
export function soltarDasVinhetas(ids: string[]) {
  for (const lado of ORDEM) {
    if (usa(vinhetaAtual(lado).midia, ids)) {
      removerVinheta(lado)
      useRascunho.setState((s) => ({ [lado]: { ...s[lado], midia: undefined } }))
    }
    const { logo, foto } = vinhetaAtual(lado).modelo
    if (usa(logo, ids)) mudarModelo(lado, { logo: undefined })
    if (usa(foto, ids)) mudarModelo(lado, { foto: undefined })
  }
}

/** O som dela acabou de ser pedido: até quanto a imagem espera, para os dois começarem juntos (ms). */
const ESPERA_SOM = 1200
/** Toca a vinheta: no começo do vídeo, do começo dela; depois de uma fala, de um pouco antes. */
export function verVinheta(lado: LadoVinheta) {
  const { p } = previaAtual
  if (!p) return
  const { ranges, edDur, fontes } = trechosAgora()
  p.setRanges(ranges, edDur, fontes)
  const r = trechoVinheta(ranges, lado)
  const T = !r || r.acc < 1e-3 ? ZONA[lado] : ed2src(ranges, Math.max(0, r.acc - 1.5))
  const v = noVideo(lado)
  if (!v?.som) return p.tocarDe(T)
  p.tratarSom()
  if (somDaVinheta(v) !== 'faz') return p.tocarDe(T)
  p.irPara(T, true)
  const { idas } = p
  void Promise.race([sonsDasVinhetas([v]), new Promise((ok) => setTimeout(ok, ESPERA_SOM))]).then(() => {
    // (a pessoa já foi para outro ponto, ou já mandou tocar)
    if (previaAtual.p === p && p.idas === idas && !p.tocando) p.tocarDe(T)
  })
}

/** Os instantes (s do vídeo editado) em que a passagem para a fala começa e acaba. */
function passagemDela(lado: LadoVinheta): [number, number] | null {
  const { ranges } = trechosAgora()
  const r = trechoVinheta(ranges, lado)
  if (!r) return null
  const fim = r.acc + (r.e - r.s)
  return lado === 'abre' ? [fim - (r.pos ?? 0), fim] : [r.acc, r.acc + (r.pre ?? 0)]
}
/** Quanto do vídeo aparece antes e depois da passagem (s). */
const EM_VOLTA = 1.3
/** Toca só a passagem entre ela e a fala; a agulha fica no meio dela. */
export function verPassagem(lado: LadoVinheta, parou: () => void = () => undefined): boolean {
  const { p } = previaAtual
  const q = passagemDela(lado)
  if (!p || !q) return false
  const { ranges, edDur, fontes } = trechosAgora()
  p.setRanges(ranges, edDur, fontes)
  return tocarPassagem(ed2src(ranges, Math.max(0, q[0] - EM_VOLTA)), ed2src(ranges, Math.min(edDur - 0.05, q[1] + EM_VOLTA)), ed2src(ranges, (q[0] + q[1]) / 2), parou)
}
/** Toca a troca entre o som dela e a trilha; a agulha fica no meio dela. */
export function ouvirTroca(lado: LadoVinheta, parou: () => void = () => undefined): boolean {
  const { p } = previaAtual
  const { ranges, edDur, fontes } = trechosAgora()
  const r = trechoVinheta(ranges, lado)
  const v = noVideo(lado)
  if (!p || !r || !v) return false
  const [a, b] = trocaDe(r, v.trilha.s)
  const T = (x: number) => ed2src(ranges, Math.max(0, Math.min(edDur - 0.05, x)))
  p.setRanges(ranges, edDur, fontes)
  p.tratarSom()
  return tocarPassagem(T(a - 1.8), T(b + 2.4), T((a + b) / 2), parou)
}
/** Mudou alguma coisa nela: com o vídeo parado, a agulha vai para um instante em que tudo já entrou na tela. */
export function mostrarVinheta(lado: LadoVinheta) {
  const { p } = previaAtual
  const v = noVideo(lado)
  if (!p || !v) return
  const T = p.currentTime
  const nela = ehVinheta(T) && ladoDe(T) === lado
  if (nela && !p.paused) return
  const s = v.midia ? Math.min(v.dur - 0.1, 0.5) : instanteBom(v.modelo, v.dur)
  if (!nela || (!v.midia && Math.abs(T - ZONA[lado] - s) > 0.01)) irNaVinheta(lado, s)
}

/** Mudou uma cor: com a agulha já nela, a pessoa continua vendo o instante em que está. */
export function deixarNaTela(lado: LadoVinheta) {
  const T = previaAtual.p?.currentTime
  if (T == null || !ehVinheta(T) || ladoDe(T) !== lado) mostrarVinheta(lado)
}

/** Leva a agulha ao segundo s da vinheta, parada (logo depois de mudar a duração, a prévia ainda não sabe dos trechos novos). */
export function irNaVinheta(lado: LadoVinheta, s: number) {
  const { p } = previaAtual
  if (!p) return
  const { ranges, edDur, fontes } = trechosAgora()
  p.setRanges(ranges, edDur, fontes)
  p.irPara(ZONA[lado] + Math.max(0, s), true)
}

// ---------- a escolhida na linha do tempo ----------
export const useSelVinheta = create<{ lado: LadoVinheta | null }>(() => ({ lado: null }))
export function selecionarVinheta(lado: LadoVinheta | null) {
  if (useSelVinheta.getState().lado !== lado) useSelVinheta.setState({ lado })
}

// ---------- a aba ----------
export type ParteIntro = 'visual' | 'passagem' | 'som'
export type FonteIntro = 'modelo' | 'arquivo' | 'ia'
/**
 * lado = a abertura ou o encerramento, nas duas abas. aba = o que a aba Aberturas mostra: os modelos, as mídias da pessoa ou a criação com a IA.
 * No Controle de Efeitos: a parte dela e de onde vem a imagem. (null = de onde veio a que está no vídeo)
 */
export const useIntro = create<{ lado: LadoVinheta; aba: FonteIntro | null; parte: ParteIntro; fonte: FonteIntro | null }>(() => ({ lado: 'abre', aba: null, parte: 'visual', fonte: null }))
export const irParaLado = (lado: LadoVinheta) => useIntro.getState().lado !== lado && useIntro.setState((s) => ({ lado, fonte: null, aba: s.aba === 'ia' ? 'ia' : null }))
