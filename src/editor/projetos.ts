// Projetos salvos: a edição é guardada sozinha neste navegador, enquanto a pessoa trabalha, e reabre do ponto em que ela parou. Nada vai
// para o servidor, e o vídeo gravado não é copiado: ele continua onde está no computador, e aqui fica só o acesso a ele. Nos navegadores
// que não deixam guardar esse acesso (ou se o arquivo mudou de lugar), reabrir pede para a pessoa mostrar onde ele está.
//   O que é guardado e em que forma: projetosDados.ts. O banco: projetosBanco.ts.
// Só entra projeto que já tem transcrição: antes disso não há o que perder. E não é um cache: enviar o mesmo vídeo de novo começa do zero.
import { create } from 'zustand'
import type { Ponto } from '../core/publicar'
import type { Trecho } from '../core/tipos'
import { assinaturaArquivo } from '../media/ler'
import { trechosDoVideo } from './agora'
import { novoBid } from './buscaInserts'
import { useClipes, type EstadoClipes } from './clipes'
import { useDublagens, type Dublagem } from './dubEstado'
import { caboDe, lembrarCabo } from './escolherVideo'
import { ETAPAS, type Etapa } from './etapas'
import { useGeracaoIA, type ItemPlano } from './geracaoIA'
import { escolherKit, todosKits, useKits } from './kits'
import { mudarLegendas, useLegendas, zerarLegendas } from './legendas'
import { useTraducoes, type Traducao } from './legendasIdiomas'
import { porMiniaturas, useMiniaturas, type Miniatura } from './miniatura'
import { carregarPool, usePool } from './pool'
import { previaAtual } from './previa'
import { iniciarCopiaLeve, lerComAndamento, novoIdFonte } from './processar'
import { apagarDoBanco, gravarProjeto, gravarResumo, lerDados, lerPesos, lerResumo, listarResumos, soltarPesos } from './projetosBanco'
import {
  acharArquivo, arrumarItens, arrumarVinhetas, CAMPOS_ED, chavesDe, doBanco, jaEnquadrou, nomeDoArquivo, paraBanco, porPeso, tamanhoDe, tirarPeso,
  type DadosProjeto, type DaPool, type Edicao, type ParteSalva, type Peso, type ResumoProjeto,
} from './projetosDados'
import { usePublicar, type Publicacao, type Tom } from './publicar'
import { supabase } from '../lib/supabase'
import { porCorrecoes, todasCorrecoes, type Correcao } from './remendos'
import { useCriados, type Criado } from './sonsVideo'
import { antesDeLimpar, comIds, ehVertical, useEditor, type EstadoEditor, type EstadoEtapa, type FonteVideo } from './store'
import { useTela, type EstadoTela } from './telaTraduzida'
import type { Transcricao } from './transcricao'
import { pedacosIA, porPedacosIA, useVozIA } from './vozIA'

/** Um arquivo que a pessoa precisa mostrar onde está para o projeto reabrir. */
export interface Falta {
  name: string
  size: number
}
interface Estado {
  /** A lista já foi lida do navegador. */
  carregado: boolean
  lista: ResumoProjeto[]
  /** O projeto aberto que já está salvo. */
  atual: string | null
  /** O nome que a pessoa deu ao projeto aberto ('' = acompanha o título do vídeo). */
  nome: string
  fase: '' | 'salvando' | 'salvo' | 'erro'
  erro: string
  /** Reabrindo este. */
  abrindo: string | null
  /** A página foi atualizada com este aberto: ele está voltando sozinho, e a etapa espera por ele (Reabrindo.tsx). */
  voltando: string | null
  /** Para reabrir, faltam estes arquivos (os que já foram achados ficam aqui). */
  falta: { id: string; partes: Falta[]; achados: File[]; engano?: boolean } | null
  /** O que mudou no projeto ao reabrir (mídias que não existem mais). */
  aviso: string
}
const ABERTO = 'edv-projeto-aberto'
/** O que estava aberto nesta aba quando a página foi atualizada. */
function lembrado() {
  try {
    return sessionStorage.getItem(ABERTO)
  } catch {
    return null
  }
}
export const useProjetos = create<Estado>(() => ({ carregado: false, lista: [], atual: null, nome: '', fase: '', erro: '', abrindo: null, voltando: lembrado(), falta: null, aviso: '' }))
/** O projeto que está voltando sozinho (undefined = nenhum, ou a lista ainda não foi lida). */
export const useVoltando = () => useProjetos((s) => (s.voltando ? s.lista.find((r) => r.id === s.voltando) : undefined))
const EST = useProjetos.getState
const por = useProjetos.setState
const ED = () => useEditor.getState()

// ---------- de quem são ----------
// O navegador guarda os projetos de todas as contas que o usam: cada uma só vê e abre os seus.
/** A conta que está usando o app ('' = ninguém). */
let dono = ''
/** Saiu ou trocou de conta: o que estava aberto é salvo (ainda no nome de quem saiu) e sai da tela. */
const { data: conta } = supabase.auth.onAuthStateChange((_evento, sessao) => {
  const novo = sessao?.user.id ?? ''
  if (novo === dono) return
  if (!dono) return void (dono = novo)
  // (fora do aviso do Supabase: dentro dele o cliente está travado)
  setTimeout(() => {
    projetoNovo()
    dono = novo
    por({ lista: [], carregado: false, falta: null })
  })
})

