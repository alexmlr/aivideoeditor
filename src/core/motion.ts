// Etapa Motion: a lógica pura do protótipo (motion.js), sem desenho nem tela. Aqui ficam os tipos de motion (o visual de cada um
// vem do kit gráfico: src/core/kits.ts e src/editor/motionDesenho.ts), os campos montados a partir da fala, a escolha automática
// do tipo, o trecho que a IA citou, a aplicação das respostas da IA e as contas da faixa da linha do tempo.
// Os tempos dos motions (srcT) estão no tempo T do original; a duração (dur) é no vídeo editado.
import { type Esquema } from './kits'
import { ENTRE_PALAVRAS } from './escritas'
import { textoMantido } from './inserts'
import { CENA_DUR_MIN, CENAS_NA_TELA, CENAS_TPL, camposDaCena, ehCena, type CenaId } from './motionCena'
import { falasEmOrdem } from './montagem'
import { camposDoDesenho, camposNaIA, type DesenhoLivre } from './motionLivre'
import { donoDoVao, ed2srcIni, ehVao, montados, src2ed } from './trechos'
import { foraDaVinheta } from './vinheta'
import type { Banda, Fala, Intervalo, ItemRoteiro } from './tipos'

export type { CenaId }

export const MO_W = 1920
export const MO_H = 1080
export const MO_FPS = 30000 / 1001
/** Duração da saída (fade + leve deslocamento) no fim de cada motion. */
export const MO_SAI = 0.45

/** Os tipos de motion: os 17 do protótipo, na segunda linha os do app novo, os momentos de impacto (motionCena.ts) e, por fim, o que a pessoa fez
 *  do zero (motionLivre.ts). */
export type TplId =
  | 'let' | 'cx' | 'tt' | 'nb' | 'ls' | 'nc' | 'en' | 'hl' | 'co' | 'pb' | 'vs' | 'et' | 'qt' | 'ck' | 'al' | 'qz' | 'tw'
  | 'so' | 'lo' | 'ft' | 'cp' | 'ma' | 'ci' | 'fo' | 'lt' | 'rk' | 'an' | 'gb' | 'gl' | 'ad' | 'pr' | 'ct' | 'bu' | 'no' | 'ch' | 'cm' | 'de' | 'eq' | 'bt'
  | CenaId
  | 'lv'
export type Campos = Record<string, string>
/** Nos campos, com um # na frente, vão as palavras que o próprio desenho escreve e a pessoa trocou ("#Seguir"). (O @ do fim marca o original, no traduzido.) */
export const ehTroca = (k: string) => k[0] === '#' && !k.endsWith('@')

/** Dados de um tipo de motion (o desenho fica em motionTipos). campos = [chave, rótulo, multilinha]. */
export interface MetaTpl {
  n: string
  uso: string
  dur: number
  campos: [string, string, boolean?][]
  /** Aceita esquerda/direita (campo pos). */
  pos?: boolean
  /** Continua animando depois de entrar (o Callout pulsa). */
  vivo?: boolean
  /** Cobre a tela inteira. */
  cheia?: boolean
  /** Um momento de impacto: a imagem de quem fala também se mexe. */
  cena?: boolean
  demo: Campos
}

