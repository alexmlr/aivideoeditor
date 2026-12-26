// Etapa Motion: a lógica pura do protótipo (motion.js), sem desenho nem tela. Os templates são desenhados em Canvas 2D
// (src/editor/motionDesenho.ts); aqui ficam os dados deles, os campos montados a partir da fala, a escolha automática
// do template, o trecho que a IA citou, a aplicação das respostas da IA e as contas da faixa da linha do tempo.
// Os tempos dos motions (srcT) estão no tempo T do original; a duração (dur) é no vídeo editado.
import { textoMantido } from './inserts'
import { ed2src, src2ed } from './trechos'
import { foraDaVinheta } from './vinheta'
import type { Banda, Fala, Intervalo, ItemRoteiro } from './tipos'

export const MO_W = 1920
export const MO_H = 1080
export const MO_FPS = 30000 / 1001
/** Duração da saída (fade + leve deslocamento) no fim de cada motion. */
export const MO_SAI = 0.45

export type TplId = 'let' | 'cx' | 'tt' | 'nb' | 'ls' | 'nc' | 'en' | 'hl' | 'co' | 'pb' | 'vs' | 'et' | 'qt' | 'ck' | 'al' | 'qz' | 'tw'
export type Campos = Record<string, string>

/** Dados de um template (o desenho fica em motionDesenho). campos = [chave, rótulo, multilinha]. */
export interface MetaTpl {
  n: string
  uso: string
  dur: number
  campos: [string, string, boolean?][]
  /** Aceita esquerda/direita (campo pos). */
  pos?: boolean
  /** Continua animando depois de entrar (o Callout pulsa). */
  vivo?: boolean
  demo: Campos
}