// ---------- a lista ----------
/** Lê a lista do navegador (na vez dela: o que está sendo apagado não pode voltar). */
export async function carregarProjetos() {
  await (fila = fila.then(async () => {
    try {
      dono = (await supabase.auth.getSession()).data.session?.user.id ?? ''
      const todos = await listarResumos()
      // (os salvos antes de haver dono ficam com a primeira conta que abrir a lista neste navegador)
      for (const r of todos) if (!r.dono && dono) await gravarResumo(Object.assign(r, { dono }))
      por({ lista: todos.filter((r) => r.dono === dono), carregado: true })
    } catch {
      // sem IndexedDB (janela anônima de alguns navegadores): o editor funciona, só não salva
      por({ carregado: true })
    }
  }))
}
const naLista = (r: ResumoProjeto) =>
  r.dono === dono &&
  por((s) => ({ lista: [r, ...s.lista.filter((x) => x.id !== r.id)].sort((a, b) => b.mudou - a.mudou) }))

const EM_OUTRA_ABA = 'Este projeto já está aberto em outra aba. Continue por lá, ou feche a outra aba e tente de novo.'
/** Deu certo desta vez: o aviso da outra aba sai (os outros ficam). */
const semAviso = (s: Estado) => (s.erro === EM_OUTRA_ABA ? '' : s.erro)

/** A pessoa já leu o aviso. (O de que não está salvando fica até salvar.) */
export const avisoLido = () => void (EST().fase !== 'erro' && por({ erro: '' }))

/** Dá outro nome ao projeto. O que está aberto em outra aba, não: ela gravaria o nome de antes por cima. */
export async function renomearProjeto(id: string, nome: string) {
  const r = EST().lista.find((x) => x.id === id)
  const n = nome.replace(/\s+/g, ' ').trim().slice(0, 80)
  const daqui = id === (EST().atual ?? ED().projeto)
  if (daqui) por({ nome: n })
  if (!r) return
  const mostrar = (x: Pick<ResumoProjeto, 'nome' | 'nomeado'>, erro: string) => por((s) => ({ erro, lista: s.lista.map((y) => (y.id === id ? { ...y, nome: x.nome, nomeado: x.nomeado } : y)) }))
  // (sem nada escrito, volta a acompanhar o título)
  const novo = { nome: n || (id === EST().atual ? ED().titulo.trim() : '') || nomeDoArquivo(r.partes[0]?.name ?? 'Projeto'), nomeado: !!n }
  mostrar(novo, semAviso(EST()))
  const devolver = daqui ? () => undefined : await reservar(id)
  if (!devolver) return mostrar(r, EM_OUTRA_ABA)
  // (por cima do que está guardado agora: o que já estava sendo gravado ainda levou o nome de antes, e outra aba pode ter mudado o resto)
  await (fila = fila
    .then(async () => {
      const x = await lerResumo(id)
      if (!x) return
      await gravarResumo({ ...x, ...novo })
      naLista({ ...x, ...novo })
    })
    .catch(() => undefined))
  devolver()
}
/** Apaga o projeto deste navegador (o vídeo continua no computador). O aberto, aqui ou em outra aba, não pode ser apagado. */
export async function apagarProjeto(id: string) {
  if (id === EST().atual) return
  const devolver = await reservar(id)
  if (!devolver) return por({ erro: EM_OUTRA_ABA })
  const tirar = () => por((s) => ({ lista: s.lista.filter((x) => x.id !== id), erro: semAviso(s) }))
  tirar()
  // (na vez dele: o que ainda estava sendo gravado deste projeto não pode trazê-lo de volta)
  await (fila = fila.then(async () => {
    tirar()
    gravadas.delete(id)
    await apagarDoBanco(id).catch(() => undefined)
  }))
  devolver()
}
/** O nome do vídeo aberto, esteja ele salvo ou não. */
export const nomeAtual = (s: Pick<EstadoEditor, 'titulo' | 'fontes'>, dela = EST().nome) => dela || s.titulo.trim() || nomeDoArquivo(s.fontes[0]?.name ?? 'Projeto')

