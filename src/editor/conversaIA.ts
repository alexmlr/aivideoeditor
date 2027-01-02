// A conversa de "Editar o vídeo todo com Zivo IA" (Upload): a pessoa conta como quer o vídeo, a IA (Edge Function "editar-video") monta o plano e
// pergunta o que mudaria o resultado. O valor que ela autoriza quem pergunta é o aplicativo (gastoEdicao.ts), e quem edita é o editarTudo.ts.
// À IA só vão textos (a conversa, o que é dito no vídeo) e, com um vídeo de referência, uma imagem com quadros dele.
import { create } from 'zustand'
import { comEscolhas, escolhasDoPlano, formaDoPlano, lerPlano, MODELO, NAO, planoParaIA, SEM_ESCOLHAS, type Escolhas, type PlanoEdicao } from '../core/edicaoIA'
import { recarregarCreditosIA } from '../lib/creditosIA'
import { ligarGrade } from './BotaoGrade'
import { catalogo, contaDoVideo, dadosDoVideo, opcoesEdicao, planoBase } from './catalogoIA'
import { somarCustoIA } from './consumo'
import { somaCustos, type Custo } from './custoEdicao'
import { ajustarVideo, ajustesDe, comoFoi, completar, conferirFeito, editarVideo, esquecerEdicao, NOME_PASSO, oQueFaltou, useEdicao, type Passo } from './editarTudo'
import { decididas, marcasDe, pedidoDasEscolhas, SEM_MIDIAS, tipoVideo, usaAsDela, type AbaEscolha, type Marca } from './escolhasIA'
import { estimarConversa } from './estimativaIA'
import { andamento, chamarIA } from './funcaoIA'
import { pagar, useCaixa, zerarCaixa } from './gastoEdicao'
import { escolherVideos } from './processar'
import { desfazer, marcaDoModelo, pedidoDoModelo, semOTemplateDele, TUDO_DO_MODELO, type Segue } from './seguirModelo'
import { useEditor, type FonteVideo } from './store'
import { lerVideoModelo, textoDoModelo, tirarVideoModelo, useVideoModelo } from './videoModelo'

/** Uma pergunta da IA, com as respostas prontas para clicar. */
export interface Pergunta {
  texto: string
  opcoes: string[]
}
export interface Recado {
  id: number
  /** app = o próprio aplicativo (não vai para a IA). */
  de: 'pessoa' | 'ia' | 'app'
  texto: string
  /** O que a pessoa escolheu nos cartões: como a IA lê (junto do texto), como aparece na conversa e o que vale mais do que o plano dela. */
  pede?: string
  marcas?: Marca[]
  escolhas?: Escolhas
  perguntas?: Pergunta[]
  /** O fim de uma edição: como ela terminou, o que cada passo fez e quanto ela gastou (US$). */
  titulo?: string
  passos?: Passo[]
  gasto?: number
}
interface Conversa {
  aberta: boolean
  /** O painel pequeno no canto (editando ou com o resultado), no lugar da janela. */
  painel: boolean
  /** A pessoa veio pelo botão "Editar no estilo de outro vídeo": o primeiro passo é o modelo, e é para ele que "Recomeçar" volta. */
  pedeModelo: boolean
  /** Esse passo está na tela (ModeloEdicao.tsx). */
  noModelo: boolean
  /** O que a IA copia do modelo e a parte que a pessoa está definindo, com o painel dela aberto por cima (PainelEscolha.tsx). */
  segue: Segue[]
  parte: Segue | ''
  /** Antes do plano: o que a pessoa escolheu nos cartões e a aba aberta. */
  escolhas: Escolhas
  aba: AbaEscolha
  /** Com o plano: os cartões abertos no lugar dele, para trocar uma parte ('' = nenhum). */
  galeria: AbaEscolha | ''
  msgs: Recado[]
  rascunho: string
  /** As respostas marcadas nas perguntas da última resposta da IA, na ordem delas. */
  respostas: string[]
  pensando: boolean
  pct: number
  erro: string
  /** O plano, com o que a pessoa mexeu, e o último como a IA o montou. */
  plano: PlanoEdicao | null
  planoIA: PlanoEdicao | null
  /** Quando a IA respondeu pela última vez (ms): por uns minutos, a próxima resposta custa menos. */
  ultima: number
}
const NOVA = { msgs: [] as Recado[], rascunho: '', respostas: [] as string[], pensando: false, pct: 0, erro: '', plano: null, planoIA: null, ultima: 0, aba: 'estilo' as const, galeria: '' as const, parte: '' as const }
export const useConversa = create<Conversa>(() => ({ aberta: false, painel: false, pedeModelo: false, noModelo: false, segue: TUDO_DO_MODELO, escolhas: SEM_ESCOLHAS, ...NOVA }))
const CO = () => useConversa.getState()
const EU = () => useEdicao.getState()

