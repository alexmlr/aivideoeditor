// Funções de IA: tarefas prontas que a IA faz do começo ao fim. Cada etapa abre o painel só com as dela
// (abrirPainelIA): Minhas mídias (inserir as suas, gerar com o Higgsfield, banco de mídias), Motion graphics (números
// e zoom de ênfase), Tratamento de Áudio (trilha e efeitos) e Finalização (para publicar). Ligadas: Minhas mídias,
// Motion graphics e Gerar com IA; as outras têm as opções guardadas e o "em breve" (as chamadas pagas ficam nas Edge
// Functions, nunca no navegador).
import { create } from 'zustand'
import { abrirInsIA, fecharInsIA } from './insercaoIA'

export type IdSkill = 'minhas' | 'motion' | 'banco' | 'gerar' | 'trilha' | 'sfx' | 'zoom' | 'legendas' | 'numeros' | 'reels' | 'titulos' | 'traducao'

export type Opcao =
  | { tipo: 'chips'; id: string; rotulo: string; itens: string[]; padrao: string | string[]; varios?: boolean; dica?: string }
  | { tipo: 'faixa'; id: string; rotulo: string; min: number; max: number; passo?: number; padrao: number; un: string; dica?: string }
  | { tipo: 'liga'; id: string; rotulo: string; padrao: boolean; dica?: string }
  | { tipo: 'estilos'; id: string; rotulo: string; itens: { nome: string; ex: string }[]; padrao: string }

export interface Skill {
  id: IdSkill
  nome: string
  /** Uma linha, na lista. */
  curta: string
  /** O que ela faz, no detalhe. */
  desc: string
  grupo: string
  /** 'ia' chama a API (roxo); 'local' roda no navegador (verde, sem custo). */
  tipo: 'ia' | 'local'
  /** Custo aproximado por vídeo, enquanto não há estimativa real. */
  custo: 'grátis' | 'baixo' | 'médio' | 'alto'
  /** Os passos, em três frases curtas. */
  passos: [string, string, string]
  /** Já ligada à API. */
  pronta?: boolean
  opcoes: Opcao[]
}

export const GRUPOS = ['Mídias e motion', 'Som', 'Ritmo e texto', 'Para publicar']