// ---------- o que outros módulos guardam deste vídeo ----------
interface Partes {
  ids: number[]
}
interface Extra {
  /** O que guardar (undefined = nada). Tem que devolver o mesmo conteúdo enquanto nada mudar em `versao`. */
  ler: (p: Partes) => unknown
  por: (v: never, p: Partes) => unknown
  /** Muda quando há o que salvar de novo. */
  versao: () => unknown
  ouvir: (f: () => void) => () => void
}
/** Várias coisas num valor só, que muda quando uma delas muda. */
function juntas(ler: () => unknown[]) {
  let v: unknown[] = []
  return () => {
    const n = ler()
    if (!mesma(n, v)) v = n
    return v
  }
}
const EXTRAS: Record<string, Extra> = {
  // a voz separada pela IA
  voz: {
    ler: () => (pedacosIA(48000).length ? pedacosIA(48000) : undefined),
    por: porPedacosIA,
    versao: () => pedacosIA(48000),
    ouvir: (f) => useVozIA.subscribe(f),
  },
  // as palavras corrigidas (a parte de cada uma vai pela posição: o número dela muda a cada vez que o vídeo abre)
  palavras: {
    ler: ({ ids }) => {
      const cs = todasCorrecoes()
      return cs.length ? cs.map((c) => ({ ...c, fonte: ids.indexOf(c.fonte) })) : undefined
    },
    por: (cs: Correcao[], { ids }) => porCorrecoes(cs.map((c) => ({ ...c, fonte: ids[c.fonte] ?? -1 }))),
    versao: () => todasCorrecoes().length,
    ouvir: () => () => undefined,
  },
  sons: {
    ler: () => (useCriados.getState().lista.length ? useCriados.getState().lista : undefined),
    por: (lista: Criado[]) => useCriados.setState({ lista }),
    versao: () => useCriados.getState().lista,
    ouvir: (f) => useCriados.subscribe(f),
  },
  miniaturas: {
    ler: () => (useMiniaturas.getState().lista.length ? useMiniaturas.getState().lista : undefined),
    por: (lista: Miniatura[]) => porMiniaturas(lista),
    versao: () => useMiniaturas.getState().lista,
    ouvir: (f) => useMiniaturas.subscribe(f),
  },
  // as legendas traduzidas (a parte de cada linha vai pela posição, como nas palavras corrigidas)
  traducoes: {
    ler: ({ ids }) => {
      const { lista, noVideo } = useTraducoes.getState()
      return lista.length ? { noVideo, lista: lista.map((t) => ({ ...t, l: t.l.map((x) => ({ ...x, f: ids.indexOf(x.f) })) })) } : undefined
    },
    por: (v: { noVideo: string | null; lista: Traducao[] }, { ids }) => useTraducoes.setState({ noVideo: v.noVideo, lista: v.lista.map((t) => ({ ...t, l: t.l.map((x) => ({ ...x, f: ids[x.f] ?? -1 })) })) }),
    versao: () => useTraducoes.getState(),
    ouvir: (f) => useTraducoes.subscribe(f),
  },
  // o que está escrito na tela, em cada idioma (preso ao texto original, e não ao lugar dele)
  tela: {
    ler: () => {
      const { on, lista } = useTela.getState()
      return !on || Object.keys(lista).length ? { on, lista } : undefined
    },
    por: (v: EstadoTela) => useTela.setState(v),
    versao: () => useTela.getState(),
    ouvir: (f) => useTela.subscribe(f),
  },
  // a Finalização: os textos para publicar, os momentos escolhidos e as dublagens (tudo preso a pontos da gravação)
  publicar: {
    ler: ({ ids }) => {
      const { r, tom, pontos } = usePublicar.getState()
      return r || pontos ? { tom, pontos, r: r && { ...r, capitulos: r.capitulos.map((c) => ({ ...c, f: ids.indexOf(c.f) })) } } : undefined
    },
    por: ({ r, ...v }: { tom: Tom; pontos: string; r: Publicacao | null }, { ids }) => usePublicar.setState({ ...v, r: r && { ...r, capitulos: r.capitulos.map((c) => ({ ...c, f: ids[c.f] ?? -1 })) } }),
    versao: juntas(() => {
      const { r, tom, pontos } = usePublicar.getState()
      return [r, tom, pontos]
    }),
    ouvir: (f) => usePublicar.subscribe(f),
  },
  clipes: {
    ler: ({ ids }) => {
      const { lista, fora, dur, quantos, procurar, seguir, legendas, gancho } = useClipes.getState()
      const nas = (p: Ponto) => ({ ...p, f: ids.indexOf(p.f) })
      return lista.length ? { fora, dur, quantos, procurar, seguir, legendas, gancho, lista: lista.map((c) => ({ ...c, de: nas(c.de), ate: nas(c.ate) })) } : undefined
    },
    por: (v: Pick<EstadoClipes, 'lista' | 'fora' | 'dur' | 'quantos' | 'procurar' | 'seguir' | 'legendas' | 'gancho'>, { ids }) => {
      const nas = (p: Ponto) => ({ ...p, f: ids[p.f] ?? -1 })
      useClipes.setState({ ...v, lista: v.lista.map((c) => ({ ...c, de: nas(c.de), ate: nas(c.ate) })) })
    },
    versao: juntas(() => {
      const { lista, fora, dur, quantos, procurar, seguir, legendas, gancho } = useClipes.getState()
      return [lista, fora, dur, quantos, procurar, seguir, legendas, gancho]
    }),
    ouvir: (f) => useClipes.subscribe(f),
  },
  dublagens: {
    ler: ({ ids }) => {
      const { lista } = useDublagens.getState()
      return lista.length ? lista.map((d) => ({ ...d, falas: d.falas.map((x) => ({ ...x, f: ids.indexOf(x.f) })) })) : undefined
    },
    por: (lista: Dublagem[], { ids }) => useDublagens.setState({ lista: lista.map((d) => ({ ...d, falas: d.falas.map((x) => ({ ...x, f: ids[x.f] ?? -1 })) })) }),
    versao: () => useDublagens.getState().lista,
    ouvir: (f) => useDublagens.subscribe(f),
  },
  // as cenas que a IA planejou e a pessoa ainda não gerou
  plano: {
    ler: () => {
      const { plano, tema } = useGeracaoIA.getState()
      return plano?.length ? { plano, tema } : undefined
    },
    por: (v: { plano: ItemPlano[]; tema: string }) => useGeracaoIA.setState(v),
    versao: () => useGeracaoIA.getState().plano,
    ouvir: (f) => useGeracaoIA.subscribe(f),
  },
}