export const MO_TPL: Record<TplId, MetaTpl> = {
  let: { n: 'Lettering', uso: 'Uma palavra só', dur: 3.5, pos: true, campos: [['texto', 'Palavra']], demo: { texto: 'Criatividade' } },
  cx: {
    n: 'Caixa lateral', uso: 'Texto mais longo ou explicação', dur: 6, campos: [['titulo', 'Título'], ['texto', 'Texto', true]],
    demo: { titulo: 'O que é posicionamento', texto: 'É o lugar que a sua marca ocupa na cabeça de quem compra.' },
  },
  tt: { n: 'Título de bloco', uso: 'Abre um novo assunto', dur: 3.5, campos: [['rotulo', 'Rótulo'], ['titulo', 'Título']], demo: { rotulo: 'Parte 2', titulo: 'O que prende a *atenção*' } },
  nb: { n: 'Número em destaque', uso: 'Dado, medida ou porcentagem', dur: 3.5, campos: [['numero', 'Número'], ['legenda', 'Legenda']], demo: { numero: '85%', legenda: 'assistem sem som' } },
  ls: {
    n: 'Lista de tópicos', uso: 'Passos ou itens (um por linha)', dur: 6, campos: [['titulo', 'Título'], ['itens', 'Itens (um por linha)', true]],
    demo: { titulo: 'Antes de gravar', itens: 'Teste o áudio\nLimpe a lente\nEscreva o roteiro' },
  },
  nc: { n: 'Nome e cargo', uso: 'Apresenta quem está falando', dur: 4, pos: true, campos: [['nome', 'Nome'], ['cargo', 'Cargo']], demo: { nome: 'Ana Souza', cargo: 'Diretora de criação' } },
  en: { n: 'Encerramento', uso: 'Fechamento do vídeo', dur: 4, cheia: true, campos: [['titulo', 'Título'], ['subtitulo', 'Subtítulo']], demo: { titulo: 'Obrigado!', subtitulo: 'Até o próximo vídeo' } },
  hl: {
    n: 'Marca-texto', uso: 'Frase com palavra destacada', dur: 4, campos: [['texto', 'Frase'], ['destaque', 'Palavra(s) destacada(s)']],
    demo: { texto: 'As pessoas compram de quem elas lembram', destaque: 'elas lembram' },
  },
  co: {
    n: 'Callout', uso: 'Aponta um detalhe da imagem', dur: 4, pos: true, vivo: true, campos: [['rotulo', 'Rótulo'], ['texto', 'Texto']],
    demo: { rotulo: 'Microfone', texto: 'Perto da boca, fora do quadro' },
  },
  pb: { n: 'Barra de progresso', uso: 'Porcentagem ou meta', dur: 4, campos: [['numero', 'Número (ex.: 75%)'], ['legenda', 'Legenda']], demo: { numero: '75%', legenda: 'da meta do mês' } },
  vs: {
    n: 'Comparação', uso: 'Antes × depois, certo × errado', dur: 5.5,
    campos: [['rotulo', 'Rótulo da esquerda'], ['texto', 'Texto da esquerda', true], ['rotulo2', 'Rótulo da direita'], ['texto2', 'Texto da direita', true]],
    demo: { rotulo: 'Antes', texto: 'Postar sem plano', rotulo2: 'Depois', texto2: 'Um tema por semana' },
  },
  et: {
    n: 'Etapas', uso: 'Passo a passo em sequência', dur: 6, campos: [['titulo', 'Título'], ['itens', 'Etapas (uma por linha)', true]],
    demo: { titulo: 'Do zero ao vídeo', itens: 'Ideia\nRoteiro\nGravação\nEdição' },
  },
  qt: {
    n: 'Citação', uso: 'Frase marcante, norma ou autor', dur: 5.5, campos: [['texto', 'Citação', true], ['nome', 'Autor ou fonte']],
    demo: { texto: 'Quem conta a história primeiro fica na memória.', nome: 'Provérbio de set' },
  },
  ck: {
    n: 'Checklist', uso: 'Itens conferidos um a um', dur: 6, campos: [['titulo', 'Título'], ['itens', 'Itens (um por linha)', true]],
    demo: { titulo: 'Pronto para publicar', itens: 'Legenda revisada\nCapa escolhida\nLink na descrição' },
  },
  al: { n: 'Atenção', uso: 'Alerta de segurança ou cuidado', dur: 4.5, campos: [['titulo', 'Título'], ['texto', 'Texto']], demo: { titulo: 'Atenção', texto: 'Faça uma cópia antes de apagar' } },
  qz: {
    n: 'Você sabia?', uso: 'Curiosidade ou dica rápida', dur: 5, campos: [['rotulo', 'Chamada'], ['texto', 'Texto', true]],
    demo: { rotulo: 'Você sabia?', texto: 'Os 3 primeiros segundos decidem se a pessoa fica.' },
  },
  tw: {
    n: 'Máquina de escrever', uso: 'Termo técnico e definição', dur: 5, campos: [['titulo', 'Termo'], ['texto', 'Definição', true]],
    demo: { titulo: 'Storytelling', texto: 'Contar um fato como uma história, com começo, conflito e fim.' },
  },
  so: {
    n: 'Rede social', uso: 'O seu perfil, para a pessoa seguir', dur: 5, pos: true, campos: [['nome', 'Perfil'], ['texto', 'Chamada'], ['rotulo', 'Rede (Instagram, YouTube…)']],
    demo: { nome: '@seucanal', texto: 'Siga para mais dicas', rotulo: 'Instagram' },
  },
  lo: { n: 'Local e data', uso: 'Onde e quando', dur: 4, pos: true, campos: [['titulo', 'Local'], ['texto', 'Data ou detalhe']], demo: { titulo: 'São Paulo', texto: 'Março de 2026' } },
  ft: { n: 'Fonte do dado', uso: 'De onde veio a informação', dur: 4, campos: [['texto', 'Fonte']], demo: { texto: 'Pesquisa TIC Domicílios, 2025' } },
  cp: { n: 'Capítulo', uso: 'O número e o nome da parte', dur: 3.5, campos: [['numero', 'Número'], ['titulo', 'Título']], demo: { numero: '02', titulo: 'Como tudo começou' } },
  ma: {
    n: 'Manchete', uso: 'Notícia ou fato, como num jornal', dur: 5, campos: [['rotulo', 'Rótulo'], ['titulo', 'Manchete', true], ['texto', 'Fonte ou data']],
    demo: { rotulo: 'Notícia', titulo: 'Vídeo curto já é *metade* do que se assiste', texto: 'Dezembro de 2026' },
  },
  ci: { n: 'Círculo na tela', uso: 'Marca um ponto da imagem', dur: 4, vivo: true, campos: [['texto', 'Texto']], demo: { texto: 'Olha isso aqui' } },
  fo: { n: 'Fórmula', uso: 'Partes que somam um resultado', dur: 5.5, campos: [['itens', 'Partes (uma por linha)', true], ['texto', 'Resultado']], demo: { itens: 'Clareza\nConstância', texto: 'Resultado' } },
  lt: {
    n: 'Linha do tempo', uso: 'Datas e fatos em ordem', dur: 7, campos: [['titulo', 'Título'], ['itens', 'Data: fato (um por linha)', true]],
    demo: { titulo: 'A nossa história', itens: '2019: Primeiro vídeo\n2022: 100 mil inscritos\n2026: Estúdio próprio' },
  },
  rk: { n: 'Ranking', uso: 'Os primeiros colocados', dur: 6, campos: [['titulo', 'Título'], ['itens', 'Itens, do 1º ao último', true]], demo: { titulo: 'Os mais vistos', itens: 'Bastidores\nTutoriais\nEntrevistas' } },
  an: { n: 'Anel', uso: 'Porcentagem em círculo', dur: 4, campos: [['numero', 'Número (ex.: 75%)'], ['legenda', 'Legenda']], demo: { numero: '68%', legenda: 'assistem no celular' } },
  gb: {
    n: 'Gráfico de barras', uso: 'Compara valores', dur: 6, campos: [['titulo', 'Título'], ['itens', 'Nome: valor (um por linha)', true]],
    demo: { titulo: 'Vendas por canal', itens: 'Loja: 32\nSite: 58\nRedes: 94' },
  },
  gl: {
    n: 'Gráfico de linha', uso: 'Como um valor mudou no tempo', dur: 6, campos: [['titulo', 'Título'], ['itens', 'Quando: valor (um por linha)', true]],
    demo: { titulo: 'Novos seguidores', itens: 'Jan: 12\nFev: 21\nMar: 18\nAbr: 39\nMai: 64' },
  },
  ad: {
    n: 'Evolução', uso: 'De um valor para outro', dur: 4.5, campos: [['rotulo', 'Quando era'], ['numero', 'Valor de antes'], ['rotulo2', 'Quando ficou'], ['texto2', 'Valor de depois']],
    demo: { rotulo: 'Janeiro', numero: '12 mil', rotulo2: 'Junho', texto2: '85 mil' },
  },
  pr: {
    n: 'Preço ou oferta', uso: 'Valor, desconto e prazo', dur: 5, campos: [['rotulo', 'Rótulo'], ['numero', 'Preço'], ['texto', 'Preço antigo'], ['legenda', 'Condição']],
    demo: { rotulo: 'Oferta', numero: 'R$ 97', texto: 'R$ 197', legenda: 'só até sexta-feira' },
  },
  ct: { n: 'Contagem', uso: 'Conta até o fim', dur: 4, vivo: true, campos: [['numero', 'Começa em'], ['legenda', 'Legenda']], demo: { numero: '3', legenda: 'Prepare-se' } },
  bu: { n: 'Busca', uso: 'Digita uma pergunta na busca', dur: 5, campos: [['texto', 'O que é digitado']], demo: { texto: 'como gravar com o celular' } },
  no: { n: 'Notificação', uso: 'Um aviso, como o do celular', dur: 4.5, campos: [['titulo', 'Título'], ['texto', 'Texto']], demo: { titulo: 'Nova venda', texto: 'Você recebeu um pedido agora' } },
  ch: { n: 'Conversa', uso: 'Mensagens trocadas', dur: 6.5, campos: [['itens', 'Mensagens (uma por linha)', true]], demo: { itens: 'Quanto custa?\nTe mando agora\nPerfeito, fechado!' } },
  cm: { n: 'Comentário', uso: 'O que alguém escreveu', dur: 5, campos: [['nome', 'Nome'], ['texto', 'Comentário', true]], demo: { nome: '@julia.lima', texto: 'Esse vídeo me ajudou demais, obrigada!' } },
  de: {
    n: 'Depoimento', uso: 'A avaliação de um cliente', dur: 6, campos: [['texto', 'Depoimento', true], ['nome', 'Nome'], ['cargo', 'Cargo ou empresa']],
    demo: { texto: 'Dobramos as vendas em três meses.', nome: 'Marcos Reis', cargo: 'Dono de loja' },
  },
  eq: { n: 'Enquete', uso: 'Uma pergunta com o resultado', dur: 6, campos: [['titulo', 'Pergunta'], ['itens', 'Opção: % (uma por linha)', true]], demo: { titulo: 'Quando você grava?', itens: 'De manhã: 36%\nÀ noite: 64%' } },
  bt: { n: 'Botão', uso: 'Inscreva-se, siga, compre', dur: 4.5, campos: [['texto', 'Texto do botão'], ['legenda', 'Texto de apoio']], demo: { texto: 'Inscreva-se', legenda: 'e ative o sininho' } },
  ...CENAS_TPL,
  // (os textos dele são os do desenho: camposDe)
  lv: {
    n: 'Meu motion', uso: 'O que você fez do zero', dur: 5,
    campos: [['t1', 'Texto 1', true], ['t2', 'Texto 2', true], ['t3', 'Texto 3', true], ['t4', 'Texto 4', true], ['t5', 'Texto 5', true], ['t6', 'Texto 6', true], ['t7', 'Texto 7', true], ['t8', 'Texto 8', true]],
    demo: {},
  },
}
/** Os tipos que se escolhem numa lista. O feito do zero só existe com o desenho dele: ele entra pelo template, pelo estúdio ou, com o desenho, pela IA. */
export const MO_IDS: TplId[] = (Object.keys(MO_TPL) as TplId[]).filter((k) => k !== 'lv')
export const ehTpl = (k: unknown): k is TplId => MO_IDS.includes(k as TplId)
/** O que a pessoa pode arrastar do template para o vídeo: os da lista e o que ela fez do zero. */
export const ehPeca = (k: unknown): k is TplId => k === 'lv' || ehTpl(k)
/** Os campos de um motion: os do tipo ou, num feito do zero, só os textos que o desenho dele tem. */
export function camposDe(tpl: TplId, campos: Campos): MetaTpl['campos'] {
  if (tpl !== 'lv') return MO_TPL[tpl].campos
  const cs = MO_TPL.lv.campos.filter(([k]) => campos[k] != null)
  return cs.length === 1 ? [[cs[0][0], 'Texto', true]] : cs
}