/** Abre a janela. modelo = pelo botão "Editar no estilo de outro vídeo". */
export function abrirConversa(modelo = false) {
  // (sem mudança esperando o clique, o plano na tela é o de como o vídeo está agora)
  const { plano, msgs, pedeModelo } = CO()
  const igual = !!plano && !!EU().feito && !ajustesDe(plano).length
  conferirFeito()
  // (sem ser para seguir um modelo, o vídeo do Upload é o que vai ser editado)
  if (!modelo && ehOModelo(useVideoModelo.getState(), useEditor.getState().fontes)) tirarVideoModelo()
  // a conversa que já segue um modelo continua de onde parou
  const segueUm = pedeModelo && !!msgs.length && !!useVideoModelo.getState().arq
  const noModelo = modelo && !segueUm
  useConversa.setState({ aberta: true, painel: false, pedeModelo: modelo || segueUm, noModelo, parte: '', escolhas: noModelo ? noPassoDoModelo() : doComeco(), ...(igual ? { plano: EU().feito } : {}) })
}
export const fecharConversa = () => useConversa.setState({ aberta: false, parte: '' })
/** De volta ao primeiro passo, com o que a pessoa já tinha escolhido e escrito. */
export function recomecar() {
  useConversa.setState({ ...NOVA, painel: false, noModelo: CO().pedeModelo, rascunho: escrito, escolhas: doComeco() })
  zerarCaixa()
  esquecerEdicao()
}
// outro vídeo no lugar do que estava aberto: a conversa era daquele (o primeiro, escolhido na própria janela, não a apaga)
const semEd = useEditor.subscribe((s, a) => {
  if (s.token === a.token || !a.fontes.length) return
  escrito = ''
  recomecar()
  useConversa.setState({ escolhas: SEM_ESCOLHAS })
})
import.meta.hot?.dispose(semEd)

// ---------- o vídeo de modelo e o da pessoa ----------

type LeModelo = Pick<ReturnType<typeof useVideoModelo.getState>, 'arquivo' | 'erro'>
const mesmoArquivo = (a: File, b?: File) => a === b || (!!b && a.name === b.name && a.size === b.size && a.lastModified === b.lastModified)
/** O vídeo do Upload é o próprio modelo: falta a gravação que a IA vai editar. (se ele não abriu, não serve de modelo) */
const ehOModelo = ({ arquivo, erro }: LeModelo, fontes: FonteVideo[]) => !!arquivo && !erro && fontes.length === 1 && mesmoArquivo(arquivo, fontes[0].file)
export function useModeloNoUpload(): boolean {
  const fontes = useEditor((s) => s.fontes)
  return useVideoModelo((s) => ehOModelo(s, fontes))
}
/** O vídeo que está no Upload é o já editado: ele vira o modelo. (continua lá, com o que já foi feito nele, até a gravação ser escolhida) */
export function usarComoModelo() {
  const f = useEditor.getState().fontes[0]?.file
  if (f) void lerVideoModelo(f)
}
/** O vídeo que a IA vai editar, escolhido na própria janela: entra no lugar do que estava no Upload, e o que a pessoa já disse aqui fica. */
export function escolherGravacao(fs: File[]) {
  const { rascunho, escolhas, aba, noModelo } = CO()
  ligarGrade()
  void escolherVideos(fs)
  useConversa.setState({ rascunho, escolhas, aba, noModelo })
}
/** Sem modelo: as galerias de estilo ou, se a conversa já começou, o plano. */
export const seguirSemModelo = () => useConversa.setState({ pedeModelo: false, noModelo: false, escolhas: doComeco() })