// ---------- o que mudou ----------
/** Tudo o que, mudando, pede para salvar (a agulha e o andamento da tela, não). */
function marca(s = ED()): unknown[] {
  const leg = useLegendas.getState()
  return [
    s.segs,
    ...CAMPOS_ED.map((c) => s[c]),
    ...s.fontes.flatMap((f) => [f.id, f.tr, f.audio, f.leve, f.off, f.enq, f.dur, f.assin, f.thumb]),
    leg,
    useKits.getState().atual,
    EST().nome,
    ...Object.values(EXTRAS).map((x) => x.versao()),
  ]
}
const mesma = (a: unknown[], b: unknown[]) => a.length === b.length && a.every((x, i) => x === b[i])
/** O que já está salvo (ou o que não precisa ser: um projeto que acabou de abrir). */
let salva: { token: number; m: unknown[] } | null = null
const mudou = () => !salva || salva.token !== ED().token || !mesma(salva.m, marca())
/** Projetos sendo postos no lugar (um que a pessoa desistiu de esperar ainda pode estar terminando): o que muda agora é eles voltando, e não a
 *  pessoa editando. */
let trocando = 0
/** Só vale a pena guardar depois da transcrição de alguma parte. */
const temOQue = (s = ED()) => s.fontes.some((f) => f.tr)
/** O que `fazer` põe no editor não é salvo (um vídeo de teste, um projeto voltando): só o que a pessoa mudar depois. */
export async function semSalvar<T>(fazer: () => Promise<T>): Promise<T> {
  trocando++
  try {
    return await fazer()
  } finally {
    trocando--
    salva = { token: ED().token, m: marca() }
  }
}

/** Espera depois da última mudança e o máximo de espera com mudanças seguidas (ms). */
const CALMA = 1500
const MAXIMO = 9000
let espera: ReturnType<typeof setTimeout> | undefined
let desde = 0
function mexeu() {
  // (um vídeo entrou por outro caminho: não há mais o que esperar)
  if (EST().voltando && !EST().abrindo && ED().fontes.length) por({ voltando: null })
  if (trocando || !temOQue() || !mudou()) return
  const agora = performance.now()
  desde ||= agora
  clearTimeout(espera)
  espera = setTimeout(() => void salvarAgora(), Math.min(CALMA, Math.max(0, desde + MAXIMO - agora)))
}

// ---------- guardar ----------
/** A chave e o tamanho de cada coisa pesada: a mesma coisa nunca é gravada duas vezes. */
const chaves = new WeakMap<object, { c: string; n: number }>()
const chaveDe = (o: object) => {
  let k = chaves.get(o)
  if (!k) chaves.set(o, (k = { c: crypto.randomUUID().slice(0, 13), n: tamanhoDe(o) }))
  return k
}
/** O que cada projeto já tem no banco. */
const gravadas = new Map<string, Set<string>>()
/** O som extraído de um vídeo muito longo não é guardado: extrair de novo é rápido, e ele ocupa demais (bytes). */
const MAX_AUDIO = 120e6

const ROTAS = ETAPAS.map((e) => e.rota)
const etapaAgora = () => (ROTAS.includes(location.pathname) ? location.pathname : '/editor')
const feitasDe = (s: EstadoEditor) => ([[s.pronto, 'up'], [s.cortesOk, 'cut'], [s.audioOk, 'au'], [s.insertsOk, 'ed']] as [boolean, Etapa][]).flatMap(([ok, e]) => (ok ? [e] : []))

const CAPA = 420
let capaDe: { thumb: string; img: string } | null = null
/** O quadro da miniatura do vídeo, em tamanho de cartão. */
async function capaMenor(thumb: string): Promise<string> {
  if (capaDe?.thumb === thumb) return capaDe.img
  const im = new Image()
  im.src = thumb
  await im.decode()
  const e = Math.min(1, CAPA / Math.max(im.naturalWidth, im.naturalHeight))
  const c = document.createElement('canvas')
  c.width = Math.round(im.naturalWidth * e)
  c.height = Math.round(im.naturalHeight * e)
  c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height)
  const img = c.toDataURL('image/jpeg', 0.82)
  capaDe = { thumb, img }
  return img
}

