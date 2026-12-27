// "Editar o vídeo todo com IA": o que a pessoa pode escolher nos cartões antes do plano (o tipo de vídeo, a trilha, o template dos motions, as
// legendas, as imagens e as cores), como isso vai escrito para a IA e que cara ele dá ao vídeo na demonstração (PreviaEstilo.tsx).
// Tudo é opcional: o que ficar vazio a IA decide. O que foi escolhido também entra no plano por cima do que ela responder (comEscolhas).
import { MODELO, NAO, type Escolhas, type PlanoEdicao } from '../core/edicaoIA'
import { ajustarKit, coresNoPar, coresVivas, legivel, parVivo, type FichaKit } from '../core/kits'
import type { Campos, TplId } from '../core/motion'
import { ESTILOS_MIDIA } from './AmostraEstilo'
import type { IdVidro } from './IconesVidro'
import { resolverKit } from './kits'
import { ESTILOS_LEG, LEG_PADRAO, type CfgLeg, type EstiloLeg } from './legendas'
import { CLIMAS, type Clima } from './sonsIA'

// ---------- as abas ----------

export type AbaEscolha = 'estilo' | 'trilha' | 'motions' | 'legendas' | 'midias' | 'cores'
/** O campo que os cartões de uma aba preenchem. */
type CampoEscolha = 'tipo' | 'trilha' | 'template' | 'legendas' | 'midias' | 'cores'
interface Aba {
  id: AbaEscolha
  n: string
  campo: CampoEscolha
  pergunta: string
  /** A opção de não ter isto no vídeo. */
  sem: string
}
export const ABAS: Aba[] = [
  { id: 'estilo', n: 'Estilo', campo: 'tipo', pergunta: 'Que tipo de vídeo é este?', sem: '' },
  { id: 'trilha', n: 'Trilha', campo: 'trilha', pergunta: 'Que clima a música deve ter?', sem: 'Sem música' },
  { id: 'motions', n: 'Motions', campo: 'template', pergunta: 'Que visual os motions devem ter?', sem: 'Sem motions' },
  { id: 'legendas', n: 'Legendas', campo: 'legendas', pergunta: 'Como as legendas devem aparecer?', sem: 'Sem legendas' },
  { id: 'midias', n: 'Imagens', campo: 'midias', pergunta: 'Que estilo as imagens devem ter?', sem: 'Sem imagens' },
]
/** As cores têm galeria no passo do modelo (PainelEscolha.tsx); na tela do estilo, elas são as da marca, na aba dele. */
const CORES: Aba = { id: 'cores', n: 'Cores', campo: 'cores', pergunta: 'Que cores os textos e gráficos devem ter?', sem: '' }
export const abaDe = (id: AbaEscolha) => (id === 'cores' ? CORES : ABAS.find((a) => a.id === id)!)
/** O cartão marcado ('' = nenhum) e a escolha que marcar um deles faz. */
export const marcado = (campo: CampoEscolha, e: Escolhas): string => (campo === 'cores' ? (e.cores?.join(' ') ?? '') : e[campo])
export const marcar = (campo: CampoEscolha, v: string): Partial<Escolhas> => (campo === 'cores' ? { cores: v ? (v.split(' ') as [string, string]) : null } : { [campo]: v })

// ---------- os tipos de vídeo ----------

/** Um jeito que combina com o tipo: a demonstração usa no que a pessoa ainda não escolheu. A IA não recebe isto. */
export interface Exemplo {
  template: string
  legendas: EstiloLeg
  trilha: Clima
  midias: string
  ritmo: PlanoEdicao['motions']['quanto']
}
export interface TipoVideo {
  id: string
  k: IdVidro
  n: string
  d: string
  /** O pedido, com as palavras da pessoa. */
  pede: string
  exemplos: Exemplo[]
  /** Os motions da demonstração. */
  motions: [TplId, Campos][]
}
const ex = (template: string, legendas: EstiloLeg, trilha: Clima, midias: string, ritmo: Exemplo['ritmo']): Exemplo => ({ template, legendas, trilha, midias, ritmo })

