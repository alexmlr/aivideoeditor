// "Gerar com IA" (aba Minhas mídias): imagens e vídeos curtos criados pelo Higgsfield, com o motor escolhido.
//  - Manual: o usuário descreve a cena (ou puxa a fala onde está a agulha); a mídia entra em Minhas mídias, na pasta
//    "Geradas com IA", para arrastar.
//  - Automático: a IA (Claude) escolhe as falas sem mídia e escreve a cena de cada uma; cada mídia gerada entra em
//    Minhas mídias e já vai para a linha do tempo, no começo da fala.
// Só sobem textos (a cena, as falas); o vídeo do usuário nunca sai daqui.
import { create } from 'zustand'
import { insFaixas, textoMantido } from '../core/inserts'
import { src2ed } from '../core/trechos'
import type { Fala } from '../core/tipos'
import { trechosAgora } from './agora'
import { falasMantidas } from './cobertura'
import { cenasHF, duracaoDoMotor, gerarHF, motorHF } from './higgsfield'
import { soltarNoTempo } from './insercaoPool'
import { criarPasta, enviarParaPool, usePool } from './pool'
import { ehVertical, useEditor } from './store'

export const PASTA_IA = 'Geradas com IA'
/** Gerações ao mesmo tempo no modo automático. */
const JUNTAS = 3

export const useGeracaoIA = create<{
  ocupado: boolean
  barra: { txt: string; pct: number } | null
  msg: string | null
  erro: string | null
}>(() => ({ ocupado: false, barra: null, msg: null, erro: null }))

export interface OpcoesGeracao {
  tipo: 'imagem' | 'video'
  motor: string
  estilo: string
  duracao: number
}

/** O formato das mídias: o do vídeo. */
export const formatoDoVideo = (): '16:9' | '9:16' => (ehVertical(useEditor.getState().fontes) ? '9:16' : '16:9')

/** A pasta "Geradas com IA" (cria na raiz se ainda não existe). */
async function pastaIA(): Promise<string | null> {
  const p = usePool.getState().pastas.find((x) => !x.pai && x.nome === PASTA_IA)
  if (p) return p.id
  return (await criarPasta(PASTA_IA, null))?.id ?? null
}

let num = 0
const nomeArquivo = (cena: string, blob: Blob, video: boolean) => {
  const slug = cena
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 36)
  const ext = video ? '.mp4' : blob.type.includes('jpeg') ? '.jpg' : blob.type.includes('webp') ? '.webp' : '.png'
  return 'ia-' + (slug || 'midia') + '-' + Date.now().toString(36) + ++num + ext
}

async function guardarNoPool(blob: Blob, cena: string, video: boolean): Promise<string | null> {
  const tipo = video ? 'video/mp4' : blob.type || 'image/png'
  const f = new File([blob], nomeArquivo(cena, blob, video), { type: tipo })
  const [m] = await enviarParaPool([f], await pastaIA())
  return m?.id ?? null
}

/** A fala onde está a agulha (T = tempo no vídeo original; o texto que ficou), para começar a descrição. */
export function falaNaAgulha(T: number): string {
  const { items, fontes, fps } = trechosAgora()
  const falas = falasMantidas(items, fontes, fps)
  const f = falas.find((x) => T >= x.a - 0.05 && T <= x.b + 0.05) ?? falas.find((x) => x.a >= T)
  return f ? textoMantido(items[f.i] as Fala).trim() : ''
}

/** As falas que não têm mídia na Camada 1 (o começo de cada uma no vídeo editado). */
export function falasSemMidia(): { uid: number; texto: string; ini: number }[] {
  const { items, fontes, fps, ranges, edDur } = trechosAgora()
  const ocupado = insFaixas(items, fontes, ranges, edDur, fps, 0)
  const out: { uid: number; texto: string; ini: number }[] = []
  for (const f of falasMantidas(items, fontes, fps)) {
    const a = src2ed(ranges, edDur, f.a)
    const b = src2ed(ranges, edDur, f.b)
    if (b - a < 1) continue
    // metade da fala (ou mais) já coberta: tem mídia
    const coberto = ocupado.reduce((s, o) => s + Math.max(0, Math.min(b, o.b) - Math.max(a, o.a)), 0)
    if (coberto > (b - a) * 0.5) continue
    const texto = textoMantido(items[f.i] as Fala).trim()
    if (texto.length >= 12) out.push({ uid: f.uid, texto, ini: a })
  }
  return out
}

const comeca = (txt: string) => useGeracaoIA.setState({ ocupado: true, erro: null, msg: null, barra: { txt, pct: 0.04 } })
const nomeTipo = (o: OpcoesGeracao, n = 1) => (o.tipo === 'video' ? (n === 1 ? 'vídeo' : 'vídeos') : n === 1 ? 'imagem' : 'imagens')