interface Foto {
  resumo: ResumoProjeto
  dados: DadosProjeto
  pesos: Map<string, object>
  thumb?: string
}
/** O projeto como está agora. É feita de uma vez só (o vídeo pode sair da tela logo depois); gravar vem em seguida. */
function fotografar(): Foto {
  const s = ED()
  const pesos = new Map<string, object>()
  let tamanho = 0
  const guardar = (o: object): Peso => {
    const { c, n } = chaveDe(o)
    if (!pesos.has(c)) {
      pesos.set(c, o)
      tamanho += n
    }
    return { $p: c }
  }
  // o que é de Minhas mídias já está guardado neste navegador: vai só qual é
  const daPool = new Map(usePool.getState().midias.map((m) => [m.arquivo as object, m.id]))
  const levar = (o: object): Peso | DaPool => {
    const m = daPool.get(o)
    return m ? { $m: m } : guardar(o)
  }
  const ids = s.fontes.map((f) => f.id)
  const partes = s.fontes.map((f): ParteSalva => ({
    name: f.name,
    size: f.size,
    cabo: f.cabo,
    off: f.off,
    dur: f.dur,
    w: f.w,
    h: f.h,
    fps: f.fps,
    thumb: f.thumb,
    assin: f.assin,
    enq: f.enq,
    enqT: f.enqT,
    ...(f.audio && f.audio.byteLength <= MAX_AUDIO && { audio: guardar(f.audio) }),
    ...(f.tr && { tr: guardar(f.tr) }),
    ...(f.leve && { leve: guardar(f.leve) }),
  }))
  const ed: Edicao = Object.fromEntries(CAMPOS_ED.map((c) => [c, s[c]])) as unknown as Edicao
  const extras: Record<string, unknown> = {}
  for (const [k, x] of Object.entries(EXTRAS)) {
    const v = x.ler({ ids })
    if (v !== undefined) extras[k] = tirarPeso(v, levar)
  }
  const antes = EST().lista.find((r) => r.id === s.projeto)
  const etapa = etapaAgora()
  const agora = Date.now()
  const vertical = ehVertical(s.fontes)
  const f0 = s.fontes[0]
  return {
    pesos,
    thumb: f0?.thumb,
    dados: {
      versao: 1,
      partes,
      sel: Math.max(0, ids.indexOf(s.fonteSel ?? -1)),
      ed: tirarPeso({ ...ed, sons: ed.sons.map((x) => (x.fonte == null ? x : { ...x, fonte: ids.indexOf(x.fonte) })) }, levar),
      ...(s.segs && { segs: guardar(s.segs) }),
      msgs: s.proc?.msgs ?? [],
      leg: useLegendas.getState(),
      kit: useKits.getState().atual,
      extras,
      etapa,
      agulha: previaAtual.p?.currentTime ?? 0,
    },
    resumo: {
      id: s.projeto,
      dono: antes?.dono ?? dono,
      nome: nomeAtual(s),
      nomeado: !!EST().nome,
      criado: antes?.criado ?? agora,
      mudou: agora,
      etapa,
      feitas: feitasDe(s),
      partes: s.fontes.map(({ name, size }) => ({ name, size })),
      dur: s.fontes.reduce((a, f) => a + (f.dur || 0), 0),
      ...(s.pronto && { final: trechosDoVideo().edDur }),
      vertical,
      ...(antes?.capa && { capa: antes.capa }),
      ...(f0?.thumb && { capa: { img: antes?.capa?.img ?? '', w: f0.w, h: f0.h, enq: f0.enq } }),
      tamanho,
    },
  }
}
/** Um arquivo do computador que saiu do lugar depois de entrar no vídeo não dá para copiar: sem ele, o resto é salvo. */
const legivel = async (o: object) =>
  !(o instanceof Blob) ||
  o
    .slice(0, 16)
    .arrayBuffer()
    .then(
      () => true,
      () => false,
    )
async function gravar({ resumo, dados, pesos, thumb }: Foto) {
  // (se ele sumiu do navegador enquanto estava aberto, vai tudo de novo, e não só o que mudou)
  const ja = (gravadas.has(resumo.id) && (await lerResumo(resumo.id)) && gravadas.get(resumo.id)) || new Set<string>()
  const novos: [string, object][] = []
  for (const [c, o] of pesos) if (!ja.has(c) && (await legivel(o))) novos.push([c, o])
  if (thumb && resumo.capa) resumo.capa.img = await capaMenor(thumb).catch(() => resumo.capa!.img)
  if (!resumo.capa?.img) delete resumo.capa
  await gravarProjeto(resumo, dados, novos.map(([c, o]) => [c, paraBanco(o)]))
  gravadas.set(resumo.id, new Set([...ja, ...novos.map(([c]) => c)]))
  naLista(resumo)
}

let fila: Promise<void> = Promise.resolve()
/** Guarda já o que mudou (sem nada para guardar, só espera o que está sendo gravado). */
export function salvarAgora(): Promise<void> {
  clearTimeout(espera)
  desde = 0
  if (trocando || !temOQue() || !mudou()) return fila
  const { token } = ED()
  const foto = fotografar()
  salva = { token, m: marca() }
  const meu = () => ED().token === token
  por({ fase: 'salvando', erro: '' })
  return (fila = fila.then(async () => {
    try {
      const primeira = !gravadas.has(foto.resumo.id)
      if (meu() && EST().atual !== foto.resumo.id) {
        const trava = await segurar(foto.resumo.id)
        if (meu()) {
          soltar = trava
          lembrarAberto(foto.resumo.id)
        } else trava?.()
      }
      await gravar(foto)
      if (meu()) por({ fase: 'salvo' })
      // (o navegador não apaga sozinho o que é de um site em que a pessoa guarda trabalho)
      if (primeira) void navigator.storage?.persist?.().catch(() => false)
    } catch (e) {
      if (!meu()) return
      salva = null
      por({ fase: 'erro', erro: (e as Error).message || String(e) })
    }
  }))
}

