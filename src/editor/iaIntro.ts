// A IA na abertura e no encerramento (aba Abertura › Com IA):
//  - Ideias: o Claude (Edge Function "ideias-abertura") lê a fala do vídeo editado e devolve três vinhetas prontas, montadas com os
//    nossos modelos: os textos, as cores, o clima do som e uma cena, para quem quiser criar a imagem dela também com IA.
//  - Vídeo e Imagem: o motor escolhido cria a cena. Ela vai para Minhas mídias › Geradas com IA e já entra na vinheta, com o título por
//    cima (ou, na janela do fundo, vai para trás do modelo).
// Só sobem textos; o vídeo da pessoa nunca sai daqui.
import { create } from 'zustand'
import type { LadoVinheta, ModeloVinheta, Vinheta } from '../core/vinheta'
import { CENAS_PRONTAS } from './cenasIntro'
import { somarCustoIA } from './consumo'
import { andamento, chamarIA } from './funcaoIA'
import { formatoDoVideo, gerarComNovaTentativa, guardarNoPool, roteiroMantido, useGerar } from './geracaoIA'
import { noPainel } from './gerarIA'
import { duracaoDoMotor, esperaDoMotor, motorIA, type MotorIA } from './motoresIA'
import { midiaPorId, usePool } from './pool'
import { previaAtual } from './previa'
import { CLIMAS_INTRO, useSomIntro, type ClimaIntro } from './somIntro'
import { useEditor } from './store'
import { MODELOS, modeloDe } from './vinhetaDesenho'
import { fundoDaIA, inserirVinheta, NOME_LADO, noVideo, useIntro, usarCriada, usarPronta, verVinheta } from './vinhetas'

export type ModoIA = 'ideias' | 'video' | 'imagem'
/** Uma vinheta que a IA montou para este vídeo. */
export interface Ideia {
  /** O jeito dela, numa ou duas palavras ("Direta", "Curiosidade"). */
  jeito: string
  porque: string
  modelo: Pick<ModeloVinheta, 'id' | 'titulo' | 'sub' | 'c1' | 'c2'>
  clima: ClimaIntro
  /** A cena para o motor de imagem ou de vídeo (em inglês) e a mesma em português, a que a pessoa vê. */
  cena: string
  cena_pt: string
}

interface Estado {
  modo: ModoIA
  /** O formulário de novo, com a vinheta já feita de uma cena da IA. */
  outra: boolean
  cena: string
  estilo: string
  dur: number
  /** A cena sendo criada: para a vinheta inteira ou só para o fundo do modelo. */
  indo: { lado: LadoVinheta; tipo: 'video' | 'imagem'; fundo: boolean; pct: number } | null
  erro: string
  /** Ficou pronta com a pessoa fazendo outra coisa: o que a etapa avisa. */
  aviso: string
  /** As últimas ideias de cada lado e de que vídeo elas são. */
  ideias: Record<LadoVinheta, { de: string; lista: Ideia[] }>
  /** A ideia que a pessoa escolheu em cada lado (os textos e as cores dela podem ter mudado). */
  escolhida: Record<LadoVinheta, Ideia | null>
  /** A IA está lendo o vídeo. */
  pensando: { lado: LadoVinheta; pct: number } | null
  erroIdeias: string
  /** O lado que a pessoa está vendo em "Com IA" (ou na janela do fundo): esperando ali, a cena pronta já toca, e o erro aparece ali. */
  vendo: LadoVinheta | null
}
const NENHUMA = { de: '', lista: [] as Ideia[] }
export const useIntroIA = create<Estado>(() => ({
  modo: 'ideias',
  outra: false,
  cena: '',
  estilo: 'cinematografico',
  dur: 5,
  indo: null,
  erro: '',
  aviso: '',
  ideias: { abre: NENHUMA, fecha: NENHUMA },
  escolhida: { abre: null, fecha: null },
  pensando: null,
  erroIdeias: '',
  vendo: null,
}))

