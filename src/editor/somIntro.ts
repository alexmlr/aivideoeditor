// De onde vem um som novo para a abertura (ou o encerramento): um arquivo da pessoa, lido aqui mesmo, ou a ElevenLabs, que cria um a
// partir de um clima e de um texto (Edge Function "gerar-som", a mesma dos efeitos sonoros). Os dois ficam guardados em Meus sons.
import { create } from 'zustand'
import { prepararSom } from '../core/audio/sons'
import type { LadoVinheta } from '../core/vinheta'
import { somarCustoIA } from './consumo'
import { andamento, chamarIA } from './funcaoIA'
import { wavEstereo } from '../core/audio/wav'
import { apagarSom, renomearSom, useMeusSons } from './meusSons'
import { ehMusica } from './sonsIA'
import { guardarMeuSom } from './vinhetaSom'
import { escolherSom, mudarVinheta, noVideo, somDeFabrica, verVinheta, vinhetaAtual } from './vinhetas'

const SR = 48000

/** Os climas do som criado com IA: o nome e o pedido (o modelo entende melhor em inglês). */
export const CLIMAS_INTRO = {
  epica: { n: 'Épica', pede: 'epic cinematic orchestra with brass and pounding drums, 100 BPM' },
  tecnologia: { n: 'Tecnologia', pede: 'sleek futuristic pulsing synth with sub bass, 120 BPM' },
  alegre: { n: 'Alegre', pede: 'happy upbeat ukulele with claps, 120 BPM' },
  elegante: { n: 'Elegante', pede: 'elegant flowing piano arpeggios with airy strings, 90 BPM' },
  urbana: { n: 'Urbana', pede: 'modern hip hop beat with punchy 808 bass, 90 BPM' },
  suspense: { n: 'Suspense', pede: 'dark cinematic suspense pulse with rising strings, 100 BPM' },
  retro: { n: 'Retrô', pede: 'retro synthwave arpeggio with 80s drums, 110 BPM' },
  games: { n: 'Games', pede: 'cheerful 8-bit chiptune video game music, 140 BPM' },
}
export type ClimaIntro = keyof typeof CLIMAS_INTRO
/** (com o clima e o resto do pedido, ainda cabe no limite da função) */
export const MAX_QUER = 120

interface Estado {
  clima: ClimaIntro
  /** O que a pessoa escreveu (se quiser). */
  quer: string
  /** A IA está criando, e o andamento estimado (0 a 1). */
  criando: boolean
  pct: number
  erro: string
  /** Lendo o arquivo da pessoa, e o que deu errado com ele. */
  lendo: boolean
  erroArq: string
}
export const useSomIntro = create<Estado>(() => ({ clima: 'epica', quer: '', criando: false, pct: 0, erro: '', lendo: false, erroArq: '' }))

/** Escolhe o som e já o toca com a imagem (fora do vídeo, ele fica esperando). */
export function usarSom(lado: LadoVinheta, som: { id: string; nome: string } | null) {
  escolherSom(lado, som)
  if (noVideo(lado)) verVinheta(lado)
}

const LADOS: LadoVinheta[] = ['abre', 'fecha']
const usa = (id: string) => LADOS.filter((l) => vinhetaAtual(l).som?.id === id)
export function renomearMeuSom(id: string, nome: string) {
  const n = nome.replace(/\s+/g, ' ').trim().slice(0, 40)
  if (!n) return
  void renomearSom(id, n)
  for (const lado of usa(id)) mudarVinheta(lado, { som: { ...vinhetaAtual(lado).som!, nome: n } })
}
/** Apaga um som guardado; a vinheta que o usava volta para o som que vem com a imagem dela. */
export function apagarMeuSom(id: string) {
  for (const lado of usa(id)) escolherSom(lado, somDeFabrica(vinhetaAtual(lado)))
  void apagarSom(id)
}
/** Um nome que ainda não está na lista: Elegante, Elegante 2… */
function nomeLivre(n: string): string {
  const ja = useMeusSons.getState().lista.map((s) => s.nome)
  for (let k = 1; ; k++) {
    const x = k > 1 ? n + ' ' + k : n
    if (!ja.includes(x)) return x
  }
}