export const MO_TPL: Record<TplId, MetaTpl> = {
  let: { n: 'Lettering', uso: 'Uma palavra só', dur: 3.5, pos: true, campos: [['texto', 'Palavra']], demo: { texto: 'Segurança' } },
  cx: {
    n: 'Caixa lateral', uso: 'Texto mais longo ou explicação', dur: 6, campos: [['titulo', 'Título'], ['texto', 'Texto', true]],
    demo: { titulo: 'Equipamentos', texto: 'Use sempre luvas, óculos de proteção e calçado fechado durante a prática.' },
  },
  tt: { n: 'Título de bloco', uso: 'Abre um novo assunto', dur: 3.5, campos: [['rotulo', 'Rótulo'], ['titulo', 'Título']], demo: { rotulo: 'Parte 2', titulo: 'Montagem do circuito' } },
  nb: { n: 'Número em destaque', uso: 'Dado, medida ou porcentagem', dur: 3.5, campos: [['numero', 'Número'], ['legenda', 'Legenda']], demo: { numero: '85%', legenda: 'dos acidentes podem ser evitados' } },
  ls: {
    n: 'Lista de tópicos', uso: 'Passos ou itens (um por linha)', dur: 6, campos: [['titulo', 'Título'], ['itens', 'Itens (um por linha)', true]],
    demo: { titulo: 'Antes de ligar', itens: 'Confira as conexões\nUse os EPIs\nAvise a equipe' },
  },
  nc: { n: 'Nome e cargo', uso: 'Apresenta quem está falando', dur: 4, pos: true, campos: [['nome', 'Nome'], ['cargo', 'Cargo']], demo: { nome: 'Ana Souza', cargo: 'Especialista em segurança' } },
  en: { n: 'Encerramento', uso: 'Fechamento do vídeo', dur: 4, campos: [['titulo', 'Título'], ['subtitulo', 'Subtítulo']], demo: { titulo: 'Obrigado!', subtitulo: 'Até o próximo vídeo' } },
  hl: {
    n: 'Marca-texto', uso: 'Frase com palavra destacada', dur: 4, campos: [['texto', 'Frase'], ['destaque', 'Palavra(s) destacada(s)']],
    demo: { texto: 'Sempre desligue o disjuntor antes de começar', destaque: 'desligue o disjuntor' },
  },
  co: {
    n: 'Callout', uso: 'Aponta um detalhe da imagem', dur: 4, pos: true, vivo: true, campos: [['rotulo', 'Rótulo'], ['texto', 'Texto']],
    demo: { rotulo: 'Disjuntor', texto: 'Desligue antes de mexer no quadro' },
  },
  pb: { n: 'Barra de progresso', uso: 'Porcentagem ou meta', dur: 4, campos: [['numero', 'Número (ex.: 75%)'], ['legenda', 'Legenda']], demo: { numero: '75%', legenda: 'da energia vira calor' } },
  vs: {
    n: 'Comparação', uso: 'Antes × depois, certo × errado', dur: 5.5,
    campos: [['rotulo', 'Rótulo da esquerda'], ['texto', 'Texto da esquerda', true], ['rotulo2', 'Rótulo da direita'], ['texto2', 'Texto da direita', true]],
    demo: { rotulo: 'Antes', texto: 'Fios soltos e emendas expostas', rotulo2: 'Depois', texto2: 'Conexões firmes e isoladas' },
  },
  et: {
    n: 'Etapas', uso: 'Passo a passo em sequência', dur: 6, campos: [['titulo', 'Título'], ['itens', 'Etapas (uma por linha)', true]],
    demo: { titulo: 'Como trocar a tomada', itens: 'Desligue o disjuntor\nRetire o espelho\nTroque os fios\nTeste' },
  },
  qt: {
    n: 'Citação', uso: 'Frase marcante, norma ou autor', dur: 5.5, campos: [['texto', 'Citação', true], ['nome', 'Autor ou fonte']],
    demo: { texto: 'A segurança não é um acessório, é parte do trabalho.', nome: 'Norma Regulamentadora 10' },
  },
  ck: {
    n: 'Checklist', uso: 'Itens conferidos um a um', dur: 6, campos: [['titulo', 'Título'], ['itens', 'Itens (um por linha)', true]],
    demo: { titulo: 'Antes de energizar', itens: 'Ferramentas guardadas\nEPIs conferidos\nÁrea sinalizada' },
  },
  al: { n: 'Atenção', uso: 'Alerta de segurança ou cuidado', dur: 4.5, campos: [['titulo', 'Título'], ['texto', 'Texto']], demo: { titulo: 'Atenção', texto: 'Nunca trabalhe em circuito energizado' } },
  qz: {
    n: 'Você sabia?', uso: 'Curiosidade ou dica rápida', dur: 5, campos: [['rotulo', 'Chamada'], ['texto', 'Texto', true]],
    demo: { rotulo: 'Você sabia?', texto: 'O choque elétrico pode acontecer mesmo com baixa tensão.' },
  },
  tw: {
    n: 'Máquina de escrever', uso: 'Termo técnico e definição', dur: 5, campos: [['titulo', 'Termo'], ['texto', 'Definição', true]],
    demo: { titulo: 'Disjuntor', texto: 'Dispositivo que desliga o circuito sozinho quando a corrente passa do limite.' },
  },
}
export const MO_IDS = Object.keys(MO_TPL) as TplId[]
export const ehTpl = (k: unknown): k is TplId => typeof k === 'string' && Object.prototype.hasOwnProperty.call(MO_TPL, k)

/** Categorias da lista lateral (a grade de templates mostra só os da categoria escolhida). */
export const MO_CATS: [string, string, TplId[]][] = [
  ['nome', 'Nome e cargo', ['nc']],
  ['titulo', 'Títulos', ['tt', 'en']],
  ['frase', 'Frases', ['let', 'hl', 'qt']],
  ['expl', 'Explicações', ['cx', 'tw', 'qz']],
  ['lista', 'Listas e etapas', ['ls', 'ck', 'et']],
  ['num', 'Números', ['nb', 'pb', 'vs']],
  ['alerta', 'Alertas', ['al', 'co']],
]