/** Os tipos por assunto, na ordem em que aparecem dentro de um kit. */
export const MO_CATS: [string, string, TplId[]][] = [
  ['cena', 'Momentos de impacto', CENAS_NA_TELA],
  ['titulo', 'Títulos', ['tt', 'cp', 'ma', 'en']],
  ['frase', 'Frases', ['let', 'hl', 'qt', 'tw']],
  ['nome', 'Pessoas e lugares', ['nc', 'so', 'lo', 'ft']],
  ['expl', 'Explicações', ['cx', 'co', 'vs', 'qz', 'al', 'fo', 'ci']],
  ['lista', 'Listas e etapas', ['ls', 'ck', 'et', 'rk', 'lt']],
  ['num', 'Números', ['nb', 'pb', 'an', 'gb', 'gl', 'ad', 'pr', 'ct']],
  ['rede', 'Redes e telas', ['bt', 'bu', 'no', 'ch', 'cm', 'de', 'eq']],
]
/** Os tipos que não são momentos de impacto. */
export const MO_COMUNS = MO_IDS.filter((k) => !ehCena(k))

/** Tempo mínimo de leitura de cada tipo (motions aplicados pela IA sem nada marcado). */
export const MO_DUR_MIN: Record<TplId, number> = {
  let: 2.5, cx: 5, tt: 3, nb: 3.5, ls: 5, nc: 4, en: 3, hl: 3, co: 3.5, pb: 3.5, vs: 5, et: 5, qt: 5, ck: 5, al: 3.5, qz: 5, tw: 4.5,
  so: 4, lo: 3, ft: 3, cp: 3, ma: 4.5, ci: 3, fo: 4.5, lt: 6, rk: 5, an: 3.5, gb: 5, gl: 5, ad: 4, pr: 4, ct: 3, bu: 4, no: 3.5, ch: 5, cm: 4, de: 5, eq: 5, bt: 3.5,
  ...CENA_DUR_MIN, lv: 3,
}
/** Campos que a IA preenche (os que o tipo não usa voltam vazios). */
export const MO_CAMPOS_IA = ['titulo', 'texto', 'rotulo', 'numero', 'legenda', 'itens', 'nome', 'cargo', 'subtitulo', 'destaque', 'rotulo2', 'texto2']
export const MO_NUM =
  /\b(\d+(?:[.,]\d+)?\s*%?|dois|duas|três|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|quinze|vinte|trinta|quarenta|cinquenta|cem|cento|duzent\w+|trezent\w+|mil|milh(?:ão|ões)|metade|dobro|triplo)\b/i