// ---------- um projeto por aba ----------
/** Devolve o projeto aberto (ele pode ser aberto em outra aba). */
let soltar: (() => void) | null = null
/** Reserva o projeto para esta aba e diz como devolvê-lo (null = ele está aberto em outra: duas abas gravando uma por cima da outra
 *  perderiam edição). */
function segurar(id: string): Promise<(() => void) | null> {
  if (!navigator.locks) return Promise.resolve(() => undefined)
  return new Promise((ok) => {
    void navigator.locks.request('zivo-projeto-' + id, { ifAvailable: true }, (l) => (l ? new Promise<void>((fim) => ok(fim)) : ok(null)))
  })
}
/** Insiste por um instante: quem acabou de sair dele (ou a página que recarregou) ainda pode estar devolvendo. */
async function segurarLogo(id: string, vezes: number, ms: number) {
  let trava = await segurar(id)
  for (let i = 0; !trava && i < vezes; i++) {
    await new Promise((ok) => setTimeout(ok, ms))
    trava = await segurar(id)
  }
  return trava
}
/** Para mexer num projeto que não é o aberto. (O que ainda está sendo gravado aqui termina antes.) */
async function reservar(id: string) {
  await fila
  return segurarLogo(id, 2, 150)
}
/** Este é o projeto aberto (recarregando a página, ele volta sozinho). */
function lembrarAberto(id: string | null) {
  por({ atual: id })
  try {
    if (id) sessionStorage.setItem(ABERTO, id)
    else sessionStorage.removeItem(ABERTO)
  } catch {
    /* sem sessionStorage: só não volta sozinho */
  }
}

// ---------- reabrir ----------
type CaboComPermissao = FileSystemFileHandle & { queryPermission?: (o: { mode: 'read' }) => Promise<PermissionState>; requestPermission?: (o: { mode: 'read' }) => Promise<PermissionState> }
/** O arquivo de uma parte pelo acesso guardado (null = sem permissão, mudou de lugar ou não é mais o mesmo). */
async function peloCabo(p: ParteSalva, pedir: boolean): Promise<File | null> {
  const h = p.cabo as CaboComPermissao | undefined
  if (!h) return null
  try {
    if (h.queryPermission && (await h.queryPermission({ mode: 'read' })) !== 'granted') {
      if (!pedir || (await h.requestPermission!({ mode: 'read' })) !== 'granted') return null
    }
    const f = await h.getFile()
    if (f.size !== p.size) return null
    lembrarCabo(f, h)
    return f
  } catch {
    return null
  }
}
/** Outros lugares deste navegador em que o vídeo pode estar guardado (os vídeos de teste). */
export const outrosLugares = new Set<(p: ParteSalva) => Promise<File | null>>()
async function acharPartes(partes: ParteSalva[], escolhidos: File[], pedir: boolean) {
  const arqs: (File | null)[] = []
  for (const p of partes) {
    let f = (await acharArquivo(p, escolhidos, assinaturaArquivo)) ?? (await peloCabo(p, pedir))
    for (const procurar of outrosLugares) f ??= await procurar(p).catch(() => null)
    arqs.push(f)
  }
  return arqs
}

/** Leva a agulha para onde ela estava, quando a prévia da etapa nascer (se a pessoa ainda não a mexeu). */
function voltarAgulha(t: number, token: number) {
  let n = 0
  const tenta = () => {
    const { p } = previaAtual
    if (ED().token !== token || n++ > 120 || (p && p.idas > 0)) return
    if (p?.pronto) p.irPara(t, true)
    else setTimeout(tenta, 120)
  }
  setTimeout(tenta, 120)
}

/** Quanto a leitura do vídeo aparece ao reabrir (ms): voltando sozinho, só o bastante para a pessoa ver o que está acontecendo. */
const ABRIR_MIN = 900
const VOLTAR_MIN = 450
/** Qual abertura é a que vale: quem desiste de esperar (projetoNovo) deixa a que estava em andamento para trás. */
let vez = 0
/**
 * Reabre um projeto e diz em que etapa a pessoa estava (null = ainda não deu: falta mostrar onde está o vídeo, e `falta` diz qual).
 * Dentro de um clique: o navegador pode pedir a permissão de ler o arquivo. `escolhidos` = os arquivos que a pessoa mostrou.
 */
