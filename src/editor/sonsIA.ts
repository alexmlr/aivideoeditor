// A aba Trilha e Efeitos Sonoros: a ElevenLabs cria a música de fundo e os efeitos a partir de um texto (Edge Function "gerar-som"). Do
// vídeo não sobe nada. O som criado entra no vídeo (sonsVideo.ts) e já toca; mudar o volume, o lugar ou repetir um som já criado não
// custa. A trilha e os efeitos também podem ser arquivos do computador do usuário.
import { create } from 'zustand'
import { ondeEntra, prender, prepararSom, VOL_SOM, type SomExtra, type SomPronto } from '../core/audio/sons'
import { ed2src, src2ed } from '../core/trechos'
import { trechosAgora } from './agora'
import { somarCustoIA } from './consumo'
import { andamento, chamarIA } from './funcaoIA'
import { marcarPrevia, tocandoAgora, tocarPassagem } from './passagem'
import { previaAtual } from './previa'
import { criado, misturaAgora, SR_SONS, useCriados, type Criado } from './sonsVideo'
import { useEditor } from './store'

/** Os climas da trilha: o nome e, em poucas palavras, como ela soa. */
export const CLIMAS = {
  animada: { n: 'Animada', d: 'Guitarra, palmas e baixo dançante' },
  inspiradora: { n: 'Inspiradora', d: 'Piano e cordas que crescem' },
  emocionante: { n: 'Emocionante', d: 'Piano íntimo e cordas lentas' },
  corporativa: { n: 'Corporativa', d: 'Batida leve e confiante' },
  calma: { n: 'Calma', d: 'Piano suave, bem devagar' },
  tecnologia: { n: 'Tecnologia', d: 'Sintetizadores e batida sutil' },
  epica: { n: 'Épica', d: 'Tambores e metais de cinema' },
  urbana: { n: 'Urbana', d: 'Trap com grave forte' },
  lofi: { n: 'Lo-fi', d: 'Batida relaxada, com chiado de vinil' },
  elegante: { n: 'Elegante', d: 'House macio e sofisticado' },
  divertida: { n: 'Divertida', d: 'Ukulele e cordas saltitantes' },
  suspense: { n: 'Suspense', d: 'Tensão que pulsa baixinho' },
}
export type Clima = keyof typeof CLIMAS
/** A função "gerar-som" conhece os seis primeiros pelo nome. A descrição dos outros (o modelo entende melhor em inglês) vai no pedido. */
const PEDE_CLIMA: Partial<Record<Clima, string>> = {
  epica: 'epic cinematic mood, big taiko drums, low brass, driving strings, medium tempo',
  urbana: 'urban trap mood, deep 808 bass, crisp hi-hats, dark minimal synth, medium tempo',
  lofi: 'lo-fi hip hop mood, mellow electric piano chords, soft vinyl crackle, laid-back drums, slow tempo',
  elegante: 'elegant deep house mood, warm electric piano, smooth bass, soft strings, medium tempo',
  divertida: 'playful and funny mood, pizzicato strings, ukulele, glockenspiel, light bouncy percussion',
  suspense: 'tense and mysterious mood, low pulsing synth, sparse piano notes, ticking percussion, slow tempo',
}
/** Efeitos prontos para pedir: o nome, o pedido (o modelo entende melhor em inglês) e a duração (s). */
export const EFEITOS = {
  passagem: { n: 'Passagem', pede: 'Quick soft whoosh transition, airy swish passing by', seg: 1 },
  pop: { n: 'Pop', pede: 'Cartoon bubble pop, a single pop', seg: 0.5 },
  impacto: { n: 'Impacto', pede: 'Deep cinematic impact hit, low boom with a short tail', seg: 2 },
  suspense: { n: 'Suspense', pede: 'Cinematic tension riser that builds up and stops at the peak', seg: 3 },
  aviso: { n: 'Aviso', pede: 'Bright and clean notification chime, two short notes', seg: 1 },
  teclado: { n: 'Teclado', pede: 'Fast typing on a laptop keyboard, close and natural', seg: 3 },
  foto: { n: 'Foto', pede: 'Single camera shutter click, close and crisp', seg: 0.5 },
  aplausos: { n: 'Aplausos', pede: 'Audience applause in a small theater, dozens of people clapping', seg: 4 },
}
export type Efeito = keyof typeof EFEITOS
export const MAX_TEXTO = 300
/** O texto do pedido: o que a pessoa quer e a descrição do clima, se ele precisa dela (sempre inteira). */
export function textoDaTrilha(clima: Clima, quer: string): string {
  const desc = PEDE_CLIMA[clima]
  return desc ? [quer.trim().slice(0, MAX_TEXTO - desc.length - 2), desc].filter(Boolean).join('. ') : quer.trim().slice(0, MAX_TEXTO)
}