/** Que vídeo está aberto (outro vídeo: as ideias não valem, e a cena que ficar pronta não entra nele). */
const oVideo = () => useEditor.getState().fontes.map((f) => f.name + ':' + f.size).join('|')
export const useIdeias = (lado: LadoVinheta): Ideia[] => {
  const x = useIntroIA((s) => s.ideias[lado])
  const de = useEditor((s) => s.fontes.map((f) => f.name + ':' + f.size).join('|'))
  return x.de === de ? x.lista : NENHUMA.lista
}
/** Esta vinheta é uma cena criada com IA. */
export const ehDaIA = (v: Pick<Vinheta, 'midia'>) => !!(v.midia?.pool && midiaPorId(v.midia.pool)?.ia)
/** A pessoa chegou ao painel (ou à janela do fundo), ou saiu (null): o erro que ela já leu ali não a segue como aviso. */
export const olhar = (vendo: LadoVinheta | null) => useIntroIA.setState((s) => (vendo ? { vendo } : { vendo, erro: '', erroIdeias: '', outra: !!s.indo && s.outra }))

const QUAL: Record<LadoVinheta, string> = { abre: 'a abertura', fecha: 'o encerramento' }
/** O que a barra do topo diz enquanto a IA trabalha aqui (null = parada). */
export function useBarraIntro(): { txt: string; pct: number } | null {
  const indo = useIntroIA((s) => s.indo)
  const pensando = useIntroIA((s) => s.pensando)
  if (indo) return { txt: 'A IA está criando ' + (indo.fundo ? 'o fundo d' : '') + QUAL[indo.lado] + '…', pct: indo.pct }
  return pensando && { txt: 'A IA está lendo o vídeo e escrevendo três ideias…', pct: pensando.pct }
}

// ---------- a cena: vídeo ou imagem ----------
/** Os segundos que o motor faz e que servem para uma vinheta. */
export const temposDoMotor = (m: MotorIA): number[] =>
  m.durs ?? Array.from({ length: Math.min(12, m.durMax ?? 12) - Math.max(2, m.durMin ?? 2) + 1 }, (_, i) => Math.max(2, m.durMin ?? 2) + i)

/** O que toda cena leva no fim: o lugar do título (os nossos textos entram por cima dela). */
const LUGAR = {
  abre: 'It is the opening shot of a video, shown behind its title: one clear idea, calm composition, and a darker, uncluttered lower third where the text goes.',
  fecha: 'It is the closing shot of a video, shown behind the final message: one clear idea, calm composition, and a darker, uncluttered lower third where the text goes.',
  fundo: 'It is the background of an animated title: calm composition, nothing important in the center, fairly dark and low contrast, so that white text over it is easy to read.',
}
/** O pedido para o motor: a cena em inglês, se for uma pronta ou a de uma ideia; senão, o que a pessoa escreveu. */
export function pedidoDaCena(texto: string, onde: keyof typeof LUGAR, ideias: Ideia[] = []): string {
  const t = texto.trim()
  const en = CENAS_PRONTAS.find((c) => c.pt === t)?.en ?? ideias.find((i) => i.cena_pt === t)?.cena ?? t
  return en.slice(0, 1100).replace(/[\s.]*$/, '.') + ' ' + LUGAR[onde]
}

/** Cria a cena (gasta crédito) e a põe na vinheta. Falso = não deu: o motivo fica em `erro`. */
export async function criarCena(lado: LadoVinheta, tipo: 'video' | 'imagem', fundo = false): Promise<boolean> {
  const { cena, estilo, dur, indo, ideias } = useIntroIA.getState()
  const texto = cena.trim()
  if (indo || !texto) return false
  let motor = useGerar.getState().motores[tipo]
  const m = motorIA(motor)
  const duracao = m && tipo === 'video' ? duracaoDoMotor(m, dur) : dur
  const video = oVideo()
  const anda = (pct: number) => useIntroIA.setState((s) => ({ indo: s.indo && { ...s.indo, pct } }))
  useIntroIA.setState({ indo: { lado, tipo, fundo, pct: 0.02 }, erro: '', aviso: '' })
  const parar = andamento(esperaDoMotor(motor, duracao), anda)
  try {
    const fim = LUGAR[fundo ? 'fundo' : lado]
    const pedido = pedidoDaCena(texto, fundo ? 'fundo' : lado, [...ideias.abre.lista, ...ideias.fecha.lista])
    const criar = (com: string) => gerarComNovaTentativa({ tarefa: tipo, motor: com, cena: pedido, estilo, formato: formatoDoVideo(), duracao })
    const blob = await noPainel(motor, tipo, criar, (reserva) => (motor = reserva))
    const id = await guardarNoPool(blob, { cena: pedido, cena_pt: texto, tipo, motor, estilo, duracao, fim })
    if (!id) throw new Error(usePool.getState().erro || 'Não deu para guardar a mídia em Minhas mídias.')
    parar()
    anda(1)
    await new Promise((ok) => setTimeout(ok, 350))
    if (oVideo() !== video) {
      useIntroIA.setState({ aviso: 'A cena criada com IA está em Minhas mídias › Geradas com IA' })
      return true
    }
    // (tocando o vídeo ou em outro lugar, a pessoa segue no que está fazendo: a cena só entra, e a etapa avisa)
    const espera = useIntroIA.getState().vendo === lado && !previaAtual.p?.tocando
    if (fundo) fundoDaIA(lado, id, espera)
    else usarCriada(lado, id, espera)
    useIntroIA.setState({ outra: false, ...(!espera && { aviso: (fundo ? 'O fundo criado com IA já está no modelo' : NOME_LADO[lado] + (lado === 'abre' ? ' criada' : ' criado') + ' com IA já no vídeo') + ' · Ctrl+Z desfaz' }) })
    return true
  } catch (e) {
    useIntroIA.setState({ erro: (e as Error).message || String(e) })
    return false
  } finally {
    parar()
    useIntroIA.setState({ indo: null })
  }
}