export async function abrirProjeto(id: string, { escolhidos = [], pedir = true }: { escolhidos?: File[]; pedir?: boolean } = {}): Promise<string | null> {
  if (EST().abrindo) return null
  if (EST().atual === id) return etapaAgora()
  const esta = ++vez
  const segue = () => esta === vez
  por({ abrindo: id, erro: '', aviso: '' })
  try {
    // (ele pode ter acabado de sair da tela, e ainda estar sendo gravado; o nome e a data dele vêm da lista)
    await (EST().carregado ? fila : carregarProjetos())
    const d = (await lerResumo(id))?.dono === dono ? await lerDados(id) : undefined
    if (!segue()) return null
    if (!d?.partes.length) {
      // (a pessoa só recarregou a página: ela não pediu nada)
      if (!pedir) return (lembrarAberto(null), null)
      throw new Error('Não achei este projeto neste navegador.')
    }
    const antes = EST().falta?.id === id ? EST().falta!.achados : []
    const arqs = await acharPartes(d.partes, [...escolhidos, ...antes], pedir)
    if (!segue()) return null
    if (arqs.some((f) => !f)) {
      // (sozinho, ao recarregar a página, não abre janela nenhuma: o cartão do projeto está ali)
      if (pedir) por({ falta: { id, partes: d.partes.filter((_, i) => !arqs[i]), achados: arqs.filter((f): f is File => !!f), engano: escolhidos.length > 0 } })
      return null
    }
    const trava = await segurarLogo(id, pedir ? 1 : 4, 350)
    if (!segue()) return (trava?.(), null)
    if (!trava) {
      if (!pedir) return null
      throw new Error(EM_OUTRA_ABA)
    }
    por({ falta: null })
    return await porNoLugar(id, d, arqs as File[], trava, segue, pedir ? ABRIR_MIN : VOLTAR_MIN)
  } catch (e) {
    if (segue()) por({ erro: (e as Error).message || String(e) })
    return null
  } finally {
    if (segue()) por({ abrindo: null })
  }
}

async function porNoLugar(id: string, d: DadosProjeto, arqs: File[], trava: () => void, segue: () => boolean, minimo: number): Promise<string | null> {
  const lista = [...chavesDe(d)]
  let lidos: Map<string, unknown>
  try {
    ;[lidos] = await Promise.all([lerPesos(id, lista), carregarPool()])
  } catch (e) {
    trava()
    throw e
  }
  if (!segue()) return (trava(), null)
  // (o que estava aberto é salvo e devolvido antes de sair)
  ED().limpar()
  soltar = trava
  const { token } = ED()
  try {
    return await semSalvar(() => montar(id, d, arqs, lista, lidos, minimo))
  } catch (e) {
    // (pela metade ele não fica: a próxima mudança seria salva por cima do projeto inteiro)
    if (ED().token === token) ED().limpar()
    throw e
  }
}

async function montar(id: string, d: DadosProjeto, arqs: File[], lista: string[], lidos: Map<string, unknown>, minimo: number): Promise<string | null> {
  const { token } = ED()
  const pesos = new Map<string, object>()
  for (const [c, v] of lidos) {
    const o = doBanco(v)
    if (!o) continue
    pesos.set(c, o)
    chaves.set(o, { c, n: tamanhoDe(o) })
  }
  gravadas.set(id, new Set(pesos.keys()))
  const peso = <T,>(p?: Peso) => (p ? (pesos.get(p.$p) as T | undefined) : undefined)
  const ids = d.partes.map(novoIdFonte)
  const fontes = d.partes.map(({ cabo, audio, tr, leve, ...p }, i): FonteVideo => ({
    ...p,
    id: ids[i],
    file: arqs[i],
    name: arqs[i].name,
    cabo: caboDe(arqs[i]) ?? cabo,
    audio: peso(audio),
    tr: peso<Transcricao>(tr) ?? null,
    leve: peso(leve),
  }))
  const resumo = EST().lista.find((r) => r.id === id)
  por({ nome: resumo?.nomeado ? resumo.nome : '', fase: 'salvo' })
  lembrarAberto(id)
  ED().set({ projeto: id, fontes, fonteSel: ids[d.sel] ?? ids[0] })

  const midias = new Map(usePool.getState().midias.map((m) => [m.id, m.arquivo]))
  const enderecos = new Map<Blob, string>()
  const endereco = (b: Blob) => {
    let u = enderecos.get(b)
    if (!u) enderecos.set(b, (u = URL.createObjectURL(b)))
    return u
  }
  const deVolta = (x: unknown) => porPeso(x, (r) => ('$m' in r ? midias.get(r.$m) : pesos.get(r.$p)), endereco)
  const ed = deVolta(d.ed) as Edicao
  const { items, perdidas } = arrumarItens(ed.items, novoBid)
  const v = arrumarVinhetas(ed.vinhetas)

  const lido = await lerComAndamento(fontes, token, (f, r) => ED().atualizarFonte(f.id, { url: r.url, ok: r.ok, proxy: !!f.leve, ...(!f.thumb && { thumb: r.thumb }) }), minimo)
  if (!lido) return null
  const segs = peso<Trecho[]>(d.segs) ?? null
  const pronto = ed.pronto && !!segs
  const st = (n: number): EstadoEtapa[] => [0, 1, 2, 3].map((i) => (i < n ? 'ok' : ''))
  ED().set({
    ...ed,
    enqOk: jaEnquadrou(ed, d.partes),
    items: comIds(items),
    vinhetas: v.vinhetas,
    sons: ed.sons.map((x) => (x.fonte == null ? x : { ...x, fonte: ids[x.fonte] })),
    segs,
    // (se o processamento parou no meio, o que já foi transcrito não é transcrito de novo)
    enviado: pronto,
    pronto: false,
    proc: { estados: st(pronto ? 4 : 1), pct: pronto ? [100, 100, 100, 100] : [100, 0, 0, 0], msgs: pronto ? d.msgs : [d.msgs[0] ?? 'pronto'] },
  })
  mudarLegendas(d.leg)
  if (todosKits().some((k) => k.id === d.kit)) escolherKit(d.kit)
  for (const [k, x] of Object.entries(EXTRAS)) {
    if (d.extras[k] !== undefined) await x.por(deVolta(d.extras[k]) as never, { ids })
    if (ED().token !== token) return null
  }
  for (const f of ED().fontes) if (!f.ok) iniciarCopiaLeve(f, token)
  // o desfazer começa daqui
  ED().set({ pronto })
  const sumiram = [...new Set([...perdidas, ...v.perdidas])]
  if (sumiram.length) por({ aviso: (sumiram.length > 1 ? sumiram.length + ' mídias foram apagadas' : 'Uma mídia foi apagada') + ' de Minhas mídias e ' + (sumiram.length > 1 ? 'saíram' : 'saiu') + ' deste projeto: ' + sumiram.join(', ') })
  void soltarPesos(id, new Set(lista)).catch(() => undefined)
  if (!pronto) return '/editor'
  if (d.agulha) voltarAgulha(d.agulha, token)
  return ROTAS.includes(d.etapa) ? d.etapa : '/cortes'
}