/** Tempo mínimo de leitura de cada template (motions aplicados pela IA sem nada marcado). */
export const MO_DUR_MIN: Record<TplId, number> = { let: 2.5, cx: 5, tt: 3, nb: 3.5, ls: 5, nc: 4, en: 3, hl: 3, co: 3.5, pb: 3.5, vs: 5, et: 5, qt: 5, ck: 5, al: 3.5, qz: 5, tw: 4.5 }
/** Campos que a IA preenche (os que o template não usa voltam vazios). */
export const MO_CAMPOS_IA = ['titulo', 'texto', 'rotulo', 'numero', 'legenda', 'itens', 'nome', 'cargo', 'subtitulo', 'destaque', 'rotulo2', 'texto2']
export const MO_NUM =
  /\b(\d+(?:[.,]\d+)?\s*%?|dois|duas|três|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|quinze|vinte|trinta|quarenta|cinquenta|cem|cento|duzent\w+|trezent\w+|mil|milh(?:ão|ões)|metade|dobro|triplo)\b/i

/** Posição e tamanho no quadro 1920×1080: desloca (x, y) e escala (s) a partir do canto superior esquerdo. */
export interface Xf {
  x: number
  y: number
  s: number
}

/**
 * Texto do motion ajustado pelo usuário (sem ele, vale o estilo escolhido): fonte, peso, espaço entre letras,
 * maiúsculas e as cores (texto, destaque e fundo; fundo 'none' = sem fundo).
 */
export interface TextoMo {
  fonte?: string
  /** Somado ao peso de cada texto do template (mantém a hierarquia): -200, 0, +100, +200. */
  peso?: number
  /** Espaço entre letras, em px do quadro 1920×1080. */
  esp?: number
  caixa?: boolean
  cor?: string
  ac?: string
  bg?: string
}

export interface Motion {
  id: string
  tpl: TplId
  campos: Campos
  /** Começo no tempo T do original. */
  srcT: number
  /** Duração em segundos do vídeo editado. */
  dur: number
  /** Posição ajustada no gizmo (sem ela, vale a posição padrão do template). */
  xf?: Xf
  /** Fonte, peso, letras e cores ajustados no editor. */
  tx?: TextoMo
  /** false = sem efeito sonoro. */
  som?: false
  /** Textos escritos pela IA. */
  ia?: boolean
  /** Sugestão por regras de onde ele veio (evita sugerir de novo). */
  chave?: string | null
}

/** Fala marcada para virar motion: palavras marcadas, duração digitada (ou null = a das palavras) e template. */
export interface Pedido {
  uid: number
  sel: number[]
  dur: number | null
  tpl: 'auto' | TplId
  xf?: Xf
}

export const moFmt = (x: number) => (Math.round(x * 10) / 10).toFixed(1).replace('.', ',')
export const moNorm = (s: unknown) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9%]+/g, '')