/** Posição e tamanho no quadro (1920×1080 ou, em pé, 1080×1920): desloca (x, y) e escala (s) a partir do canto superior esquerdo. */
export interface Xf {
  x: number
  y: number
  s: number
}

/**
 * Texto do motion ajustado pela pessoa (sem ele, vale o do kit): fonte, peso, espaço entre letras, títulos em maiúsculas ou não e
 * as cores (texto, destaque e fundo; fundo 'none' = sem fundo).
 */
export interface TextoMo {
  fonte?: string
  /** Somado ao peso de cada texto do kit (mantém a hierarquia): -200, 0, +100, +200. */
  peso?: number
  /** Espaço entre letras, em px do quadro. */
  esp?: number
  caixa?: boolean
  cor?: string
  /** A primária, a secundária e a terciária só deste motion. */
  ac?: string
  ac2?: string
  ac3?: string
  bg?: string
  /** As cores da pessoa no lugar das do template (é a edição com IA que as põe; `ac`, `ac2` e `ac3` valem por cima). */
  marca?: Esquema
}

export interface Motion {
  id: string
  tpl: TplId
  /** O kit gráfico (o visual). Sem ele, vale o escolhido na aba. */
  kit?: string
  campos: Campos
  /** Começo no tempo T do original. */
  srcT: number
  /** Duração em segundos do vídeo editado. */
  dur: number
  /** Onde a pessoa o pôs. Sem isto, ele fica no lugar dele e desvia do rosto de quem fala. */
  xf?: Xf
  /** O lugar dele, quando a pessoa mudou o do tipo (sem isto, o do template). */
  lugar?: Xf
  /** Fonte, peso, letras e cores ajustados no editor. */
  tx?: TextoMo
  /** false = sem efeito sonoro. */
  som?: false
  /** Textos escritos pela IA. */
  ia?: boolean
  /** Sugestão por regras de onde ele veio (evita sugerir de novo). */
  chave?: string | null
  /** As palavras que a pessoa marcou no roteiro: trocar o tipo monta os textos de novo a partir delas. */
  de?: string
  /** false = entra tudo de uma vez. Sem isso, cada palavra e cada item espera a hora em que é dito (motionFala.ts). */
  naFala?: false
  /** Onde cada linha dos textos é dita (tempo T), quando a IA contou: a linha (chaveDito) → T. */
  diz?: Record<string, number>
  /** O desenho dele, quando a pessoa o fez do zero (tipo 'lv'). É uma cópia: mudar ou apagar o template não o estraga. */
  livre?: DesenhoLivre
}