const MAX_S = 60
const MAX_MB = 100
/** Até este tamanho, o arquivo é guardado como veio (bytes). */
const GUARDA_COMO_VEIO = 12e6
/** Um som do computador da pessoa (nada sobe e não custa). */
export async function usarMeuSom(lado: LadoVinheta, arq: File) {
  if (useSomIntro.getState().lendo) return
  const origem = arq.name + '|' + arq.size
  const ja = useMeusSons.getState().lista.find((s) => s.origem === origem)
  if (ja) return usarSom(lado, ja)
  useSomIntro.setState({ lendo: true, erroArq: '' })
  try {
    if (!ehMusica(arq)) throw new Error('Escolha um arquivo de som: MP3, WAV, M4A, OGG ou FLAC.')
    if (arq.size > MAX_MB * 1024 * 1024) throw new Error('O som passa de ' + MAX_MB + ' MB. Escolha um arquivo menor.')
    const b = await new OfflineAudioContext(2, 1, SR).decodeAudioData(await arq.arrayBuffer()).catch(() => {
      throw new Error('O navegador não conseguiu ler este som. Tente em MP3 ou WAV.')
    })
    const canal = (k: number) => b.getChannelData(Math.min(k, b.numberOfChannels - 1)).subarray(0, MAX_S * SR)
    const som = prepararSom(canal(0), canal(1), SR, 'efeito')
    const nome = arq.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 40) || 'Meu som'
    // (de um arquivo comprido ou pesado, fica só o pedaço que se usa)
    const inteiro = b.duration <= MAX_S && arq.size <= GUARDA_COMO_VEIO
    usarSom(lado, guardarMeuSom({ nome, origem }, som, inteiro ? arq : wavEstereo(som.l, som.r, SR)))
  } catch (e) {
    useSomIntro.setState({ erroArq: (e as Error).message || String(e) })
  } finally {
    useSomIntro.setState({ lendo: false })
  }
}

/** Quanto de som pedir (s): o tamanho da vinheta, dentro do que a função aceita. */
export const segundosDoSom = (dur: number) => Math.max(1, Math.min(20, Math.round(dur * 10) / 10))
/** O pedido que vai para a IA: música que não para (o fim macio, no tamanho certo, é da mistura). Pedindo um final, ou falando em "logo"
 *  ou "theme", ela acaba na metade e o resto some. */
export function pedidoDoSom(lado: LadoVinheta, clima: ClimaIntro, quer: string): string {
  const mais = quer.replace(/\s+/g, ' ').trim().slice(0, MAX_QUER)
  return 'Seamless music loop for a video ' + (lado === 'abre' ? 'intro' : 'outro') + ': ' + CLIMAS_INTRO[clima].pede + '. ' + (mais ? mais + '. ' : '') + 'Starts immediately and plays nonstop at a steady volume. Instrumental.'
}
/** Cria um som com IA do tamanho da vinheta e já o usa nela (falso = não deu: o motivo fica em `erro`). */
export async function criarSomIntro(lado: LadoVinheta): Promise<boolean> {
  const { clima, quer, criando } = useSomIntro.getState()
  if (criando) return false
  const segundos = segundosDoSom(vinhetaAtual(lado).dur)
  useSomIntro.setState({ criando: true, pct: 0.03, erro: '' })
  const parar = andamento(6, (pct) => useSomIntro.setState({ pct }))
  try {
    const pedido = pedidoDoSom(lado, clima, quer)
    const r = await chamarIA('gerar-som', { tipo: 'efeito', texto: pedido, segundos })
    somarCustoIA(Number(r.headers.get('x-custo')))
    const bytes = await r.arrayBuffer()
    const dados = new Blob([bytes], { type: r.headers.get('content-type') || 'audio/mpeg' })
    const b = await new OfflineAudioContext(2, 1, SR).decodeAudioData(bytes)
    const som = prepararSom(b.getChannelData(0), b.getChannelData(b.numberOfChannels > 1 ? 1 : 0), SR, 'efeito')
    parar()
    useSomIntro.setState({ pct: 1 })
    await new Promise((ok) => setTimeout(ok, 350))
    usarSom(lado, guardarMeuSom({ nome: nomeLivre(CLIMAS_INTRO[clima].n), pedido }, som, dados))
    return true
  } catch (e) {
    useSomIntro.setState({ erro: (e as Error).message || String(e) })
    return false
  } finally {
    parar()
    useSomIntro.setState({ criando: false, pct: 0 })
  }
}