export const SKILLS: Skill[] = [
  {
    id: 'minhas',
    nome: 'Minhas mídias',
    curta: 'Suas mídias no momento certo',
    desc: 'Escolha as mídias que você enviou e a IA coloca cada uma no melhor momento das falas.',
    grupo: 'Mídias e motion',
    tipo: 'ia',
    custo: 'baixo',
    passos: ['Você escolhe as mídias', 'A IA vê cada uma e lê as falas', 'Cada mídia entra no momento certo'],
    pronta: true,
    opcoes: [],
  },
  {
    id: 'banco',
    nome: 'Banco de mídias',
    curta: 'Busca no Magnific e no Pixabay',
    desc: 'Para cada trecho, a IA decide o que mostrar, busca imagens e vídeos nos bancos e encaixa nas camadas.',
    grupo: 'Mídias e motion',
    tipo: 'ia',
    custo: 'médio',
    passos: ['A IA lê as falas e pensa no que mostrar', 'Busca as melhores mídias nos bancos', 'Encaixa na linha do tempo'],
    opcoes: [
      { tipo: 'chips', id: 'fonte', rotulo: 'Bancos', itens: ['Magnific', 'Pixabay'], padrao: ['Magnific', 'Pixabay'], varios: true },
      { tipo: 'chips', id: 'midia', rotulo: 'Tipo de mídia', itens: ['Vídeos', 'Imagens', 'Os dois'], padrao: 'Os dois' },
      { tipo: 'chips', id: 'estilo', rotulo: 'Estilo', itens: ['Realista', 'Cinematográfico', 'Ilustração', 'Minimalista', '3D'], padrao: 'Realista' },
      { tipo: 'faixa', id: 'qtd', rotulo: 'Quantidade', min: 1, max: 8, padrao: 3, un: 'por minuto', dica: 'Quantas mídias entram a cada minuto de vídeo' },
      { tipo: 'faixa', id: 'dur', rotulo: 'Tempo de cada mídia', min: 2, max: 8, padrao: 4, un: 's' },
      { tipo: 'chips', id: 'onde', rotulo: 'Onde', itens: ['O vídeo todo', 'Só onde não tem mídia'], padrao: 'Só onde não tem mídia' },
      { tipo: 'liga', id: 'rostos', rotulo: 'Evitar rostos e marcas', padrao: true, dica: 'Menos risco de direito de imagem' },
    ],
  },
  {
    id: 'gerar',
    nome: 'Gerar com IA',
    curta: 'Cria a imagem do trecho',
    desc: 'O Higgsfield cria a imagem ou um vídeo curto: você descreve a cena, ou a IA escolhe as falas sem mídia e escreve a cena de cada uma.',
    grupo: 'Mídias e motion',
    tipo: 'ia',
    custo: 'médio',
    passos: ['Você descreve, ou a IA escreve a cena', 'O Higgsfield gera com o motor escolhido', 'Entra em Minhas mídias (ou já na linha do tempo)'],
    pronta: true,
    opcoes: [
      { tipo: 'chips', id: 'tipo', rotulo: 'Gerar', itens: ['Imagem', 'Vídeo curto'], padrao: 'Imagem' },
      { tipo: 'chips', id: 'estilo', rotulo: 'Estilo', itens: ['Foto realista', 'Ilustração', '3D', 'Minimalista', 'Aquarela'], padrao: 'Foto realista' },
      { tipo: 'faixa', id: 'qtd', rotulo: 'Quantidade', min: 1, max: 12, padrao: 4, un: 'mídias' },
      { tipo: 'liga', id: 'vazios', rotulo: 'Só nos trechos sem mídia', padrao: true },
    ],
  },
  {
    id: 'motion',
    nome: 'Motion graphics',
    curta: 'Títulos e textos animados',
    desc: 'A IA cria os motions das palavras que você marcou no roteiro. Sem nada marcado, ela lê o roteiro inteiro e escolhe onde entram.',
    grupo: 'Mídias e motion',
    tipo: 'ia',
    custo: 'baixo',
    passos: ['Marque palavras no roteiro (opcional)', 'A IA escolhe o template e escreve os textos', 'Os motions entram na faixa de motion'],
    pronta: true,
    opcoes: [],
  },
  {
    id: 'trilha',
    nome: 'Trilha sonora',
    curta: 'Música no clima do vídeo',
    desc: 'Escolhe uma música pelo clima do vídeo, corta no tamanho certo e abaixa o volume dela quando há voz.',
    grupo: 'Som',
    tipo: 'ia',
    custo: 'baixo',
    passos: ['A IA entende o clima do vídeo', 'Busca a música no banco', 'Ajusta o tamanho e o volume'],
    opcoes: [
      { tipo: 'chips', id: 'clima', rotulo: 'Clima', itens: ['Automático', 'Inspirador', 'Corporativo', 'Calmo', 'Energético', 'Emocional', 'Tecnologia'], padrao: 'Automático' },
      { tipo: 'chips', id: 'fonte', rotulo: 'Banco', itens: ['Magnific', 'Pixabay'], padrao: ['Magnific'], varios: true },
      { tipo: 'faixa', id: 'vol', rotulo: 'Volume sob a voz', min: -30, max: -6, padrao: -18, un: 'dB' },
      { tipo: 'liga', id: 'duck', rotulo: 'Abaixar a música quando há voz', padrao: true },
      { tipo: 'liga', id: 'fim', rotulo: 'Terminar junto com o vídeo', padrao: true },
    ],
  },
  {
    id: 'sfx',
    nome: 'Efeitos sonoros',
    curta: 'Whoosh, pop e ambiente',
    desc: 'Coloca efeitos sonoros discretos nas transições, nos textos que entram e no ambiente das mídias.',
    grupo: 'Som',
    tipo: 'ia',
    custo: 'baixo',
    passos: ['A IA acha as transições e os textos', 'Escolhe o efeito de cada um', 'Mixa no volume certo'],
    opcoes: [
      { tipo: 'liga', id: 'whoosh', rotulo: 'Whoosh nas transições', padrao: true },
      { tipo: 'liga', id: 'pop', rotulo: 'Pop quando entra um texto', padrao: true },
      { tipo: 'liga', id: 'amb', rotulo: 'Som ambiente nas mídias', padrao: false, dica: 'Ex.: trânsito numa imagem de rua' },
      { tipo: 'chips', id: 'int', rotulo: 'Intensidade', itens: ['Sutil', 'Médio', 'Forte'], padrao: 'Sutil' },
    ],
  },
  {
    id: 'zoom',
    nome: 'Zoom de ênfase',
    curta: 'Aproxima nas frases fortes',
    desc: 'A câmera se aproxima nas frases mais fortes, como nos Reels, para dar ritmo à fala.',
    grupo: 'Ritmo e texto',
    tipo: 'ia',
    custo: 'baixo',
    passos: ['A IA acha as frases de ênfase', 'Marca o começo de cada uma', 'Aplica o zoom no enquadramento'],
    opcoes: [
      { tipo: 'chips', id: 'int', rotulo: 'Intensidade', itens: ['Leve (105%)', 'Médio (110%)', 'Forte (120%)'], padrao: 'Médio (110%)' },
      { tipo: 'faixa', id: 'freq', rotulo: 'Frequência', min: 1, max: 6, padrao: 2, un: 'por minuto' },
      { tipo: 'chips', id: 'mov', rotulo: 'Movimento', itens: ['Suave', 'Corte seco'], padrao: 'Suave' },
    ],
  },
  {
    id: 'legendas',
    nome: 'Legendas animadas',
    curta: 'Palavra por palavra',
    desc: 'Legenda que acompanha a fala palavra por palavra, com a palavra dita em destaque. Usa a transcrição que já existe.',
    grupo: 'Ritmo e texto',
    tipo: 'local',
    custo: 'grátis',
    passos: ['Usa a transcrição do vídeo', 'Quebra em blocos curtos', 'Anima cada palavra no tempo'],
    opcoes: [
      {
        tipo: 'estilos',
        id: 'estilo',
        rotulo: 'Estilo',
        itens: [
          { nome: 'Clássica', ex: 'classica' },
          { nome: 'Palavra em destaque', ex: 'destaque' },
          { nome: 'Caixa', ex: 'caixa' },
          { nome: 'Karaokê', ex: 'karaoke' },
        ],
        padrao: 'Palavra em destaque',
      },
      { tipo: 'chips', id: 'pos', rotulo: 'Posição', itens: ['Embaixo', 'No meio'], padrao: 'Embaixo' },
      { tipo: 'faixa', id: 'pal', rotulo: 'Palavras por vez', min: 1, max: 6, padrao: 3, un: 'palavras' },
      { tipo: 'liga', id: 'caixa', rotulo: 'Tudo em maiúsculas', padrao: false },
    ],
  },
  {
    id: 'numeros',
    nome: 'Números em destaque',
    curta: 'Dados viram motion',
    desc: 'Quando a fala cita um dado ("cresceu 30%"), cria um motion com o número na tela.',
    grupo: 'Mídias e motion',
    tipo: 'ia',
    custo: 'baixo',
    passos: ['A IA acha os números e dados', 'Escolhe o motion de cada um', 'Coloca na faixa de motions'],
    opcoes: [
      { tipo: 'liga', id: 'num', rotulo: 'Números e porcentagens', padrao: true },
      { tipo: 'liga', id: 'frases', rotulo: 'Frases-chave', padrao: false, dica: 'Também destaca frases curtas de impacto' },
      { tipo: 'chips', id: 'estilo', rotulo: 'Estilo', itens: ['Contador', 'Cartão', 'Barra'], padrao: 'Contador' },
    ],
  },
  {
    id: 'reels',
    nome: 'Reels e Shorts',
    curta: 'Os melhores trechos em 9:16',
    desc: 'Acha os trechos com gancho forte e monta versões curtas em 9:16, prontas para as redes.',
    grupo: 'Para publicar',
    tipo: 'ia',
    custo: 'médio',
    passos: ['A IA acha os ganchos mais fortes', 'Monta cada corte com começo e fim', 'Enquadra em 9:16'],
    opcoes: [
      { tipo: 'chips', id: 'qtd', rotulo: 'Quantos cortes', itens: ['3', '5', '8'], padrao: '3' },
      { tipo: 'chips', id: 'dur', rotulo: 'Duração', itens: ['15 a 30 s', '30 a 60 s', 'Até 90 s'], padrao: '30 a 60 s' },
      { tipo: 'chips', id: 'enq', rotulo: 'Enquadramento', itens: ['Seguir o rosto', 'Centro'], padrao: 'Seguir o rosto' },
      { tipo: 'liga', id: 'leg', rotulo: 'Legendas animadas nos cortes', padrao: true },
    ],
  },
  {
    id: 'titulos',
    nome: 'Títulos e capítulos',
    curta: 'Título, descrição e tags',
    desc: 'Escreve título, descrição, capítulos com tempo e tags a partir do que foi falado.',
    grupo: 'Para publicar',
    tipo: 'ia',
    custo: 'baixo',
    passos: ['A IA lê a transcrição', 'Escreve as opções de texto', 'Você copia o que gostar'],
    opcoes: [
      { tipo: 'chips', id: 'itens', rotulo: 'Gerar', itens: ['Título', 'Descrição', 'Capítulos', 'Tags'], padrao: ['Título', 'Descrição', 'Capítulos', 'Tags'], varios: true },
      { tipo: 'chips', id: 'rede', rotulo: 'Para', itens: ['YouTube', 'Instagram', 'TikTok', 'LinkedIn'], padrao: 'YouTube' },
      { tipo: 'chips', id: 'tom', rotulo: 'Tom', itens: ['Informativo', 'Chamativo', 'Descontraído'], padrao: 'Informativo' },
    ],
  },
  {
    id: 'traducao',
    nome: 'Tradução e dublagem',
    curta: 'Outro idioma, com a sua voz',
    desc: 'Traduz as falas para legenda em outro idioma ou dubla com a sua própria voz.',
    grupo: 'Para publicar',
    tipo: 'ia',
    custo: 'alto',
    passos: ['A IA traduz as falas', 'Ajusta o tempo de cada frase', 'Gera a legenda ou a dublagem'],
    opcoes: [
      { tipo: 'chips', id: 'lang', rotulo: 'Idioma', itens: ['Inglês', 'Espanhol', 'Francês', 'Italiano', 'Alemão'], padrao: 'Inglês' },
      { tipo: 'chips', id: 'saida', rotulo: 'Saída', itens: ['Só legenda', 'Dublagem com a sua voz'], padrao: 'Só legenda' },
    ],
  },
]