/** As escolhas do começo, com o passo do modelo aberto no meio da conversa: já foram para a IA e podem ter mudado no plano. */
let guardadas: Escolhas | null = null
/** Ali valem só as feitas nele. Ela volta sem escolher um modelo: as do começo continuam como estavam. */
function noPassoDoModelo(): Escolhas {
  const { escolhas, msgs } = CO()
  // ("com a cara do modelo" é o mesmo que copiar os motions dele)
  const e = escolhas.template === MODELO ? { ...escolhas, template: '' } : escolhas
  if (!msgs.length || guardadas) return e
  guardadas = escolhas
  return TUDO_DO_MODELO.reduce((a, id) => ({ ...a, ...desfazer(id) }), e)
}
function doComeco(): Escolhas {
  const e = guardadas ?? CO().escolhas
  guardadas = null
  return e
}

// ---------- as escolhas da pessoa ----------

/** Marca uma escolha nos cartões, antes do plano. */
export const escolher = (x: Partial<Escolhas>) => useConversa.setState((s) => ({ escolhas: { ...s.escolhas, ...x } }))
export function limparEscolhas() {
  escrito = ''
  useConversa.setState({ escolhas: SEM_ESCOLHAS, segue: TUDO_DO_MODELO, rascunho: '' })
}
/** As mídias da pessoa marcadas agora: no plano ou, antes dele, nos cartões. */
export const minhasAgora = (): string[] => CO().plano?.minhas.ids ?? CO().escolhas.minhas ?? []
/** O plano com uma parte trocada pelos cartões. As mídias vêm de dois lugares: mexer nas de um não tira as do outro. */
export function comTroca(plano: PlanoEdicao, x: Partial<Escolhas>): PlanoEdicao {
  const { minhas, midias } = plano
  const origem = x.origem ?? (x.midias === NAO ? '' : x.midias ? (minhas.usar ? 'duas' : 'ia') : x.minhas ? (midias.usar ? 'duas' : 'minhas') : '')
  // (as primeiras dela num jogo ou num tutorial: já cobrem o vídeo)
  const cobrir = x.cobrir ?? (x.minhas?.length && !minhas.ids.length && tipoVideo(CO().escolhas.tipo)?.cobre ? 'sim' : '')
  return comEscolhas(plano, { ...SEM_ESCOLHAS, ...x, origem, cobrir })
}
/** Com o plano na tela: troca uma parte dele pelos mesmos cartões. */
export function trocarNoPlano(x: Partial<Escolhas>) {
  const { plano, planoIA } = CO()
  if (!plano) return
  const p = comTroca(plano, x)
  // (o que a IA pediu para a música era para o clima que ela escolheu: noutro, não serve; de volta a ele, serve)
  const daIA = planoIA?.trilha
  const eraDela = !!daIA && (!plano.trilha.pedido || plano.trilha.pedido === daIA.pedido)
  const pedido = x.pedido ?? (x.trilha && eraDela ? (x.trilha === daIA.clima ? daIA.pedido : '') : p.trilha.pedido)
  useConversa.setState({ plano: { ...p, trilha: { ...p.trilha, pedido }, cores: x.cores === undefined ? p.cores : x.cores } })
}
/** O que foi a IA que escolheu, para os cartões dizerem (o que a pessoa já tinha marcado antes do plano fica de fora). */
export function escolhasDaIA(planoIA: PlanoEdicao | null, dela: Escolhas): Escolhas {
  if (!planoIA) return SEM_ESCOLHAS
  const x = escolhasDoPlano(planoIA)
  const ou = (k: 'trilha' | 'template' | 'legendas' | 'midias') => (dela[k] || x[k] === NAO ? '' : x[k])
  return { ...x, trilha: ou('trilha'), template: ou('template'), legendas: ou('legendas'), midias: ou('midias') }
}