interface Estado {
  /** A parte aberta do cartão. */
  aba: SomExtra['tipo']
  /** Voltou para criar mais um, mesmo já havendo o que mostrar. */
  outro: boolean
  clima: Clima
  /** O que o usuário escreveu: para a trilha (se quiser) e, sem um efeito pronto escolhido, para o efeito. */
  quer: string
  descreve: string
  efeito: Efeito | ''
  /** Duração do efeito descrito (s). */
  seg: number
  /** O que a IA está criando e o andamento estimado (0 a 1). */
  criando: SomExtra['tipo'] | ''
  pct: number
  erro: string
  /** Lendo o arquivo que o usuário escolheu no computador. */
  lendo: SomExtra['tipo'] | ''
  /** O som escolhido na linha do tempo e o que está tocando numa passagem (ids em `sons`). */
  sel: string
  ouvindo: string
}
const vazio: Estado = { aba: 'trilha', outro: false, clima: 'calma', quer: '', descreve: '', efeito: 'passagem', seg: 3, criando: '', pct: 0, erro: '', lendo: '', sel: '', ouvindo: '' }
export const useSonsIA = create<Estado>(() => vazio)
/** O que a pessoa ajustou na trilha: vale para a que tomar o lugar dela e para quando ela volta depois do "Sem trilha". */
type Jeito = Pick<SomExtra, 'som' | 'vol' | 'sobe' | 'ini' | 'fim' | 'pula' | 'entra' | 'sai'>
const PADRAO: Jeito = { som: '', vol: VOL_SOM.trilha.padrao }
let jeito = PADRAO
const semEd = useEditor.subscribe((s, a) => {
  if (s.token === a.token) return
  useSonsIA.setState(vazio)
  jeito = PADRAO
})
import.meta.hot?.dispose(semEd)

const novoId = () => crypto.randomUUID().slice(0, 8)
/** Quanto de música pedir (s): o vídeo inteiro, até um minuto. Num vídeo mais longo, ela repete sem emenda. */
export const segundosDaTrilha = (edDur: number) => Math.max(10, Math.min(60, Math.ceil(edDur + 1.5)))

/** O desenho do som: a força de cada pedaço dele. */
function desenhar({ l, r }: SomPronto, n = 22): number[] {
  const hs = Array.from({ length: n }, (_, k) => {
    const a = Math.floor((k * l.length) / n)
    const b = Math.max(a + 1, Math.floor(((k + 1) * l.length) / n))
    let m = 0
    for (let i = a; i < b; i++) m += l[i] * l[i] + r[i] * r[i]
    return Math.sqrt(m / (b - a))
  })
  const max = Math.max(...hs)
  return hs.map((h) => h / max)
}