export const TIPOS_VIDEO: TipoVideo[] = [
  {
    id: 'redes',
    k: 'redes',
    n: 'Reels e Shorts',
    d: 'Rápido, com legenda grande',
    pede: 'É para Reels, Shorts ou TikTok: comece direto no ponto, com ritmo rápido, legendas grandes e textos animados ou imagens nas falas mais importantes.',
    exemplos: [ex('viral', 'palavra', 'animada', 'realista', 'muitos'), ex('cinetico', 'pop', 'urbana', '3d', 'muitos'), ex('balao', 'destaque', 'divertida', 'ilustracao', 'muitos')],
    motions: [
      ['tt', { rotulo: 'Dica 1', titulo: 'Comece pelo *fim*' }],
      ['nb', { numero: '85%', legenda: 'assistem sem som' }],
      ['bt', { texto: 'Siga o perfil', legenda: 'tem vídeo toda semana' }],
    ],
  },
  {
    id: 'youtube',
    k: 'youtube',
    n: 'YouTube',
    d: 'Abertura, motions e inscrição',
    pede: 'É um vídeo para o YouTube: abertura curta, motions nos pontos principais, imagens do que eu falo, música discreta e um encerramento pedindo a inscrição.',
    exemplos: [ex('bloco', 'karaoke', 'inspiradora', 'realista', 'medida'), ex('aurora', 'destaque', 'tecnologia', '3d', 'medida'), ex('painel', 'pop', 'animada', 'realista', 'medida')],
    motions: [
      ['tt', { rotulo: 'Neste vídeo', titulo: 'O que ninguém te *conta*' }],
      ['ls', { titulo: 'Três passos', itens: 'Planejar\nGravar\nPublicar' }],
      ['bt', { texto: 'Inscreva-se', legenda: 'e ative o sininho' }],
    ],
  },
  {
    id: 'aula',
    k: 'aula',
    n: 'Aula ou tutorial',
    d: 'Claro, com os tópicos na tela',
    pede: 'É uma aula ou um tutorial: claro e calmo, com os tópicos, os passos e as palavras-chave na tela, e imagens só quando ajudarem a entender.',
    exemplos: [ex('caderno', 'destaque', 'calma', 'ilustracao', 'medida'), ex('lousa', 'classica', 'lofi', 'ilustracao', 'medida'), ex('painel', 'karaoke', 'calma', '3d', 'medida')],
    motions: [
      ['tt', { rotulo: 'Aula 1', titulo: 'O *básico* em minutos' }],
      ['ls', { titulo: 'Você vai aprender', itens: 'O que é\nComo fazer\nO que evitar' }],
      ['hl', { texto: 'Repetir é o que fixa o aprendizado', destaque: 'fixa' }],
    ],
  },
  {
    id: 'vendas',
    k: 'vendas',
    n: 'Vendas',
    d: 'Benefícios e chamada para comprar',
    pede: 'É para vender: destaque os benefícios e a oferta com motions, mostre imagens do produto ou do serviço em uso e termine com uma chamada para comprar.',
    exemplos: [ex('impacto', 'pop', 'animada', 'realista', 'muitos'), ex('cupom', 'destaque', 'divertida', '3d', 'muitos'), ex('opala', 'palavra', 'urbana', 'realista', 'medida')],
    motions: [
      ['tt', { rotulo: 'Novidade', titulo: 'Feito para *durar*' }],
      ['pr', { rotulo: 'Oferta', numero: 'R$ 97', texto: 'R$ 197', legenda: 'só até sexta-feira' }],
      ['bt', { texto: 'Comprar agora', legenda: 'frete grátis hoje' }],
    ],
  },
  {
    id: 'institucional',
    k: 'institucional',
    n: 'Institucional',
    d: 'Elegante, com a cara da empresa',
    pede: 'É um vídeo institucional: visual elegante e sóbrio, abertura com o nome, os dados importantes em motions e um encerramento com a marca.',
    exemplos: [ex('executivo', 'minimal', 'corporativa', 'cinematografico', 'poucos'), ex('suico', 'classica', 'elegante', 'minimalista', 'poucos'), ex('vidro', 'karaoke', 'inspiradora', 'realista', 'medida')],
    motions: [
      ['tt', { rotulo: 'Quem somos', titulo: '25 anos de *confiança*' }],
      ['nb', { numero: '12 mil', legenda: 'clientes atendidos' }],
      ['nc', { nome: 'Ana Souza', cargo: 'Diretora de operações' }],
    ],
  },
  {
    id: 'podcast',
    k: 'podcast',
    n: 'Podcast',
    d: 'As melhores frases e quem fala',
    pede: 'É um trecho de podcast ou entrevista: o nome de quem fala, as melhores frases em destaque, legendas acompanhando a fala e poucos efeitos.',
    exemplos: [ex('podcast', 'karaoke', 'lofi', 'realista', 'poucos'), ex('retro', 'letra', 'lofi', 'cinematografico', 'poucos'), ex('conversa', 'destaque', 'calma', 'ilustracao', 'medida')],
    motions: [
      ['nc', { nome: 'Ana Souza', cargo: 'Convidada de hoje' }],
      ['qt', { texto: 'Quem conta a história primeiro fica na memória.', nome: 'Ana Souza' }],
      ['hl', { texto: 'O erro foi esperar o momento perfeito', destaque: 'momento perfeito' }],
    ],
  },
  {
    id: 'historia',
    k: 'historia',
    n: 'História',
    d: 'Emoção, pausas e imagens de cinema',
    pede: 'É uma história: deixe a emoção aparecer, com pausas, poucos efeitos, imagens de cinema nos momentos importantes e uma música que acompanhe.',
    exemplos: [ex('cinema', 'minimal', 'emocionante', 'cinematografico', 'poucos'), ex('aquarela', 'letra', 'inspiradora', 'aquarela', 'poucos'), ex('album', 'maquina', 'calma', 'cinematografico', 'poucos')],
    motions: [
      ['cp', { numero: '01', titulo: 'Onde tudo começou' }],
      ['qt', { texto: 'Ninguém acreditava. A gente foi assim mesmo.', nome: 'Dona Lúcia' }],
      ['lo', { titulo: 'Ouro Preto', texto: 'Verão de 1987' }],
    ],
  },
  {
    id: 'noticia',
    k: 'noticia',
    n: 'Notícia',
    d: 'Direto, com dados e fontes',
    pede: 'É uma notícia: direto e objetivo, com manchete, dados, gráficos e a fonte das informações na tela.',
    exemplos: [ex('telejornal', 'classica', 'tecnologia', 'realista', 'medida'), ex('jornal', 'destaque', 'suspense', 'realista', 'medida'), ex('mapa', 'karaoke', 'corporativa', 'minimalista', 'medida')],
    motions: [
      ['ma', { rotulo: 'Notícia', titulo: 'Vídeo curto já é *metade* do que se assiste', texto: 'Dezembro de 2026' }],
      ['gb', { titulo: 'Horas por semana', itens: '2022: 9\n2024: 14\n2026: 21' }],
      ['ft', { texto: 'Pesquisa TIC Domicílios, 2025' }],
    ],
  },
]
/** Sem um tipo escolhido. */
const LIVRE: Pick<TipoVideo, 'exemplos' | 'motions'> = {
  exemplos: [ex('aurora', 'karaoke', 'inspiradora', 'realista', 'medida'), ex('bloco', 'palavra', 'animada', '3d', 'muitos'), ex('cinema', 'minimal', 'emocionante', 'cinematografico', 'poucos'), ex('impacto', 'destaque', 'urbana', 'ilustracao', 'medida')],
  motions: [
    ['tt', { rotulo: 'Parte 1', titulo: 'O que prende a *atenção*' }],
    ['nb', { numero: '85%', legenda: 'assistem sem som' }],
    ['ls', { titulo: 'Antes de gravar', itens: 'Teste o áudio\nLimpe a lente\nEscreva o roteiro' }],
  ],
}
export const tipoVideo = (id: string) => TIPOS_VIDEO.find((t) => t.id === id)
export const exemplosDe = (tipo: string) => (tipoVideo(tipo) ?? LIVRE).exemplos