let proxId = 1
const recado = (m: Omit<Recado, 'id'>) => useConversa.setState((s) => ({ msgs: [...s.msgs, { id: proxId++, ...m }] }))

// ---------- o pedido à IA ----------

/** Letras de cada recado (o limite da função "editar-video") e quantos vão (os últimos). */
export const MAX_MSG = 2400
const MAX_MSGS = 20
/** Por quanto tempo as instruções continuam na memória da IA (ms; são 5 min, com folga). */
const QUENTE = 4.5 * 60e3
/** O que a resposta tem além das letras contadas: o plano atual. */
const LETRAS_PLANO = 1300

const paraIA = (m: Recado) => ({
  de: m.de,
  texto: [m.pede, m.texto, ...(m.perguntas ?? []).map((q) => '- ' + q.texto + (q.opcoes.length ? ' (' + q.opcoes.join(' / ') + ')' : ''))].filter(Boolean).join('\n').slice(0, MAX_MSG),
})
/** As mídias da própria pessoa não estão no plano que a IA monta: ela precisa saber que existem. */
function sobreAsDela(): string {
  const { plano, escolhas } = CO()
  const n = plano?.minhas.usar ? plano.minhas.ids.length : 0
  if (n) return 'Também ' + (n > 1 ? 'entram ' + n + ' mídias' : 'entra uma mídia') + ' da própria pessoa, ' + (plano!.minhas.cobrir ? 'cobrindo quase o vídeo todo' : 'nos momentos certos') + ': em "midias" ficam só as que você cria.'
  // (antes do plano, isso vai no recado das escolhas)
  return !plano && usaAsDela(escolhas) ? '' : 'Se a pessoa quiser usar fotos ou gravações dela, é ela que escolhe quais, em Edição, Minhas mídias: o plano não tem um campo para isso.'
}
function dados() {
  const { feito, passos, dela } = EU()
  // (depois de editado, quase tudo o que está no vídeo foi a IA que pôs)
  const { video, roteiro } = dadosDoVideo(feito ? dela : undefined, !!feito)
  const { arq } = useVideoModelo.getState()
  const falhas = passos.filter((x) => x.estado === 'falhou' || x.estado === 'pulou').map((x) => NOME_PASSO[x.k] + ' (' + x.txt + ')')
  return {
    conversa: CO().msgs.filter((m) => m.de !== 'app').slice(-MAX_MSGS).map(paraIA),
    video: [video, sobreAsDela(), feito && 'Você já editou este vídeo: o plano atual é como ele está agora.' + (falhas.length ? ' Não saiu: ' + falhas.join('; ') + '.' : '')].filter(Boolean).join('\n'),
    roteiro,
    modelo: arq ? textoDoModelo(arq) : '',
    imagens: arq ? [arq.mosaico] : [],
  }
}
/** Quanto custa a próxima resposta. `mais` = o que a pessoa está escrevendo; `porVir` = as imagens que ainda vão entrar no pedido. */
export function custoDaResposta(mais = '', agora = Date.now(), porVir = 0): Custo {
  const { conversa, video, roteiro, modelo, imagens } = dados()
  const { plano, ultima } = CO()
  const letras = conversa.reduce((a, m) => a + m.texto.length, 0) + video.length + roteiro.length + modelo.length + mais.length + (plano ? LETRAS_PLANO : 0)
  const usd = estimarConversa(letras, imagens.length + porVir, agora - ultima < QUENTE)
  return { usd, max: usd * 1.5 }
}