export const skillPorId = (id: IdSkill) => SKILLS.find((s) => s.id === id)!

type Valor = string | string[] | number | boolean

/** O painel aberto (as skills de uma etapa), a skill escolhida e as opções que o usuário mexeu (ficam enquanto o app está aberto). */
export const useSkills = create<{
  aberto: { ids: IdSkill[]; titulo: string; sub: string } | null
  atual: IdSkill
  valores: Partial<Record<IdSkill, Record<string, Valor>>>
}>(() => ({ aberto: null, atual: 'minhas', valores: {} }))

/** Abre o painel com as skills da etapa (a primeira escolhida, ou `atual`). Com "Minhas mídias", entra na escolha das mídias. */
export function abrirPainelIA(ids: IdSkill[], titulo: string, sub: string, atual: IdSkill = ids[0]) {
  if (ids.includes('minhas')) abrirInsIA()
  useSkills.setState({ aberto: { ids, titulo, sub }, atual })
}
export function fecharPainelIA() {
  fecharInsIA()
  useSkills.setState({ aberto: null })
}

export function valorOpcao(s: Skill, o: Opcao): Valor {
  const v = useSkills.getState().valores[s.id]?.[o.id]
  return v ?? o.padrao
}
export function mudarOpcao(s: IdSkill, id: string, v: Valor) {
  const { valores } = useSkills.getState()
  useSkills.setState({ valores: { ...valores, [s]: { ...valores[s], [id]: v } } })
}