/** Pede o som à IA e guarda (null = não deu: o motivo fica em `erro`). quer = o que a pessoa pediu, se o texto levar mais do que isso. */
async function criar(tipo: SomExtra['tipo'], nome: string, pedido: { clima?: Clima; texto: string; segundos: number }, quer = pedido.texto): Promise<Criado | null> {
  const { token } = useEditor.getState()
  useSonsIA.setState({ criando: tipo, pct: 0.03, erro: '' })
  const parar = andamento(tipo === 'trilha' ? 8 + pedido.segundos * 0.25 : 5, (pct) => useSonsIA.setState({ pct }))
  try {
    const r = await chamarIA('gerar-som', { tipo, ...pedido })
    somarCustoIA(Number(r.headers.get('x-custo')))
    const b = await new OfflineAudioContext(2, 1, SR_SONS).decodeAudioData(await r.arrayBuffer())
    const som = prepararSom(b.getChannelData(0), b.getChannelData(b.numberOfChannels > 1 ? 1 : 0), SR_SONS, tipo)
    parar()
    useSonsIA.setState({ pct: 1 })
    await new Promise((ok) => setTimeout(ok, 350))
    if (token !== useEditor.getState().token) return null
    const c: Criado = { id: novoId(), tipo, nome, pedido: quer, som, barras: desenhar(som) }
    useCriados.setState((s) => ({ lista: [...s.lista, c] }))
    useSonsIA.setState({ outro: false })
    return c
  } catch (e) {
    if (token === useEditor.getState().token) useSonsIA.setState({ erro: (e as Error).message || String(e) })
    return null
  } finally {
    parar()
    useSonsIA.setState({ criando: '', pct: 0 })
  }
}