const linha = (x: unknown, max: number) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, max).trim() : '')
/** Até três perguntas, cada uma com duas a quatro respostas curtas. */
export function lerPerguntas(x: unknown): Pergunta[] {
  if (!Array.isArray(x)) return []
  return x.slice(0, 3).flatMap((q: Record<string, unknown> | null) => {
    const texto = linha(q?.texto, 200)
    const opcoes = Array.isArray(q?.opcoes) ? [...new Set(q.opcoes.map((o) => linha(o, 60)).filter(Boolean))].slice(0, 4) : []
    return texto && opcoes.length > 1 ? [{ texto, opcoes }] : []
  })
}
/** O recado da pessoa: as respostas marcadas, cada uma com a pergunta dela, e o que ela escreveu. */
export function textoDoEnvio(perguntas: Pergunta[], respostas: string[], escrito: string): string {
  return [...perguntas.flatMap((q, i) => (respostas[i] ? [q.texto + ' ' + respostas[i]] : [])), escrito.trim()].filter(Boolean).join('\n').slice(0, MAX_MSG)
}
/** As perguntas da última resposta da IA, ainda sem resposta. */
export const perguntasAbertas = (msgs: Recado[]): Pergunta[] => {
  const m = msgs[msgs.length - 1]
  return m?.de === 'ia' ? (m.perguntas ?? []) : []
}

/** Manda um recado à IA. */
export async function mandar(texto: string, mais: Pick<Recado, 'pede' | 'marcas' | 'escolhas'> = {}) {
  const t = texto.trim()
  if (!(t || mais.pede) || CO().pensando || EU().rodando || !useEditor.getState().fontes.length) return
  recado({ de: 'pessoa', texto: t.slice(0, MAX_MSG), ...mais })
  useConversa.setState({ rascunho: '', respostas: [] })
  await perguntar()
}

/** O que a pessoa escreveu no primeiro passo, para ele voltar como estava. */
let escrito = ''
/** Letras que cabem ali: o resto do recado são as escolhas. */
export const MAX_CONTE = 1200
/** Sem nada escolhido nem escrito: o pedido ainda assim é claro. */
const PEDIDO_LIVRE = 'Faça o que ficar melhor para este vídeo: você escolhe o estilo.'
/** O recado do "Montar o plano": o modelo, as escolhas e o que a pessoa escreveu. */
function primeiro() {
  const { escolhas: e, segue, rascunho, msgs } = CO()
  const modelo = !!useVideoModelo.getState().arq
  // (o modelo veio com a conversa já andando: o tipo de vídeo e as mídias já foram no primeiro recado)
  const escolhas = decididas(msgs.length ? { ...e, ...SEM_MIDIAS, tipo: '' } : e)
  const pede = [modelo && pedidoDoModelo(segue, escolhas), pedidoDasEscolhas(escolhas)].filter(Boolean).join('\n')
  const texto = rascunho.trim() || (pede ? '' : PEDIDO_LIVRE)
  return { texto, pede, escolhas, marcas: [...(modelo ? [marcaDoModelo(segue, escolhas)] : []), ...marcasDe(escolhas)] }
}
/** Quanto custa montar o plano. `seguindo` = com base num vídeo modelo: enquanto ele não é escolhido, a conta já leva a imagem com os quadros dele. */
export const custoDoPlano = (seguindo = false) => {
  const { texto, pede } = primeiro()
  return custoDaResposta(pede + texto, undefined, seguindo && !useVideoModelo.getState().arq ? 1 : 0)
}
/** "Montar o plano": manda as escolhas e o que a pessoa escreveu. */
export async function montarPlano() {
  const { texto, pede, marcas, escolhas } = primeiro()
  if (!CO().msgs.length) escrito = CO().rascunho
  guardadas = null
  useConversa.setState({ noModelo: false, parte: '' })
  await mandar(texto, { escolhas, ...(pede ? { pede, marcas } : {}) })
}
/** O que ela escolheu nos cartões desde a última resposta da IA (null = só conversou). */
function escolhasSemResposta(): Escolhas | null {
  const { msgs } = CO()
  return msgs.slice(msgs.findLastIndex((m) => m.de === 'ia') + 1).findLast((m) => m.escolhas)?.escolhas ?? null
}
/** Pede a resposta (também para tentar de novo, depois de um erro). */
export async function perguntar() {
  if (CO().pensando) return
  const { token } = useEditor.getState()
  const meu = () => token === useEditor.getState().token
  const op = opcoesEdicao()
  const corpo = { ...dados(), catalogo: catalogo(), forma: formaDoPlano(op), atual: CO().plano && planoParaIA(CO().plano!), editado: !!EU().feito }
  const custo = custoDaResposta()
  useConversa.setState({ pensando: true, pct: 0.02, erro: '' })
  const parar = andamento(18, (pct) => meu() && useConversa.setState({ pct }))
  let novo: PlanoEdicao | null = null
  try {
    const j = await pagar(custo, async () => {
      const r: { fala?: unknown; perguntas?: unknown; plano?: unknown; custo?: number } = await (await chamarIA('editar-video', corpo)).json()
      somarCustoIA(r.custo)
      return r
    })
    if (!meu()) return
    const antes = CO().plano
    const lido = lerPlano(j.plano, op, antes ?? planoBase(op, contaDoVideo()))
    if (!lido) throw new Error('A Zivo IA não devolveu um plano. Tente de novo.')
    // (no recado das escolhas, elas valem mais do que a resposta; nos seguintes, a IA já recebe o plano com isso e muda o que a pessoa pedir)
    const dela = escolhasSemResposta()
    novo = dela ? comEscolhas(semOTemplateDele(lido, CO().segue), dela) : lido
    parar()
    useConversa.setState({ pct: 1 })
    await new Promise((ok) => setTimeout(ok, 300))
    recado({ de: 'ia', texto: String(j.fala ?? '').trim().slice(0, 1500) || novo.resumo, perguntas: lerPerguntas(j.perguntas) })
    useConversa.setState({ plano: novo, planoIA: lido, ultima: Date.now() })
  } catch (e) {
    if (meu()) useConversa.setState({ erro: (e as Error).message || String(e) })
  } finally {
    parar()
    if (meu()) useConversa.setState({ pensando: false, pct: 0 })
  }
  void recarregarCreditosIA()
  // já editado, e o que a pessoa pediu não custa nada: muda na hora
  const aj = novo ? ajustesDe(novo) : []
  if (meu() && aj.length && aj.every((a) => !a.custo.max)) await aplicar()
}
/** Sem a IA (ela não respondeu): o plano que costuma ficar bom neste formato de vídeo, para a pessoa ligar e desligar o que quiser. */
export function usarPlanoPadrao() {
  useConversa.setState({ plano: comEscolhas(planoBase(opcoesEdicao(), contaDoVideo()), decididas(CO().escolhas)), erro: '' })
  recado({ de: 'app', texto: 'Este é o plano padrão para o seu vídeo, montado sem a Zivo IA. Ligue e desligue o que quiser.' })
}