/** Fala marcada para virar motion: palavras marcadas, duração digitada (ou null = a das palavras) e tipo. */
export interface Pedido {
  uid: number
  sel: number[]
  dur: number | null
  tpl: 'auto' | TplId
  /** O template escolhido para ele. Sem: a pessoa ainda não escolheu, e nada aparece no vídeo. */
  kit?: string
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
/** A fala onde o motion entra (a que contém srcT, ou a última que começa antes dele). Num espaço em branco, é a que vem depois dele. */
export function moFalaDe(items: ItemRoteiro[], srcT: number): Fala | null {
  let best: Fala | null = null
  const falas = moFalas(items)
  if (ehVao(srcT)) return falas.find((it) => it.uid === donoDoVao(srcT)) ?? falas[0] ?? null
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

/** Campos dos outros tipos a partir de um texto (rascunho na hora e quando a IA não responde). */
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
  // os tipos do app novo
  const num = tx.match(MO_NUM)?.[1].replace(/\s+/g, '')
  const pct = num && /\d/.test(num) ? num : ''
  const curta = (k: number) => ws.slice(0, k).join(' ')
  const comValor = (vs: string[]) => {
    const ps = itens().split('\n').slice(0, vs.length)
    return ps.map((p, i) => p + ': ' + (p.match(/\d+(?:[.,]\d+)?/)?.[0] ?? vs[i])).join('\n')
  }
  switch (tpl) {
    case 'so':
      return { nome: '@seucanal', texto: 'Siga para mais dicas', rotulo: 'Instagram', pos: 'esq' }
    case 'lo':
      return { titulo: curta(3), texto: ws.slice(3, 8).join(' '), pos: 'esq' }
    case 'ft':
      return { texto: curta(8) }
    case 'cp':
      return { numero: '01', titulo: bn || curta(6) }
    case 'ma':
      return { rotulo: 'Notícia', titulo: curta(12), texto: '' }
    case 'ci':
      return { texto: curta(4) }
    case 'fo': {
      const p = itens().split('\n')
      return p.length > 1 ? { itens: p.slice(0, -1).join('\n'), texto: p[p.length - 1] } : { itens: ws.slice(0, 3).join('\n'), texto: ws.slice(3, 6).join(' ') }
    }
    case 'lt':
      return { titulo: bn || 'Linha do tempo', itens: itens().split('\n').map((p, i) => i + 1 + 'º: ' + p).join('\n') }
    case 'rk':
      return { titulo: bn || 'Ranking', itens: itens() }
    case 'an':
      return { numero: pct || '100%', legenda: moCamposNovos('pb', tx, bn).legenda }
    case 'gb':
      return { titulo: bn || 'Comparação', itens: comValor(['40', '65', '90', '55', '75']) }
    case 'gl':
      return { titulo: bn || 'Evolução', itens: comValor(['20', '35', '45', '70', '95']) }
    case 'ad': {
      const ns = tx.match(/\d+(?:[.,]\d+)*\s*(?:%|mil|milhões|bilhões)?/gi) || []
      return { rotulo: 'Antes', numero: (ns[0] || '10').trim(), rotulo2: 'Depois', texto2: (ns[1] || '100').trim() }
    }
    case 'pr':
      return { rotulo: 'Oferta', numero: (tx.match(/R\$\s*[\d.,]+/)?.[0] || (pct ? 'R$ ' + pct : 'R$ 97')).replace(/[.,]$/, ''), texto: '', legenda: curta(6) }
    case 'ct':
      return { numero: '3', legenda: curta(4) }
    case 'bu':
      return { texto: curta(7).toLocaleLowerCase('pt-BR') }
    case 'no':
      return { titulo: bn || 'Novo aviso', texto: curta(10) }
    case 'ch':
      return { itens: itens() }
    case 'cm':
      return { nome: '@seguidor', texto: curta(22) }
    case 'de':
      return { texto: curta(24), nome: 'Nome do cliente', cargo: '' }
    case 'eq':
      return { titulo: bn || 'O que você prefere?', itens: comValor(['64%', '36%']) }
    case 'bt':
      return { texto: 'Inscreva-se', legenda: 'e ative o sininho' }
  }
  if (ehCena(tpl)) {
    const { texto, texto2 } = moCamposNovos('vs', tx, bn)
    return camposDaCena(tpl, limpo, { bn, palavra: moUmaPalavra(limpo), itens, num: pct, legenda: moCamposNovos('pb', tx, bn).legenda, lados: [texto, texto2] })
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
  if (!['nb', 'nc', 'en'].includes(tpl)) return moCamposNovos(tpl, txt, bn)
  const w = it.words ? Math.max(0, it.words.findIndex((x) => !x.cut)) : 0
  return moCamposPadrao(tpl, items, it, w)
}

/** Palavras que pedem continuação: artigos, preposições e conjunções. */
const SOLTAS = new Set(
  'o a os as um uma uns umas de do da dos das e ou que em no na nos nas num numa por pelo pela pelos pelas para pra pro com sem se ao aos à às mas como quando porque nem'.split(' '),
)
/**
 * Apara os textos montados por regras, que são pedaços da `fala`: um pedaço cortado no meio não termina numa palavra que pede
 * continuação ("você bate o" vira "você bate"). O que vai até o fim da fala, ou continua no campo seguinte, fica como está.
 */
export function moAparar(campos: Campos, fala: string): Campos {
  const tudo = fala.replace(/\s+/g, ' ').trim().toLowerCase() + ' '
  const linha = (v: string) => {
    const p = v ? tudo.indexOf(v.toLowerCase() + ' ') : -1
    const resto = p < 0 ? '' : tudo.slice(p + v.length + 1)
    if (!resto || Object.values(campos).some((x) => x && x !== v && resto.startsWith(String(x).toLowerCase().slice(0, 12)))) return v
    const ws = v.split(' ')
    while (ws.length > 1 && SOLTAS.has(ws[ws.length - 1])) ws.pop()
    return ws.length === v.split(' ').length ? v : ws.join(' ').replace(/[,;:]+$/, '')
  }
  const out: Campos = {}
  for (const c in campos) out[c] = campos[c].split('\n').map(linha).join('\n')
  // a palavra em destaque tem de estar na frase
  if (out.destaque && out.texto && !out.texto.includes(out.destaque)) {
    out.destaque = out.texto.split(' ').sort((a, b) => b.length - a.length)[0].replace(/[.,!?;:…]+$/, '')
  }
  return out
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

/** Tipo escolhido para o rascunho (e quando a IA não escolhe). */
export function moTplAuto(inf: { texto: string; ix: number[] }): TplId {
  const t = inf.texto
  const n = inf.ix.length
  if (/\d\s*%|por\s*cento/i.test(t) && n <= 10) return 'pb'
  if (/\b(cuidado|aten[çc][ãa]o|perigo|nunca)\b/i.test(t) && n <= 16) return 'al'
  if (MO_NUM.test(t) && n <= 10) return 'nb'
  if ((t.match(/[,;]/g) || []).length >= 2 && n >= 6) return 'ls'
  return n <= 2 ? 'let' : n <= 8 ? 'hl' : 'cx'
}

/** Quantos tipos são sugeridos para um texto marcado. */
const MAX_SUG = 8
/** Os tipos que combinam com o texto marcado, do que mais combina para o que menos. O primeiro é o automático. */
export function moSugeridos(inf: { texto: string; ix: number[] }): TplId[] {
  const t = inf.texto
  const n = inf.ix.length
  const ks: TplId[] = [moTplAuto(inf)]
  const se = (r: RegExp, ...xs: TplId[]) => r.test(t) && ks.push(...xs)
  // pelo assunto
  se(/R\$|\breais\b|pre[çc]o|desconto|oferta|promo[çc]/i, 'pr')
  se(/%|por\s*cento/i, 'an', 'nb')
  se(/\d.*\bpara\b.*\d/i, 'ad')
  se(/@\w|\b(sig[ao]|segue|seguir|perfil|instagram|tiktok|youtube|inscrev|canal|curt[ae]|compartilh)/i, 'so', 'bt')
  se(/\b(me chamo|meu nome|eu sou|sou [oa])\b/i, 'nc')
  se(/\b(obrigad[oa]|valeu|tchau|at[ée] (a pr|mais|breve))/i, 'en')
  se(/\b(19|20)\d\d\b/, 'lt', 'lo')
  se(/\b(pesquisa|estudo|dados|relat[óo]rio|segundo [oa])\b/i, 'ft', 'ma')
  se(/\?/, 'qz', 'cm')
  se(/\b(antes|enquanto|em vez de|ao inv[ée]s|mas|por[ée]m|errad[oa]|versus|do que)\b/i, 'vs')
  se(/\b(primeiro|segundo|terceiro|passo|etapa|em seguida|depois|por [úu]ltimo)\b/i, 'et', 'ck')
  if (n >= 5) se(/[,;]/, 'ls', 'ck')
  if (n <= 12) se(MO_NUM, 'nb')
  // e pelo tamanho
  ks.push(...((n <= 2 ? ['let', 'tt', 'ci', 'hl', 'cp', 'bu', 'ma'] : n <= 8 ? ['hl', 'tt', 'let', 'ma', 'bu', 'qt', 'co'] : ['cx', 'qt', 'qz', 'hl', 'ma', 'tw', 'cm']) as TplId[]))
  return [...new Set(ks)].slice(0, MAX_SUG)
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

/** Resposta da IA para um motion (os campos que o tipo não usa vêm vazios). */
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

/** As falas marcadas que ainda têm palavras mantidas, numeradas na ordem em que foram marcadas. (As de um motion feito do zero não vão para a IA.) */
export function moPedidosIA(items: ItemRoteiro[], peds: Pedido[], ranges: Intervalo[], edDur: number): PedidoIA[] {
  const out: PedidoIA[] = []
  peds.forEach((p, k) => {
    const it = items.find((x) => x.uid === p.uid)
    if (!it || it.type !== 'row' || p.tpl === 'lv') return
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

// ---------- as marcas: onde cada texto é dito ----------

/** As palavras de um texto do motion, como o desenho as conta (sem os asteriscos do destaque). */
export const palavrasDito = (s: unknown): string[] =>
  String(s ?? '')
    .split(ENTRE_PALAVRAS)
    .map((p) => p.replace(/\*/g, ''))
    .filter(Boolean)
/** A linha como ela é guardada em Motion.diz e procurada pelo desenho. */
export const chaveDito = (s: unknown): string => palavrasDito(s).join(' ')

/** "Responda em 1 dia @ a gente responde no" → o que vai para a tela e as palavras da fala em que aquilo é dito. O "@" de um perfil fica. */
export function semMarca(linha: string): { s: string; onde: string } {
  const m = linha.match(/^(.*?)\s*@(?:\s+(.*))?$/s)
  return m ? { s: m[1].trim(), onde: (m[2] ?? '').replace(/\s@\s.*$/s, '').trim() } : { s: linha, onde: '' }
}
/** Tira as marcas dos textos e diz de que linha é cada uma. Sem marca nenhuma, os textos voltam como vieram. */
function lerMarcas(campos: Campos): [string, string][] {
  const marcas: [string, string][] = []
  for (const c in campos) {
    if (!/@(\s|$)/.test(campos[c])) continue
    const ls = campos[c].split('\n').map((l) => {
      const { s, onde } = /@(\s|$)/.test(l) ? semMarca(l) : { s: l, onde: '' }
      if (s && onde) marcas.push([chaveDito(s), onde])
      return s
    })
    campos[c] = ls.join('\n').trim()
  }
  return marcas
}
/** Onde estão, no vídeo, as palavras que a IA copiou: cada marca é procurada depois da anterior, a partir de `desde` (T). */
function acharMarcas(items: ItemRoteiro[], marcas: [string, string][], desde: number): Record<string, number> | null {
  if (!marcas.length) return null
  const ws = moFalas(items)
    .flatMap((it) => (it.words || []).filter((w) => !w.cut))
    .map((w) => ({ T: w.s, n: moNorm(w.t) }))
    .filter((w) => w.n && w.T >= desde - 0.01 && w.T < desde + 90)
    .sort((a, b) => a.T - b.T)
  const procura = (onde: string, de: number): number => {
    const alvo = palavrasDito(onde).map(moNorm).filter(Boolean)
    for (let a = de; alvo.length && a < ws.length; a++) {
      let k = 0
      while (k < alvo.length && ws[a + k]?.n === alvo[k]) k++
      if (k === alvo.length || (k >= Math.min(3, alvo.length) && k >= alvo.length * 0.6)) return a
    }
    return -1
  }
  const out: Record<string, number> = {}
  let de = 0
  for (const [linha, onde] of marcas) {
    let a = procura(onde, de)
    if (a < 0) a = procura(onde, 0)
    if (a < 0) continue
    out[linha] = ws[a].T
    de = a + 1
  }
  return Object.keys(out).length ? out : null
}

/** Campos da resposta da IA para o tipo (vazia ou sem nada → montados com o texto) e as marcas de onde cada um é dito. livre = o desenho, num feito do zero. */
function camposDaIA(tpl: TplId, r: RespostaMotion, livre?: DesenhoLivre): { campos: Campos; marcas: [string, string][] } {
  const campos: Campos = {}
  const deOnde = livre ? camposNaIA(livre).map(([c, k]) => [c.campo, k]) : MO_TPL[tpl].campos.map(([c]) => [c, c])
  deOnde.forEach(([c, k]) => {
    campos[c] = String(r[k] || '').trim()
  })
  const marcas = lerMarcas(campos)
  if (MO_TPL[tpl].pos) campos.pos = tpl === 'co' ? 'dir' : 'esq'
  return { campos, marcas }
}
const vazios = (tpl: TplId, campos: Campos) => MO_TPL[tpl].campos.every(([c]) => !campos[c])
/** Alguns textos novos para um motion que já existe, escritos por uma IA: só os que ela mandou, e quando cada um é dito (as marcas " @ "). */
export function textosNovos(tpl: TplId, textos: Record<string, unknown>, items: ItemRoteiro[], desde: number): { campos: Campos; diz: Motion['diz'] | null } {
  const campos: Campos = {}
  for (const [c] of MO_TPL[tpl].campos) if (typeof textos[c] === 'string') campos[c] = (textos[c] as string).trim()
  const marcas = lerMarcas(campos)
  if (tpl === 'let' && campos.texto) campos.texto = moUmaPalavra(campos.texto)
  return { campos, diz: acharMarcas(items, marcas, desde) }
}

/** Um motion por fala marcada: o tipo fixado, o da IA ou o automático; textos da IA ou das palavras marcadas. */
export function moAplicarPedidos(items: ItemRoteiro[], peds: PedidoIA[], lst: RespostaMotion[], novoId: () => string): Motion[] {
  return peds.map(({ k, it, p, inf }) => {
    const r = lst.find((x) => x.pedido === k)
    const tpl: TplId = p.tpl !== 'auto' ? p.tpl : r && ehTpl(r.template) ? r.template : moTplAuto(inf)
    let campos: Campos
    let diz: Motion['diz'] | null = null
    if (r) {
      const x = camposDaIA(tpl, r)
      campos = x.campos
      diz = acharMarcas(items, x.marcas, inf.s)
      if (vazios(tpl, campos)) campos = moCamposDeTexto(tpl, inf.texto, items, it)
      if (tpl === 'let') campos.texto = moUmaPalavra(campos.texto)
    } else campos = moCamposDeTexto(tpl, inf.texto, items, it)
    return { id: novoId(), tpl, campos, srcT: inf.s, dur: Math.round(moPedDur(inf, p.dur) * 1000) / 1000, ia: !!r, ...(diz && { diz }) }
  })
}

// ---------- IA: roteiro inteiro (nada marcado) ----------

/** Falas que vão para a IA (com alguma palavra mantida), na ordem do vídeo. */
export function moFalasIA(items: ItemRoteiro[], ranges: Intervalo[] = []): Fala[] {
  const falas = moFalas(items).filter((it) => !!it.words && it.words.some((w) => !w.cut))
  if (!montados(ranges)) return falas
  const lugar = new Map(falasEmOrdem(items, ranges).map((it, i) => [it, i]))
  return falas.sort((a, b) => lugar.get(a)! - lugar.get(b)!)
}

export function moTextoRoteiro(items: ItemRoteiro[], motions: Motion[], ranges: Intervalo[], edDur: number): string {
  const falas = moFalasIA(items, ranges)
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
 * citado, com o mínimo de leitura do tipo, sem invadir o próximo motion. livre = o motion que a pessoa fez do zero, se a IA pode usá-lo.
 */
export function moAplicarAuto(
  items: ItemRoteiro[],
  motions: Motion[],
  res: RespostaMotion[] | null,
  ranges: Intervalo[],
  edDur: number,
  novoId: () => string,
  livre?: DesenhoLivre,
): Motion[] {
  const falas = moFalasIA(items, ranges)
  // sem falas com palavras o protótipo nem chama a IA
  if (!falas.length) return []
  const ocupadas = new Set(motions.map((m) => moFalaDe(items, m.srcT)))
  const ed = (t: number) => src2ed(ranges, edDur, t)
  let props: { tpl: TplId; campos: Campos; srcT: number; durPal: number; ia?: boolean; chave?: string; diz?: Motion['diz'] | null }[] = []
  if (res) {
    res.forEach((r) => {
      const it = falas[r.fala as number]
      const dela = r.template === 'lv' ? livre : undefined
      if (!it || ocupadas.has(it) || !(dela || ehTpl(r.template))) return
      const ix = moAcharTrecho(it, r.trecho)
      if (!ix.length) return
      const tpl = r.template as TplId
      const { campos, marcas } = camposDaIA(tpl, r, dela)
      // (no feito do zero, o que a IA não escreveu fica como a pessoa deixou; sem o texto principal, vai a frase)
      if (dela) for (const [c, s] of Object.entries(camposDoDesenho(dela, ix.map((i) => it.words![i].t).join(' ')))) campos[c] ||= s
      if (tpl === 'let') campos.texto = moUmaPalavra(campos.texto)
      const s = it.words![ix[0]].s
      const e = it.words![ix[ix.length - 1]].e
      props.push({
        tpl,
        campos: vazios(tpl, campos) ? moCamposDeTexto(tpl, ix.map((i) => it.words![i].t).join(' '), items, it) : campos,
        srcT: s,
        durPal: ed(e) - ed(s),
        ia: true,
        diz: acharMarcas(items, marcas, s),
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
    const dela = p.tpl === 'lv' ? livre : undefined
    let d = Math.max(p.durPal, dela?.dur ?? (MO_DUR_MIN[p.tpl] || 3))
    if (prox != null) d = Math.min(d, Math.max(1.5, prox - s - 0.3))
    d = Math.min(d, edDur - s, 30)
    const m: Motion = { id: novoId(), tpl: p.tpl, campos: p.campos, srcT: p.srcT, dur: Math.round(d * 100) / 100, ia: !!p.ia }
    if (p.chave) m.chave = p.chave
    if (p.diz) m.diz = p.diz
    if (dela) m.livre = dela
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
  return { srcT: ed2srcIni(ranges, s), s, dur: Math.round((fim0 - s) * 100) / 100 }
}