/** Cria a música no clima escolhido e já a põe no vídeo (falso = não deu: o motivo fica em `erro`). `toca`: em seguida, um pedaço dela. */
export async function criarTrilha(toca = true): Promise<boolean> {
  const { clima, quer, criando } = useSonsIA.getState()
  if (criando) return false
  const { n } = CLIMAS[clima]
  const iguais = useCriados.getState().lista.filter((c) => c.tipo === 'trilha' && c.nome.startsWith(n)).length
  const naTela = marcarPrevia()
  const c = await criar('trilha', n + (iguais ? ' ' + (iguais + 1) : ''), { clima, texto: textoDaTrilha(clima, quer), segundos: segundosDaTrilha(trechosAgora().edDur) }, quer.trim())
  if (c) usarTrilha(c.id, toca && naTela())
  return !!c
}
/** Quanto de uma música do usuário fica na memória (s), no mínimo: com o vídeo mais longo, ele inteiro e uma folga. */
const MUSICA_MIN = 90
const MUSICA_FOLGA = 60
/** O maior efeito do usuário (s); o que passar disso fica de fora. */
const EFEITO_MAX = 60
const ARQUIVO_MB = 200
/** Os arquivos de som que o navegador lê. */
export const TIPOS_MUSICA = 'audio/*,.mp3,.wav,.m4a,.aac,.ogg,.opus,.flac'
export const ehMusica = (a: File) => a.type.startsWith('audio/') || /\.(mp3|wav|m4a|aac|ogg|opus|flac)$/i.test(a.name)
/** Lê um som do computador do usuário aqui mesmo: nada sobe e não custa (null = não deu: o motivo fica em `erro`). */
async function lerArquivo(arq: File, tipo: SomExtra['tipo']): Promise<Criado | null> {
  const { token } = useEditor.getState()
  const pedido = arq.name + '|' + arq.size
  const ja = useCriados.getState().lista.find((c) => c.meu && c.tipo === tipo && c.pedido === pedido)
  if (ja) return ja
  useSonsIA.setState({ lendo: tipo, erro: '' })
  try {
    if (!ehMusica(arq)) throw new Error('Escolha um arquivo de som: MP3, WAV, M4A, OGG ou FLAC.')
    if (arq.size > ARQUIVO_MB * 1024 * 1024) throw new Error('O arquivo passa de ' + ARQUIVO_MB + ' MB. Escolha um menor.')
    const dados = await arq.arrayBuffer()
    const b = await new OfflineAudioContext(2, 1, SR_SONS).decodeAudioData(dados).catch(() => {
      throw new Error('O navegador não conseguiu ler este som. Tente em MP3 ou WAV.')
    })
    const cabe = tipo === 'trilha' ? Math.max(MUSICA_MIN, trechosAgora().edDur + MUSICA_FOLGA) : EFEITO_MAX
    const n = Math.min(b.length, Math.round(cabe * SR_SONS))
    const canal = (k: number) => b.getChannelData(Math.min(k, b.numberOfChannels - 1)).subarray(0, n)
    const som = prepararSom(canal(0), canal(1), SR_SONS, tipo)
    if (token !== useEditor.getState().token) return null
    const nome = arq.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 60) || (tipo === 'trilha' ? 'Minha música' : 'Meu som')
    const c: Criado = { id: novoId(), tipo, nome, pedido, meu: true, som, barras: desenhar(som) }
    useCriados.setState((s) => ({ lista: [...s.lista, c] }))
    useSonsIA.setState({ outro: false })
    return c
  } catch (e) {
    if (token === useEditor.getState().token) useSonsIA.setState({ erro: (e as Error).message || String(e) })
    return null
  } finally {
    useSonsIA.setState({ lendo: '' })
  }
}
/** Põe no vídeo uma música do computador do usuário. */
export async function usarMinhaMusica(arq: File) {
  if (useSonsIA.getState().lendo) return
  const naTela = marcarPrevia()
  const c = await lerArquivo(arq, 'trilha')
  if (c) usarTrilha(c.id, naTela())
}
/** Põe um som do computador do usuário onde a agulha estava quando ele o escolheu (ou em `onde`). */
export async function usarMeuEfeito(arq: File, onde = naAgulha()) {
  if (useSonsIA.getState().lendo) return
  const naTela = marcarPrevia()
  const c = await lerArquivo(arq, 'efeito')
  if (c) porEfeito(c.id, onde, naTela() && !tocandoAgora())
}
/** O efeito que o botão vai pedir (null = nada escolhido nem descrito) e, se ele já foi criado neste vídeo, o som dele. */
export function pedidoDeEfeito({ efeito, descreve, seg }: Pick<Estado, 'efeito' | 'descreve' | 'seg'>, criados: Criado[]) {
  const texto = descreve.trim()
  if (!efeito && !texto) return null
  const p = efeito ? { nome: EFEITOS[efeito].n, texto: EFEITOS[efeito].pede, segundos: EFEITOS[efeito].seg } : { nome: texto[0].toUpperCase() + texto.slice(1, 40), texto, segundos: seg }
  return { ...p, ja: criados.findLast((c) => c.tipo === 'efeito' && c.pedido === p.texto) }
}
/** Cria o efeito escolhido (ou o descrito) e o põe onde a agulha estava no clique. */
export async function criarEfeito() {
  const s = useSonsIA.getState()
  const p = pedidoDeEfeito(s, [])
  if (s.criando || !p) return
  const onde = naAgulha()
  const naTela = marcarPrevia()
  const c = await criar('efeito', p.nome, { texto: p.texto, segundos: p.segundos })
  if (c) porEfeito(c.id, onde, naTela() && !tocandoAgora())
}

export const trilhaDe = (sons: SomExtra[]) => sons.find((s) => s.tipo === 'trilha')
/** Troca a trilha do vídeo (null = sem trilha) e, com ele parado, toca um pedaço. */
export function usarTrilha(som: string | null, toca = true) {
  const c = som && criado(som)
  if (c && trilhaDe(useEditor.getState().sons)?.som === som) return ouvirSom('trilha')
  useEditor.setState((s) => {
    const { som: era, vol, sobe, ini, fim, pula, entra, sai } = trilhaDe(s.sons) ?? jeito
    jeito = { som: era, vol, sobe, ini, fim, pula, entra, sai }
    const resto = s.sons.filter((x) => x.tipo !== 'trilha')
    // (o começo que ficou de fora é daquela música: outra toca desde a primeira nota)
    return { sons: c ? [{ id: 'trilha', tipo: 'trilha', nome: c.nome, ...jeito, som: c.id, pula: c.id === era ? pula : undefined }, ...resto] : resto }
  })
  if (c && toca && !tocandoAgora()) ouvirSom('trilha')
}