/** Uma mídia a partir da cena escrita pelo usuário. */
export async function gerarUma(o: OpcoesGeracao & { cena: string }) {
  if (useGeracaoIA.getState().ocupado) return
  const m = motorHF(o.motor)
  comeca('Gerando ' + (o.tipo === 'video' ? 'o vídeo' : 'a imagem') + ' com o ' + (m?.nome ?? 'Higgsfield') + '…')
  try {
    const blob = await gerarHF({ tarefa: o.tipo, motor: o.motor, cena: o.cena, estilo: o.estilo, formato: formatoDoVideo(), duracao: o.duracao }, (s) =>
      useGeracaoIA.setState({ barra: { txt: (s === 'fila' ? 'Na fila do ' : 'Gerando com o ') + (m?.nome ?? 'Higgsfield') + '…', pct: s === 'fila' ? 0.15 : 0.55 } }),
    )
    useGeracaoIA.setState({ barra: { txt: 'Guardando em Minhas mídias…', pct: 0.95 } })
    await guardarNoPool(blob, o.cena, o.tipo === 'video')
    useGeracaoIA.setState({ msg: (o.tipo === 'video' ? 'Vídeo gerado' : 'Imagem gerada') + ': está em Minhas mídias › ' + PASTA_IA + '.' })
  } catch (e) {
    useGeracaoIA.setState({ erro: (e as Error).message })
  } finally {
    useGeracaoIA.setState({ ocupado: false, barra: null })
  }
}

/** Modo automático: n mídias nas falas sem mídia, já na linha do tempo. */
export async function preencherComIA(o: OpcoesGeracao & { n: number }) {
  if (useGeracaoIA.getState().ocupado) return
  const livres = falasSemMidia()
  if (!livres.length) {
    useGeracaoIA.setState({ erro: 'Todas as falas já têm mídia.', msg: null })
    return
  }
  comeca('A IA está escolhendo os trechos e escrevendo as cenas…')
  try {
    const cenas = await cenasHF({
      falas: livres.map((f) => ({ uid: f.uid, texto: f.texto })),
      n: o.n,
      tipo: o.tipo,
      estilo: o.estilo,
      video: useEditor.getState().fontes[0]?.name ?? '',
    })
    const iniDe = new Map(livres.map((f) => [f.uid, f.ini]))
    const total = cenas.length
    let prontas = 0
    let falhas = 0
    let ultimoErro = ''
    const atualiza = () =>
      useGeracaoIA.setState({
        barra: { txt: 'Gerando ' + nomeTipo(o, total) + ' com a IA: ' + prontas + ' de ' + total + ' prontas…', pct: 0.1 + (0.88 * (prontas + falhas)) / total },
      })
    atualiza()
    // até JUNTAS ao mesmo tempo; cada uma entra na linha do tempo assim que fica pronta
    const fila = [...cenas]
    const trabalhar = async () => {
      for (let c = fila.shift(); c; c = fila.shift()) {
        try {
          const blob = await gerarHF({ tarefa: o.tipo, motor: o.motor, cena: c.cena, estilo: o.estilo, formato: formatoDoVideo(), duracao: o.duracao })
          const id = await guardarNoPool(blob, c.cena_pt || c.cena, o.tipo === 'video')
          const ini = iniDe.get(c.uid)
          if (id && ini != null) await soltarNoTempo(ini, id, 0)
          prontas++
        } catch (e) {
          falhas++
          ultimoErro = (e as Error).message
        }
        atualiza()
      }
    }
    await Promise.all(Array.from({ length: Math.min(JUNTAS, total) }, trabalhar))
    useGeracaoIA.setState({
      msg: prontas
        ? prontas + ' ' + nomeTipo(o, prontas) + ' ' + (o.tipo === 'video' ? (prontas === 1 ? 'gerado e inserido' : 'gerados e inseridos') : prontas === 1 ? 'gerada e inserida' : 'geradas e inseridas') + ' pela IA · Ctrl+Z desfaz'
        : null,
      erro: falhas ? falhas + ' não ' + (falhas === 1 ? 'saiu' : 'saíram') + ': ' + ultimoErro : null,
    })
  } catch (e) {
    useGeracaoIA.setState({ erro: (e as Error).message })
  } finally {
    useGeracaoIA.setState({ ocupado: false, barra: null })
  }
}

/** A duração que vai ser usada (a do motor mais perto da escolhida). */
export const duracaoEfetiva = (o: Pick<OpcoesGeracao, 'motor' | 'duracao'>) => {
  const m = motorHF(o.motor)
  return m ? duracaoDoMotor(m, o.duracao) : o.duracao
}