// ---------- a edição ----------

function concluir() {
  const { feito, passos } = EU()
  if (feito) useConversa.setState({ plano: feito })
  const { titulo, sub } = comoFoi()
  if (passos.length) recado({ de: 'app', titulo, texto: sub, passos, gasto: useCaixa.getState().gasto })
  void recarregarCreditosIA()
}
/** O valor autorizado passa a cobrir mais isto (a pessoa clicou no botão com o preço). */
const autorizar = (c: Custo) => useCaixa.setState((s) => ({ limite: Math.max(s.limite ?? 0, s.gasto + c.max) }))

/** Edita o vídeo com o plano, dentro do valor autorizado. */
export async function editar() {
  const { plano, pensando } = CO()
  if (!plano || pensando || EU().rodando || useCaixa.getState().limite == null) return
  useConversa.setState({ painel: true })
  await editarVideo(plano)
  concluir()
}
/** Refaz só o que mudou no plano desde a edição. */
export async function aplicar() {
  const { plano } = CO()
  if (!plano || EU().rodando) return
  autorizar(somaCustos(...ajustesDe(plano).map((a) => a.custo)))
  useConversa.setState({ painel: true })
  await ajustarVideo(plano)
  concluir()
}
/** Faz o que não saiu na última edição. */
export async function completarEdicao() {
  if (EU().rodando) return
  autorizar(oQueFaltou().custo)
  useConversa.setState({ painel: true })
  await completar()
  concluir()
}