// ---------- as ideias ----------
const HEX = /^#[0-9a-f]{6}$/i
const linha = (x: unknown, max: number) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, max) : '')
/** As ideias da resposta que dá para usar neste lado: com um modelo que existe e um título. */
export function lerIdeias(x: unknown, lado: LadoVinheta): Ideia[] {
  if (!Array.isArray(x)) return []
  return x.slice(0, 4).flatMap((i: Record<string, unknown> | null) => {
    const titulo = linha(i?.titulo, 90)
    if (!i || !titulo) return []
    const dele = MODELOS.filter((m) => m.lado === lado)
    const m = dele.find((y) => y.id === i.modelo) ?? dele[0]
    const [c1, c2] = [i.c1, i.c2].every((c) => HEX.test(String(c))) && i.c1 !== i.c2 ? [String(i.c1).toLowerCase(), String(i.c2).toLowerCase()] : modeloDe(m.id).cores
    const cena = linha(i.cena, 1100)
    return [
      {
        jeito: linha(i.jeito, 24) || m.n,
        porque: linha(i.porque, 220),
        modelo: { id: m.id, titulo, sub: linha(i.sub, 90), c1, c2 },
        clima: Object.hasOwn(CLIMAS_INTRO, String(i.clima)) ? (i.clima as ClimaIntro) : 'elegante',
        cena,
        cena_pt: linha(i.cena_pt, 400) || cena,
      },
    ]
  })
}
/** Pede três ideias ao Claude (gasta crédito). */
export async function pedirIdeias(lado: LadoVinheta) {
  if (useIntroIA.getState().pensando) return
  const video = oVideo()
  const anda = (pct: number) => useIntroIA.setState({ pensando: { lado, pct } })
  useIntroIA.setState({ pensando: { lado, pct: 0.02 }, erroIdeias: '' })
  const parar = andamento(15, anda)
  try {
    const r = await chamarIA('ideias-abertura', {
      lado,
      roteiro: roteiroMantido(),
      titulo: useEditor.getState().titulo.trim(),
      sobre: useGerar.getState().sobre.trim(),
    })
    const j: { ideias?: unknown; custo?: number } = await r.json()
    somarCustoIA(j.custo)
    const lista = lerIdeias(j.ideias, lado)
    if (!lista.length) throw new Error('A IA não devolveu nenhuma ideia. Tente de novo.')
    parar()
    anda(1)
    await new Promise((ok) => setTimeout(ok, 350))
    useIntroIA.setState((s) => ({ ideias: { ...s.ideias, [lado]: { de: video, lista } } }))
  } catch (e) {
    useIntroIA.setState({ erroIdeias: (e as Error).message || String(e) })
  } finally {
    parar()
    useIntroIA.setState({ pensando: null })
  }
}
/** Usa a ideia: ela entra no vídeo (ou troca a que está nele) e toca. O clima do som e a cena ficam prontos para as outras partes. */
export function usarIdeia(lado: LadoVinheta, i: Ideia) {
  usarPronta(lado, i.modelo)
  useSomIntro.setState({ clima: i.clima })
  useIntro.setState({ fonte: 'ia' })
  useIntroIA.setState((s) => ({ outra: false, escolhida: { ...s.escolhida, [lado]: i }, ...(i.cena_pt && { cena: i.cena_pt }) }))
  if (noVideo(lado)) verVinheta(lado)
  else inserirVinheta(lado)
}