export const RITMOS: { id: Exemplo['ritmo']; n: string }[] = [
  { id: 'poucos', n: 'Calmo' },
  { id: 'medida', n: 'Na medida' },
  { id: 'muitos', n: 'Acelerado' },
]
export const LUGARES: { id: PlanoEdicao['legendas']['lugar']; n: string }[] = [
  { id: 'baixo', n: 'Embaixo' },
  { id: 'meio', n: 'No meio' },
  { id: 'alto', n: 'No alto' },
]

// ---------- as cores prontas ----------

/** Pares que se leem em cima do vídeo e não se confundem um com o outro: a principal e a segunda. */
export const PALETAS: { n: string; c: [string, string] }[] = [
  { n: 'Violeta e azul', c: ['#7a5cff', '#19b4ff'] },
  { n: 'Azul e ciano', c: ['#2f6bff', '#22d3ee'] },
  { n: 'Turquesa e menta', c: ['#0ea5b7', '#5eead4'] },
  { n: 'Verde e limão', c: ['#0fb58a', '#c6f23c'] },
  { n: 'Verde e dourado', c: ['#1f9d63', '#e9c46a'] },
  { n: 'Dourado e creme', c: ['#e3b341', '#fff1cf'] },
  { n: 'Laranja e amarelo', c: ['#ff5a1f', '#ffd23f'] },
  { n: 'Vermelho e branco', c: ['#ef2b3d', '#ffffff'] },
  { n: 'Cereja e rosa', c: ['#e11d48', '#ffb3c7'] },
  { n: 'Rosa e laranja', c: ['#ff4f8b', '#ff9a3d'] },
  { n: 'Rosa e roxo', c: ['#ff5fa2', '#8b5cf6'] },
  { n: 'Roxo e limão', c: ['#7c3aed', '#c6f23c'] },
  { n: 'Azul e laranja', c: ['#2f6bff', '#ff8a1f'] },
  { n: 'Menta e coral', c: ['#2dd4a7', '#ff7a6b'] },
  { n: 'Terracota e areia', c: ['#c2683a', '#f2d6a2'] },
  { n: 'Branco e prata', c: ['#eef0f7', '#8b93a7'] },
]
/** O nome do par ('' = são as cores da própria pessoa). */
export const nomePaleta = (cores: Escolhas['cores']) => PALETAS.find((p) => p.c.join() === cores?.join())?.n ?? ''