/** Onde a agulha está no vídeo editado (s). */
export function agulhaNoVideo(): number {
  const { ranges, edDur } = trechosAgora()
  return src2ed(ranges, edDur, previaAtual.p?.currentTime ?? 0)
}
/** O ponto do vídeo em que a agulha está (um pouco antes do fim, para o efeito ainda tocar). */
function naAgulha() {
  const { fontes, ranges, edDur } = trechosAgora()
  return prender(Math.max(0, Math.min(agulhaNoVideo(), edDur - 0.3)), fontes, ranges)
}
/** Põe um efeito já criado no vídeo (sem lugar: onde a agulha está). Não custa. */
export function porEfeito(som: string, onde = naAgulha(), toca = true) {
  const c = criado(som)
  if (!c) return
  const id = novoId()
  // (entra com o volume do último lugar em que ele foi posto)
  const vol = useEditor.getState().sons.findLast((s) => s.som === som)?.vol ?? VOL_SOM.efeito.padrao
  useEditor.setState((s) => ({ sons: [...s.sons, { id, tipo: 'efeito', som, nome: c.nome, vol, ...onde }] }))
  useSonsIA.setState({ sel: id, outro: false })
  if (toca) ouvirSom(id)
}
/** Muda um som do vídeo: o volume, o lugar e, na trilha, a entrada, a saída e a subida nas pausas. */
export const mudarSom = (id: string, p: Partial<Omit<SomExtra, 'id' | 'tipo' | 'som' | 'nome'>>) => useEditor.setState((s) => ({ sons: s.sons.map((x) => (x.id === id ? { ...x, ...p } : x)) }))
/** Leva o efeito para outro ponto do vídeo editado (s). */
export function moverEfeito(id: string, x: number) {
  const { fontes, ranges, edDur } = trechosAgora()
  mudarSom(id, prender(Math.max(0, Math.min(x, edDur - 0.05)), fontes, ranges))
}
export function tirarSom(id: string) {
  if (id === 'trilha') usarTrilha(null)
  else useEditor.setState((s) => ({ sons: s.sons.filter((x) => x.id !== id) }))
  if (useSonsIA.getState().sel === id) useSonsIA.setState({ sel: '' })
}

/** Toca um pedaço do vídeo com este som: a trilha, a partir da agulha (ou de `de`, em s do vídeo editado); o efeito, no lugar dele. Tocando, para. */
export function ouvirSom(id: string, de?: number) {
  const s = useEditor.getState().sons.find((x) => x.id === id)
  const c = s && criado(s.som)
  const { fontes, ranges, edDur } = trechosAgora()
  const x = !s ? null : s.tipo === 'efeito' ? ondeEntra(s, fontes, ranges, edDur) : (de ?? agulhaNoVideo())
  if (!c || x == null) return
  if (de == null && useSonsIA.getState().ouvindo === id) return previaAtual.p?.pause()
  const T = (y: number) => ed2src(ranges, Math.max(0, Math.min(edDur - 0.02, y)))
  // (onde ela não toca, ou já acabando: do começo dela)
  const { desde, ate } = misturaAgora()?.trilha ?? { desde: 0, ate: edDur }
  const volta = s.tipo === 'trilha' && (x < desde || x > ate - Math.min(4, (ate - desde) / 2)) ? desde : x
  const [a, b] = s.tipo === 'trilha' ? [volta, Math.min(volta + 9, ate)] : [x - 0.9, x + c.som.l.length / SR_SONS + 0.5]
  if (tocarPassagem(T(a), T(b), T(volta), () => useSonsIA.setState({ ouvindo: '' }))) useSonsIA.setState({ ouvindo: id })
}