/** A página foi atualizada nesta tela ('' = ela foi aberta de outro jeito). */
const ATUALIZADA = (() => {
  const [n] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
  return n?.type === 'reload' ? location.pathname : ''
})()
/** Quem atualizou a página no Upload volta para ele; quem chega ao editor por outro caminho vai para onde o projeto parou. */
export const ficaNoUpload = ATUALIZADA === '/editor'
/** A pessoa fica nesta etapa: é a em que ela estava (ou para onde foi enquanto esperava), e o projeto já chegou até ela. */
function fica(rota: string) {
  const { pronto, cortesOk, insertsOk } = ED()
  if (rota === '/editor') return ficaNoUpload
  return pronto && (rota === '/cortes' || (cortesOk && (rota !== '/exportacao' || insertsOk)))
}
/**
 * A página recarregou com um projeto aberto: ele volta sozinho, se o navegador ainda deixa ler o vídeo sem perguntar. Diz para que etapa ir
 * (null = ficar onde está; se ele não voltou, a etapa sem vídeo leva para o Upload).
 */
export async function voltarSozinho(): Promise<string | null> {
  const { voltando: id, abrindo } = EST()
  if (!id || abrindo) return null
  const rota = ED().fontes.length ? null : await abrirProjeto(id, { pedir: false })
  if (EST().voltando === id) por({ voltando: null })
  return rota && !fica(etapaAgora()) ? rota : null
}

/** Guarda o que está aberto e deixa o editor livre para outro vídeo (também para quem não quer esperar um projeto que está abrindo: ele
 *  continua salvo). */
export function projetoNovo() {
  vez++
  por({ abrindo: null, voltando: null })
  ED().limpar()
}

// ---------- quando salvar ----------
antesDeLimpar.add(aoSair)
function aoSair() {
  void salvarAgora()
  // (outra aba só o pega depois da última gravação)
  if (soltar) void fila.then(soltar)
  soltar = null
  salva = null
  lembrarAberto(null)
  por({ nome: '', fase: '', erro: '', aviso: '' })
  if (useGeracaoIA.getState().plano) useGeracaoIA.setState({ plano: null, tema: '' })
  zerarLegendas()
}
const ouvintes = [useEditor.subscribe(mexeu), useLegendas.subscribe(mexeu), useKits.subscribe(mexeu), ...Object.values(EXTRAS).map((x) => x.ouvir(mexeu))]
/** A pessoa saiu da aba (ou vai fechá-la): guarda já, com o lugar em que ela estava. */
function aoEsconder() {
  if (document.visibilityState !== 'hidden') return void (EST().carregado && carregarProjetos())
  if (EST().atual && ED().pronto && !trocando) salva = null
  void salvarAgora()
}
const aoFechar = () => void salvarAgora()
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', aoEsconder)
  addEventListener('beforeunload', aoFechar)
}
// Só no desenvolvimento: trocar um destes arquivos com a página aberta zera o que os módulos guardam (os textos, as traduções, a dublagem…), e
// salvar gravaria esse vazio por cima do projeto. Então a página recarrega, e o projeto reabre sozinho, como estava salvo.
if (import.meta.hot) {
  if (import.meta.hot.data.ja) {
    trocando++
    location.reload()
  }
  import.meta.hot.data.ja = true
}
import.meta.hot?.dispose(() => {
  antesDeLimpar.delete(aoSair)
  conta.subscription.unsubscribe()
  for (const parar of ouvintes) parar()
  document.removeEventListener('visibilitychange', aoEsconder)
  removeEventListener('beforeunload', aoFechar)
})