/** Lettering = uma palavra só: com várias, fica a mais longa com mais de 3 letras (a palavra-chave), sem pontuação. */
export function moUmaPalavra(s: unknown): string {
  const ws = String(s || '')
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(/^[«"“'(]+|[.,!?;:…»"”')]+$/g, ''))
    .filter(Boolean)
  if (ws.length < 2) return ws[0] || ''
  return ws.filter((w) => w.replace(/[^\p{L}\p{N}]/gu, '').length > 3).sort((a, b) => b.length - a.length)[0] || ws[0]
}

// ---------- falas ----------

/** Falas que aparecem no Motion (mantidas e com tempo). */
export function moFalas(items: ItemRoteiro[]): Fala[] {
  return items.filter((it): it is Fala => it.type === 'row' && !it.cut && it.start != null)
}
export function moPrimPalavra(it: Fala): number {
  if (!it.words || !it.words.length) return 0
  const k = it.words.findIndex((w) => !w.cut)
  return k < 0 ? 0 : k
}
export function moTempoPalavra(it: Fala, wi: number): number {
  const w = it.words && it.words[wi]
  return w ? w.s : (it.start as number)
}
/** A fala onde o motion entra (a que contém srcT, ou a última que começa antes dele). */
export function moFalaDe(items: ItemRoteiro[], srcT: number): Fala | null {
  let best: Fala | null = null
  const falas = moFalas(items)
  for (const it of falas) {
    if (srcT >= (it.start as number) - 0.01 && srcT <= it.end + 0.01) return it
    if ((it.start as number) <= srcT) best = it
  }
  return best || falas[0] || null
}
/** O bloco da fala (o último antes dela) e quantos blocos há até ali. */
export function moBandaDe(items: ItemRoteiro[], it: Fala): { b: Banda | null; n: number } {
  const k = items.indexOf(it)
  let n = 0
  let b: Banda | null = null
  for (let j = 0; j <= k; j++) {
    const x = items[j]
    if (x.type === 'band') {
      n++
      b = x
    }
  }
  return { b, n }
}
export function moTextoDesde(it: Fala, wi?: number): string {
  if (!it.words || !it.words.length) return it.t || ''
  return it.words
    .slice(wi || 0)
    .filter((w) => !w.cut)
    .map((w) => w.t)
    .join(' ')
    .replace(/\s+([,.;:?!…])/g, '$1')
}

// ---------- campos a partir da fala ----------

export function moCamposPadrao(tpl: TplId, items: ItemRoteiro[], it: Fala, wi: number): Campos {
  const tx = moTextoDesde(it, wi).trim()
  const limpo = tx.replace(/[.,!?;:…]+$/, '')
  const curta = limpo.split(/\s+/).slice(0, 5).join(' ')
  const { b, n } = moBandaDe(items, it)
  const bn = ((b && b.name) || '').trim()
  switch (tpl) {
    case 'let':
      return { texto: moUmaPalavra(curta), pos: 'esq' }
    case 'cx':
      return { titulo: bn || 'Destaque', texto: tx }
    case 'tt':
      return { rotulo: 'Parte ' + Math.max(1, n), titulo: bn || curta }
    case 'nb': {
      const m = tx.match(MO_NUM)
      const num = m ? m[1].replace(/\s+/g, '') : '100%'
      const leg = m
        ? tx
            .slice(m.index! + m[0].length)
            .replace(/^[\s,.:%-]+/, '')
            .split(/\s+/)
            .slice(0, 6)
            .join(' ')
            .replace(/[.,!?;:]+$/, '')
        : curta
      return { numero: num, legenda: leg }
    }
    case 'ls': {
      const its = limpo
        .split(/,|;|\s+e\s+/)
        .map((s) => s.trim())
        .filter((s) => s.length > 2)
        .slice(0, 4)
      return { titulo: bn || 'Tópicos', itens: (its.length ? its : [curta]).join('\n') }
    }
    case 'nc':
      return { nome: 'Nome da pessoa', cargo: 'Cargo ou função', pos: 'esq' }
    case 'en':
      return { titulo: 'Obrigado!', subtitulo: 'Até o próximo vídeo' }
  }
  return moCamposNovos(tpl, tx, bn)
}

/** Campos dos templates mais novos a partir de um texto (rascunho na hora e quando a IA não responde). */
export function moCamposNovos(tpl: TplId, txt: unknown, bn: string): Campos {
  const tx = String(txt || '').trim()
  const limpo = tx.replace(/[.,!?;:…]+$/, '')
  const ws = limpo.split(/\s+/).filter(Boolean)
  const itens = () => {
    const its = limpo
      .split(/,|;|\s+e\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 2)
      .slice(0, 5)
    return (its.length ? its : [limpo]).join('\n')
  }
  switch (tpl) {
    case 'hl': {
      const fr = ws.slice(0, 8)
      const lg = fr.filter((w) => moNorm(w).length > 3).sort((a, b) => b.length - a.length)[0] || fr[0] || ''
      return { texto: fr.join(' '), destaque: lg.replace(/[.,!?;:…]+$/, '') }
    }
    case 'co':
      return { rotulo: ws.slice(0, 3).join(' '), texto: ws.slice(3, 12).join(' '), pos: 'dir' }
    case 'pb': {
      const m = tx.match(MO_NUM)
      const num = m && /\d/.test(m[1]) ? m[1].replace(/\s+/g, '') : '100%'
      const leg = m
        ? tx
            .slice(m.index! + m[0].length)
            .replace(/^[\s,.:%-]+/, '')
            .split(/\s+/)
            .slice(0, 6)
            .join(' ')
            .replace(/[.,!?;:]+$/, '')
        : ws.slice(0, 6).join(' ')
      return { numero: num, legenda: leg }
    }
    case 'vs': {
      const p = limpo
        .split(/\s+(?:mas|porém|enquanto|já)\s+|;|,/i)
        .map((s) => s.trim())
        .filter(Boolean)
      const a = p[0] || limpo
      const b = p.slice(1).join(', ') || ''
      return { rotulo: 'Antes', texto: a, rotulo2: 'Depois', texto2: b }
    }
    case 'et':
      return { titulo: bn || 'Etapas', itens: itens() }
    case 'qt':
      return { texto: limpo.length > 170 ? limpo.slice(0, 170).replace(/\s+\S*$/, '') + '…' : limpo, nome: '' }
    case 'ck':
      return { titulo: bn || 'Checklist', itens: itens() }
    case 'al':
      return { titulo: 'Atenção', texto: ws.slice(0, 14).join(' ') }
    case 'qz':
      return { rotulo: 'Você sabia?', texto: limpo.length > 200 ? limpo.slice(0, 200).replace(/\s+\S*$/, '') + '…' : limpo }
    case 'tw':
      return { titulo: ws.slice(0, 2).join(' '), texto: ws.slice(2).join(' ') }
  }
  return {}
}

/** Campos a partir das palavras marcadas (rascunho na hora e quando a IA não responde). */
export function moCamposDeTexto(tpl: TplId, txt: unknown, items: ItemRoteiro[], it: Fala): Campos {
  const limpo = String(txt || '')
    .trim()
    .replace(/[.,!?;:…]+$/, '')
  const { b, n } = moBandaDe(items, it)
  const bn = ((b && b.name) || '').trim()
  if (tpl === 'let') return { texto: moUmaPalavra(limpo), pos: 'esq' }
  if (tpl === 'cx') return { titulo: bn || 'Destaque', texto: txt as string }
  if (tpl === 'ls') {
    const its = limpo
      .split(/,|;|\s+e\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 2)
      .slice(0, 5)
    return { titulo: bn || 'Tópicos', itens: (its.length ? its : [limpo]).join('\n') }
  }
  if (tpl === 'tt') return { rotulo: 'Parte ' + Math.max(1, n), titulo: limpo.split(/\s+/).slice(0, 6).join(' ') }
  if (['hl', 'co', 'pb', 'vs', 'et', 'qt', 'ck', 'al', 'qz', 'tw'].includes(tpl)) return moCamposNovos(tpl, txt, bn)
  const w = it.words ? Math.max(0, it.words.findIndex((x) => !x.cut)) : 0
  return moCamposPadrao(tpl, items, it, w)
}

// ---------- falas marcadas ----------

export interface InfoPedido {
  ix: number[]
  /** Começo e fim das palavras marcadas (tempo T). */
  s: number
  e: number
  /** Duração exata das palavras no vídeo editado. */
  durPal: number
  texto: string
}

export function moPedInfo(it: Fala, sel: number[], ranges: Intervalo[], edDur: number): InfoPedido | null {
  const ws = it.words || []
  const ix = [...new Set(sel)].filter((i) => ws[i] && !ws[i].cut).sort((a, b) => a - b)
  if (!ix.length) return null
  const s = ws[ix[0]].s
  const e = ws[ix[ix.length - 1]].e
  return {
    ix,
    s,
    e,
    durPal: Math.max(0.3, src2ed(ranges, edDur, e) - src2ed(ranges, edDur, s)),
    texto: ix
      .map((i) => ws[i].t)
      .join(' ')
      .replace(/\s+([,.;:?!…])/g, '$1'),
  }
}
export function moPedDur(inf: InfoPedido | null, dur: number | null): number {
  return inf ? (dur != null && dur > 0 ? dur : inf.durPal) : 0
}

/** Template escolhido para o rascunho (e quando a IA não escolhe). */
export function moTplAuto(inf: { texto: string; ix: number[] }): TplId {
  const t = inf.texto
  const n = inf.ix.length
  if (/\d\s*%|por\s*cento/i.test(t) && n <= 10) return 'pb'
  if (/\b(cuidado|aten[çc][ãa]o|perigo|nunca)\b/i.test(t) && n <= 16) return 'al'
  if (MO_NUM.test(t) && n <= 10) return 'nb'
  if ((t.match(/[,;]/g) || []).length >= 2 && n >= 6) return 'ls'
  return n <= 2 ? 'let' : n <= 8 ? 'hl' : 'cx'
}

/** Acha o trecho (palavras contínuas) dentro da fala; sem achar, usa a fala inteira. */
export function moAcharTrecho(it: Fala, trecho: unknown): number[] {
  const ws = it.words || []
  const ix = ws.map((w, i) => (w.cut ? -1 : i)).filter((i) => i >= 0)
  const alvo = String(trecho || '')
    .split(/\s+/)
    .map(moNorm)
    .filter(Boolean)
  if (alvo.length) {
    for (let a = 0; a < ix.length; a++) {
      let k = 0
      while (k < alvo.length && a + k < ix.length && moNorm(ws[ix[a + k]].t) === alvo[k]) k++
      if (k === alvo.length || (k >= Math.min(3, alvo.length) && k >= alvo.length * 0.6)) return ix.slice(a, a + Math.max(k, 1))
    }
  }
  return ix
}

// ---------- sugestões por regras (quando a IA não responde) ----------

export interface Sugestao {
  chave: string
  tpl: TplId
  srcT: number
  dur: number
  campos: Campos
  motivo: string
}

export function moCalcSugs(items: ItemRoteiro[], motions: Motion[], ignorar: Set<string> = new Set()): Sugestao[] {
  const out: Sugestao[] = []
  const falas = moFalas(items)
  if (!falas.length) return out
  const add = (tpl: TplId, it: Fala, wi: number, motivo: string) => {
    const srcT = moTempoPalavra(it, wi)
    const chave = tpl + ':' + Math.round(srcT * 100)
    if (ignorar.has(chave) || motions.some((m) => m.chave === chave || (m.tpl === tpl && moFalaDe(items, m.srcT) === it))) return
    out.push({ chave, tpl, srcT, dur: MO_TPL[tpl].dur, campos: moCamposPadrao(tpl, items, it, wi), motivo })
  }
  const f0 = falas[0]
  add('nc', f0, moPrimPalavra(f0), 'primeira fala do vídeo')
  // começo de cada bloco (a partir do 2º): título do bloco
  let nb = 0
  items.forEach((x, i) => {
    if (x.type !== 'band') return
    nb++
    if (nb < 2) return
    for (let j = i + 1; j < items.length && items[j].type !== 'band'; j++) {
      const it = items[j] as Fala
      if (falas.includes(it)) {
        add('tt', it, moPrimPalavra(it), 'começo do bloco “' + (x.name || '').trim() + '”')
        break
      }
    }
  })
  // números falados
  let nn = 0
  for (const it of falas) {
    if (nn >= 4) break
    if (!it.words) continue
    const wi = it.words.findIndex((w) => !w.cut && MO_NUM.test(w.t))
    if (wi >= 0) {
      add('nb', it, wi, 'fala com número')
      nn++
    }
  }
  // encerramento
  for (let k = falas.length - 1; k >= Math.max(0, falas.length - 3); k--) {
    const it = falas[k]
    if (/obrigad|bons estudos|até a próxima|ate a proxima|tchau|até mais/i.test(textoMantido(it))) {
      add('en', it, moPrimPalavra(it), 'despedida no fim do vídeo')
      break
    }
  }
  return out
}

// ---------- IA: pedidos das falas marcadas ----------

/** Resposta da IA para um motion (os campos que o template não usa vêm vazios). */
export interface RespostaMotion {
  pedido?: number
  fala?: number
  trecho?: string
  template?: string
  [campo: string]: unknown
}

export interface PedidoIA {
  /** Nº do pedido (posição na lista de falas marcadas). */
  k: number
  it: Fala
  p: Pedido
  inf: InfoPedido
}

/** As falas marcadas que ainda têm palavras mantidas, numeradas na ordem em que foram marcadas. */
export function moPedidosIA(items: ItemRoteiro[], peds: Pedido[], ranges: Intervalo[], edDur: number): PedidoIA[] {
  const out: PedidoIA[] = []
  peds.forEach((p, k) => {
    const it = items.find((x) => x.uid === p.uid)
    if (!it || it.type !== 'row') return
    const inf = moPedInfo(it, p.sel, ranges, edDur)
    if (inf) out.push({ k, it, p, inf })
  })
  return out
}

/** Texto enviado à IA com os pedidos das falas marcadas. */
export function moTextoPedidos(items: ItemRoteiro[], peds: PedidoIA[]): string {
  return peds
    .map(({ k, it, p, inf }) => {
      const { b } = moBandaDe(items, it)
      return (
        'Pedido ' + k + (p.tpl !== 'auto' ? ' · template fixo: ' + p.tpl + ' (' + MO_TPL[p.tpl].n + ')' : ' · template: automático') +
        '\nBloco: ' + ((b && b.name) || '—') +
        '\nFala completa: ' + textoMantido(it) +
        '\nPalavras selecionadas: ' + inf.texto +
        '\nDuração do motion: ' + moFmt(moPedDur(inf, p.dur)) + ' s'
      )
    })
    .join('\n\n')
}

/** Campos da resposta da IA para o template (vazia ou sem nada → montados com o texto). */
function camposDaIA(tpl: TplId, r: RespostaMotion): Campos {
  const campos: Campos = {}
  MO_TPL[tpl].campos.forEach(([c]) => {
    campos[c] = String(r[c] || '').trim()
  })
  if (MO_TPL[tpl].pos) campos.pos = tpl === 'co' ? 'dir' : 'esq'
  return campos
}
const vazios = (tpl: TplId, campos: Campos) => MO_TPL[tpl].campos.every(([c]) => !campos[c])

/** Um motion por fala marcada: template fixo, o da IA ou o automático; textos da IA ou das palavras marcadas. */
export function moAplicarPedidos(items: ItemRoteiro[], peds: PedidoIA[], lst: RespostaMotion[], novoId: () => string): Motion[] {
  return peds.map(({ k, it, p, inf }) => {
    const r = lst.find((x) => x.pedido === k)
    const tpl: TplId = p.tpl !== 'auto' ? p.tpl : r && ehTpl(r.template) ? r.template : moTplAuto(inf)
    let campos: Campos
    if (r) {
      campos = camposDaIA(tpl, r)
      if (vazios(tpl, campos)) campos = moCamposDeTexto(tpl, inf.texto, items, it)
      if (tpl === 'let') campos.texto = moUmaPalavra(campos.texto)
    } else campos = moCamposDeTexto(tpl, inf.texto, items, it)
    return { id: novoId(), tpl, campos, srcT: inf.s, dur: Math.round(moPedDur(inf, p.dur) * 1000) / 1000, ia: !!r }
  })
}

// ---------- IA: roteiro inteiro (nada marcado) ----------

/** Falas que vão para a IA (com alguma palavra mantida). */
export function moFalasIA(items: ItemRoteiro[]): Fala[] {
  return moFalas(items).filter((it) => !!it.words && it.words.some((w) => !w.cut))
}

export function moTextoRoteiro(items: ItemRoteiro[], motions: Motion[], ranges: Intervalo[], edDur: number): string {
  const falas = moFalasIA(items)
  const ocupadas = new Set(motions.map((m) => moFalaDe(items, m.srcT)))
  return (
    'Roteiro (' + moFmt(edDur) + ' s no total):\n' +
    falas
      .map((it, i) => {
        const { b } = moBandaDe(items, it)
        return (
          'Fala ' + i + ' · ' + moFmt(src2ed(ranges, edDur, it.start as number)) + ' s · bloco "' + ((b && b.name) || '—') + '"' +
          (ocupadas.has(it) ? ' · já tem motion' : '') + '\n' + textoMantido(it)
        )
      })
      .join('\n\n')
  )
}

/**
 * Motions que a IA escolheu no roteiro inteiro (sem resposta: as sugestões por regras). Cada um dura o tempo do trecho
 * citado, com o mínimo de leitura do template, sem invadir o próximo motion.
 */
export function moAplicarAuto(
  items: ItemRoteiro[],
  motions: Motion[],
  res: RespostaMotion[] | null,
  ranges: Intervalo[],
  edDur: number,
  novoId: () => string,
): Motion[] {
  const falas = moFalasIA(items)
  // sem falas com palavras o protótipo nem chama a IA
  if (!falas.length) return []
  const ocupadas = new Set(motions.map((m) => moFalaDe(items, m.srcT)))
  const ed = (t: number) => src2ed(ranges, edDur, t)
  let props: { tpl: TplId; campos: Campos; srcT: number; durPal: number; ia?: boolean; chave?: string }[] = []
  if (res) {
    res.forEach((r) => {
      const it = falas[r.fala as number]
      if (!it || ocupadas.has(it) || !ehTpl(r.template)) return
      const ix = moAcharTrecho(it, r.trecho)
      if (!ix.length) return
      const tpl = r.template
      const campos = camposDaIA(tpl, r)
      if (tpl === 'let') campos.texto = moUmaPalavra(campos.texto)
      const s = it.words![ix[0]].s
      const e = it.words![ix[ix.length - 1]].e
      props.push({
        tpl,
        campos: vazios(tpl, campos) ? moCamposDeTexto(tpl, ix.map((i) => it.words![i].t).join(' '), items, it) : campos,
        srcT: s,
        durPal: ed(e) - ed(s),
        ia: true,
      })
      ocupadas.add(it)
    })
  } else props = moCalcSugs(items, motions).map((s) => ({ tpl: s.tpl, campos: s.campos, srcT: s.srcT, durPal: 0, chave: s.chave }))
  props.sort((a, b) => a.srcT - b.srcT)
  const todos = motions
    .map((m) => ed(m.srcT))
    .concat(props.map((p) => ed(p.srcT)))
    .sort((a, b) => a - b)
  return props.map((p) => {
    const s = ed(p.srcT)
    const prox = todos.find((x) => x > s + 0.01)
    let d = Math.max(p.durPal, MO_DUR_MIN[p.tpl] || 3)
    if (prox != null) d = Math.min(d, Math.max(1.5, prox - s - 0.3))
    d = Math.min(d, edDur - s, 30)
    const m: Motion = { id: novoId(), tpl: p.tpl, campos: p.campos, srcT: p.srcT, dur: Math.round(d * 100) / 100, ia: !!p.ia }
    if (p.chave) m.chave = p.chave
    return m
  })
}

// ---------- faixa da linha do tempo ----------

/**
 * Arrasto das alças do motion na faixa (tempo do vídeo editado): a direita muda a duração (0,5 a 30 s); a esquerda
 * muda o começo e mantém o fim. s0 = começo do motion no vídeo editado; t = ponto do mouse (já limitado a 0..edDur).
 */
export function moArrastaDur(lado: 'e' | 'd', s0: number, dur0: number, t: number, ranges: Intervalo[]): { srcT: number | null; s: number; dur: number } {
  if (lado === 'd') return { srcT: null, s: s0, dur: Math.round(Math.min(30, Math.max(0.5, t - s0)) * 100) / 100 }
  const fim0 = s0 + dur0
  const s = Math.min(fim0 - 0.5, foraDaVinheta(ranges, Math.min(fim0 - 0.5, Math.max(Math.max(0, fim0 - 30), t))))
  return { srcT: ed2src(ranges, s), s, dur: Math.round((fim0 - s) * 100) / 100 }
}