// ---------- a cara de cada clima ----------

export interface CaraClima {
  cores: [string, string]
  /** O traço do ícone (24×24). */
  d: string
  /** A altura das barras (0 a 1) e quanto dura o vaivém delas (s). */
  onda: number[]
  v: number
}
export const CARA_CLIMA: Record<Clima, CaraClima> = {
  animada: {
    cores: ['#ffb020', '#ff5277'], v: 0.42, onda: [0.45, 0.9, 0.6, 1, 0.4, 0.8, 0.55, 1, 0.45, 0.85, 0.6, 0.95, 0.5, 0.75],
    d: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 3v1.8M12 19.2V21M3 12h1.8M19.2 12H21M5.6 5.6l1.3 1.3M17.1 17.1l1.3 1.3M18.4 5.6l-1.3 1.3M6.9 17.1l-1.3 1.3',
  },
  inspiradora: {
    cores: ['#38bdf8', '#6d6bff'], v: 0.95, onda: [0.18, 0.24, 0.28, 0.34, 0.4, 0.46, 0.54, 0.6, 0.68, 0.76, 0.84, 0.9, 0.96, 1],
    d: 'M3 18.5h18M6.5 18.5a5.5 5.5 0 0 1 11 0M12 9V3.8M9.6 6L12 3.6 14.4 6M4.2 12.2l1.5 1M19.8 12.2l-1.5 1',
  },
  emocionante: {
    cores: ['#ff7aa2', '#b45cff'], v: 1.3, onda: [0.2, 0.3, 0.42, 0.56, 0.72, 0.88, 1, 1, 0.88, 0.72, 0.56, 0.42, 0.3, 0.2],
    d: 'M12 19.6C5.6 15 3.6 11.9 3.6 9A4.4 4.4 0 0 1 12 7.4 4.4 4.4 0 0 1 20.4 9c0 2.9-2 6-8.4 10.6z',
  },
  corporativa: {
    cores: ['#22b8dc', '#2f7bff'], v: 0.7, onda: [0.5, 0.8, 0.5, 0.8, 0.5, 0.8, 0.5, 0.8, 0.5, 0.8, 0.5, 0.8, 0.5, 0.8],
    d: 'M4.8 8h14.4A1.8 1.8 0 0 1 21 9.8v7.4a1.8 1.8 0 0 1-1.8 1.8H4.8A1.8 1.8 0 0 1 3 17.2V9.8A1.8 1.8 0 0 1 4.8 8zM9 8V6.6A1.6 1.6 0 0 1 10.6 5h2.8A1.6 1.6 0 0 1 15 6.6V8M3 12.6h18M12 11.6v2',
  },
  calma: {
    cores: ['#34d3a6', '#3b9df0'], v: 2.1, onda: [0.36, 0.46, 0.56, 0.62, 0.64, 0.6, 0.52, 0.42, 0.34, 0.34, 0.4, 0.5, 0.58, 0.62],
    d: 'M19.6 14.4A8.2 8.2 0 0 1 9.6 4.4a8.2 8.2 0 1 0 10 10zM16.2 4.2l.7 1.7 1.7.7-1.7.7-.7 1.7-.7-1.7-1.7-.7 1.7-.7z',
  },
  tecnologia: {
    cores: ['#22d3ee', '#7c5cff'], v: 0.55, onda: [0.3, 0.3, 0.9, 0.9, 0.5, 0.5, 1, 1, 0.35, 0.35, 0.75, 0.75, 0.55, 0.55],
    d: 'M8 6h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM10 10h4v4h-4zM9.5 3v3M14.5 3v3M9.5 18v3M14.5 18v3M3 9.5h3M3 14.5h3M18 9.5h3M18 14.5h3',
  },
  epica: {
    cores: ['#ff8a3c', '#c0265f'], v: 0.8, onda: [1, 0.55, 0.3, 0.2, 1, 0.6, 0.35, 0.22, 1, 0.65, 0.4, 0.25, 1, 0.6],
    d: 'M3 19L9.4 7.4l4 6.8 2.1-3.1L21 19zM7.6 10.7l1.8 1.7 1.7-1.9',
  },
  urbana: {
    cores: ['#a855f7', '#ec4899'], v: 0.5, onda: [1, 0.22, 0.5, 0.22, 0.85, 0.22, 0.5, 0.22, 1, 0.22, 0.5, 0.22, 0.85, 0.22],
    d: 'M2.6 20h18.8M4 20V10.5h4.5M8.5 20V5h6v15M14.5 11.5H20V20M10.6 8.4h1.8M10.6 11.6h1.8M10.6 14.8h1.8M17.2 14.6h.1M17.2 17.2h.1M6.2 13.6h.1M6.2 16.6h.1',
  },
  lofi: {
    cores: ['#f2b277', '#c56a73'], v: 1.5, onda: [0.42, 0.5, 0.36, 0.55, 0.42, 0.48, 0.38, 0.54, 0.44, 0.5, 0.36, 0.52, 0.4, 0.48],
    d: 'M4.8 6h14.4A1.8 1.8 0 0 1 21 7.8v8.4a1.8 1.8 0 0 1-1.8 1.8H4.8A1.8 1.8 0 0 1 3 16.2V7.8A1.8 1.8 0 0 1 4.8 6zM8.5 9.7a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8zM15.5 9.7a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8zM7.8 18l1.4-2.2h5.6l1.4 2.2',
  },
  elegante: {
    cores: ['#e3c27a', '#9a7445'], v: 1.1, onda: [0.5, 0.64, 0.76, 0.84, 0.86, 0.8, 0.7, 0.58, 0.48, 0.42, 0.44, 0.52, 0.64, 0.74],
    d: 'M7 4.6h10l4 5L12 20 3 9.6zM3 9.6h18M9 9.6L12 20l3-10.4M7 4.6l2 5 3-5 3 5 2-5',
  },
  divertida: {
    cores: ['#facc15', '#4ade80'], v: 0.46, onda: [0.3, 0.7, 0.35, 0.9, 0.3, 0.75, 0.4, 1, 0.35, 0.7, 0.3, 0.9, 0.4, 0.75],
    d: 'M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0zM7.8 13.6c.9 1.9 2.3 2.8 4.2 2.8s3.3-.9 4.2-2.8M9 9.4h.1M15 9.4h.1',
  },
  suspense: {
    cores: ['#8f9bc4', '#a5325e'], v: 1.7, onda: [0.18, 0.18, 0.24, 0.18, 0.18, 0.7, 0.2, 0.18, 0.18, 0.24, 0.18, 0.18, 1, 0.24],
    d: 'M2.6 12S6.1 5.6 12 5.6 21.4 12 21.4 12 17.9 18.4 12 18.4 2.6 12 2.6 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  },
}
export const caraClima = (id: string): CaraClima | undefined => CARA_CLIMA[id as Clima]

// ---------- por escrito ----------

const nomeMidia = (id: string) => ESTILOS_MIDIA.find((x) => x.id === id)?.nome ?? ''
const nomeLegenda = (id: string) => ESTILOS_LEG.find((x) => x.id === id)?.n ?? ''
const nomeDe = <T extends string>(xs: { id: T; n: string }[], id: string) => xs.find((x) => x.id === id)?.n ?? ''

/** O que está escolhido numa aba, em poucas palavras ('' = nada: a IA escolhe). */
export function escolhido(aba: AbaEscolha, e: Escolhas): string {
  switch (aba) {
    case 'estilo':
      return tipoVideo(e.tipo)?.n ?? (e.ritmo ? 'Ritmo ' + nomeDe(RITMOS, e.ritmo).toLowerCase() : e.cores ? 'Com as suas cores' : '')
    case 'trilha':
      return e.trilha === NAO ? 'Sem música' : (CLIMAS[e.trilha as Clima]?.n ?? (e.pedido.trim() ? 'Do seu jeito' : ''))
    case 'motions':
      return e.template === NAO ? 'Sem motions' : e.template === MODELO ? 'Como o modelo' : e.template ? resolverKit(e.template).n : ''
    case 'legendas':
      return e.legendas === NAO ? 'Sem legendas' : nomeLegenda(e.legendas) || nomeDe(LUGARES, e.lugar)
    case 'midias':
      return e.midias === NAO ? 'Sem imagens' : nomeMidia(e.midias) || (e.tipoMidia ? (e.tipoMidia === 'video' ? 'Vídeos' : 'Imagens') : '')
    case 'cores':
      return e.cores ? nomePaleta(e.cores) || 'As suas cores' : ''
  }
}
export const escolheuAlgo = (e: Escolhas) => ABAS.some((a) => escolhido(a.id, e) !== '')

/** Uma escolha no recado da pessoa: o ícone da aba e o nome. */
export interface Marca {
  k: IdVidro
  txt: string
}
export function marcasDe(e: Escolhas): Marca[] {
  const t = tipoVideo(e.tipo)
  const out: Marca[] = []
  if (t) out.push({ k: t.k, txt: t.n })
  if (e.ritmo) out.push({ k: 'estilo', txt: 'Ritmo ' + nomeDe(RITMOS, e.ritmo).toLowerCase() })
  if (e.cores) out.push({ k: 'cores', txt: nomePaleta(e.cores) || 'Com as minhas cores' })
  if (e.trilha || e.pedido.trim()) out.push({ k: 'trilha', txt: e.trilha === NAO ? 'Sem música' : [CLIMAS[e.trilha as Clima] && 'Trilha ' + CLIMAS[e.trilha as Clima].n.toLowerCase(), e.pedido.trim()].filter(Boolean).join(': ') })
  if (e.template) out.push({ k: 'motions', txt: e.template === NAO ? 'Sem motions' : e.template === MODELO ? 'Motions com a cara do modelo' : 'Template ' + resolverKit(e.template).n })
  if (e.legendas || e.lugar) out.push({ k: 'legendas', txt: e.legendas === NAO ? 'Sem legendas' : ['Legendas', nomeLegenda(e.legendas) && ': ' + nomeLegenda(e.legendas), e.lugar && ', ' + nomeDe(LUGARES, e.lugar).toLowerCase()].filter(Boolean).join('') })
  if (e.midias || e.tipoMidia) out.push({ k: 'midias', txt: e.midias === NAO ? 'Sem imagens' : [e.tipoMidia === 'video' ? 'Vídeos' : 'Imagens', nomeMidia(e.midias)].filter(Boolean).join(': ') })
  return out
}

/** As escolhas por escrito, para a IA: o tipo com as palavras da pessoa e o resto com os nomes dos campos do plano. */
export function pedidoDasEscolhas(e: Escolhas): string {
  const liga = (campo: string, v: string, mais: string) => (v === NAO ? campo + '.usar: false' : v ? campo + '.usar: true, ' + mais : '')
  const pedido = e.pedido.trim()
  const campos = [
    e.ritmo && 'motions.quanto: ' + e.ritmo + ' (o ritmo do vídeo todo é ' + nomeDe(RITMOS, e.ritmo).toLowerCase() + ')',
    e.cores && 'cor1: ' + e.cores[0] + ', cor2: ' + e.cores[1] + ' (as cores que eu quero)',
    liga('trilha', e.trilha, 'trilha.clima: ' + e.trilha),
    pedido && e.trilha !== NAO && 'trilha.pedido: ' + pedido,
    liga('motions', e.template, e.template === MODELO ? 'motions.do_modelo: true' : 'motions.template: ' + e.template + ', motions.do_modelo: false'),
    liga('legendas', e.legendas, 'legendas.estilo: ' + e.legendas),
    e.lugar && e.legendas !== NAO && 'legendas.lugar: ' + e.lugar,
    liga('midias', e.midias, 'midias.estilo: ' + e.midias),
    e.tipoMidia && e.midias !== NAO && 'midias.tipo: ' + e.tipoMidia,
  ].filter(Boolean)
  return [tipoVideo(e.tipo)?.pede, campos.length && 'Já escolhi, e é para usar exatamente isto no plano:\n- ' + campos.join('\n- ') + '\nO resto você decide.'].filter(Boolean).join('\n')
}

// ---------- a cara que o vídeo vai ter ----------

/** As duas cores do vídeo: as da pessoa ou as do template dos motions. */
export const coresDoVideo = (cores: PlanoEdicao['cores'], kit: FichaKit) => (cores ? parVivo(cores) : coresVivas(kit.cores))

const TAMANHO: Record<PlanoEdicao['legendas']['tam'], number> = { pequena: 85, media: 100, grande: 125 }
/** A altura da legenda (% do quadro): no vídeo em pé, acima dos botões que os aplicativos põem embaixo. */
const alturaLeg = (lugar: PlanoEdicao['legendas']['lugar'], vertical: boolean) => (lugar === 'meio' ? 50 : lugar === 'alto' ? 14 : vertical ? 72 : 86)
/** A legenda como a edição a põe no vídeo: no estilo do plano, com a fonte e as cores do resto. */
export function legendaDoVideo(l: Pick<PlanoEdicao['legendas'], 'estilo' | 'tam' | 'lugar'>, cores: PlanoEdicao['cores'], kit: FichaKit, vertical: boolean): Omit<CfgLeg, 'caixa' | 'linhas'> {
  const [c1, c2] = coresDoVideo(cores, kit)
  return {
    on: true,
    estilo: l.estilo as EstiloLeg,
    x: 50,
    y: alturaLeg(l.lugar, vertical),
    tam: TAMANHO[l.tam],
    fonte: kit.fontes.texto,
    cor: '#ffffff',
    // (a cor de destaque também precisa ser lida em cima do vídeo)
    ac: legivel(cores?.[1] === c2 ? c2 : c1, '#101014', 4.5),
    larg: null,
    peso: null,
  }
}

/** O que a demonstração mostra. */
export interface Visual {
  /** null = sem motions. modelo = um template novo, com a cara do vídeo de referência (aqui, só as cores dele). */
  kit: FichaKit | null
  modelo: boolean
  motions: [TplId, Campos][]
  /** null = sem legendas. */
  legenda: CfgLeg | null
  /** '' = sem música. */
  clima: Clima | ''
  /** O estilo das imagens ('' = sem) e se são vídeos. */
  midia: string
  video: boolean
  ritmo: PlanoEdicao['motions']['quanto']
  cores: PlanoEdicao['cores']
}
/** O que está na demonstração, pelos nomes: a pessoa gosta de um exemplo e sabe o que marcar. */
export const nomesDoVisual = (v: Visual) => [v.clima && CLIMAS[v.clima].n, v.kit && (v.modelo ? 'Como o modelo' : v.kit.n), v.legenda && nomeLegenda(v.legenda.estilo), nomeMidia(v.midia)].filter(Boolean).join(' · ')

const vestidos = new WeakMap<FichaKit, Map<string, FichaKit>>()
/** O template nas cores do vídeo de referência (sempre o mesmo objeto para as mesmas cores: o desenho dele fica guardado). */
function vestir(kit: FichaKit, [a, b]: string[]): FichaKit {
  if (!a) return kit
  const de = vestidos.get(kit) ?? new Map<string, FichaKit>()
  vestidos.set(kit, de)
  const chave = a + b
  const k = de.get(chave) ?? ajustarKit(kit, { cores: coresNoPar(kit.cores, [a, b || kit.cores.destaque2]) })
  de.set(chave, k)
  return k
}

/** O template nas cores da pessoa, como a edição o põe no vídeo. */
export const nasCores = (kit: FichaKit, cores: PlanoEdicao['cores']) => (cores ? vestir(kit, coresDoVideo(cores, kit)) : kit)

/** Pelas escolhas: o que falta vem de um exemplo do tipo (outro a cada volta). doModelo = as cores do vídeo de referência. */
export function visualDasEscolhas(e: Escolhas, vertical: boolean, volta = 0, doModelo: string[] = []): Visual {
  const { exemplos, motions } = tipoVideo(e.tipo) ?? LIVRE
  const x = exemplos[volta % exemplos.length]
  const escolheu = e.template && e.template !== NAO && e.template !== MODELO
  const kit = escolheu ? resolverKit(e.template) : vestir(resolverKit(x.template), doModelo)
  const cores = e.cores ?? (doModelo.length > 1 ? ([doModelo[0], doModelo[1]] as [string, string]) : null)
  const estilo = e.legendas || x.legendas
  return {
    kit: e.template === NAO ? null : kit,
    modelo: e.template === MODELO,
    motions,
    legenda: estilo === NAO ? null : { ...LEG_PADRAO, ...legendaDoVideo({ estilo, tam: vertical && e.tipo === 'redes' ? 'grande' : 'media', lugar: e.lugar || 'baixo' }, cores, kit, vertical) },
    clima: e.trilha === NAO ? '' : ((e.trilha || x.trilha) as Clima),
    midia: e.midias === NAO ? '' : e.midias || x.midias,
    video: e.tipoMidia === 'video',
    ritmo: e.ritmo || x.ritmo,
    cores: e.cores,
  }
}
/** Pelo plano pronto. tipo = o que a pessoa disse que o vídeo é. */
export function visualDoPlano(p: PlanoEdicao, vertical: boolean, tipo = '', doModelo: string[] = []): Visual {
  const kit = p.motions.doModelo ? vestir(resolverKit(p.motions.template), doModelo) : resolverKit(p.motions.template)
  return {
    kit: p.motions.usar ? kit : null,
    modelo: p.motions.doModelo,
    motions: (tipoVideo(tipo) ?? LIVRE).motions,
    legenda: p.legendas.usar ? { ...LEG_PADRAO, ...legendaDoVideo(p.legendas, p.cores, kit, vertical) } : null,
    clima: p.trilha.usar && caraClima(p.trilha.clima) ? (p.trilha.clima as Clima) : '',
    midia: p.midias.usar ? p.midias.estilo : '',
    video: p.midias.tipo === 'video',
    ritmo: p.motions.quanto,
    cores: p.cores,
  }
}
