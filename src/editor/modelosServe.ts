// Para que serve cada modelo de abertura e de encerramento. É por aqui que a busca da galeria os acha pelo assunto ("receita", "jogo"), e é
// isto que a Zivo IA lê para escolher um.
import type { LadoVinheta } from '../core/vinheta'
import type { Modelo } from './vinhetaBase'
import { MODELOS } from './vinhetaDesenho'

export const SERVE: Record<string, string> = {
  // modernas
  aurora: 'quase todo assunto, com calma e ar moderno',
  vidro: 'aula, negócios, bem-estar, estilo de vida',
  cortina: 'empresa, aula, apresentação, treinamento',
  liquido: 'beleza, música, moda, criatividade',
  formas: 'design, educação, crianças, ideias criativas',
  bento: 'aplicativo, produto digital, comparação, novidades',
  minima: 'marca pessoal, arquitetura, reflexão, vídeo calmo',
  // cinema
  cinema: 'documentário, história de vida, entrevista, filme',
  trailer: 'lançamento, estreia, desafio, motivação',
  super8: 'família, lembranças, casamento, viagem, receita de família',
  espaco: 'ciência, futuro, curiosidades, o universo',
  suspense: 'mistério, crime real, terror, investigação',
  streaming: 'série, episódio, crítica de filme, entretenimento',
  // letras
  cinetica: 'treino, vendas, motivação, muita energia. Pede título de 2 a 5 palavras curtas',
  digita: 'tecnologia, tutorial, inteligência artificial. Fica melhor com um título em forma de pergunta ou de pedido',
  contagem: 'listas, desafios, estreias, contagem regressiva',
  elastica: 'música, moda, esporte, vídeo animado. Pede título curto',
  eco: 'música, dança, moda, criatividade',
  cartaz: 'design, arte, cultura, opinião',
  grifo: 'aula, estudo, leitura, resumo, opinião',
  painel: 'viagem, programação, agenda, novidades da semana',
  // papel
  rasgado: 'bastidores, opinião, moda de rua, humor',
  recortes: 'humor, fofoca, curiosidades, colagem',
  camadas: 'natureza, histórias, crianças, artesanato',
  lousa: 'aula, matemática, receita, dica do dia, café',
  grafite: 'cultura de rua, música urbana, skate, esporte, arte',
  zine: 'banda, cultura independente, opinião, arte',
  // retrô
  vhs: 'nostalgia, anos 90, bastidores, humor',
  anos80: 'música, festa, jogos antigos, tecnologia de antigamente',
  anos70: 'música, cozinha, café, moda, lembranças',
  cromado: 'moda, beleza, música pop, futuro',
  pixel: 'jogos, gameplay, desafio, programação, humor',
  gibi: 'humor, reação, curiosidades, jogos, cultura pop',
  // tech
  neon: 'noite, música, jogos, entretenimento',
  glitch: 'tecnologia, jogos, alerta, bastidores',
  hud: 'tecnologia, ficção científica, jogos, dados, segurança',
  codigo: 'programação, software, tutorial, tecnologia',
  rede: 'inteligência artificial, redes, ciência, empresas de tecnologia',
  arena: 'esporte, futebol, campeonato, treino, jogos, desafio',
  // temas
  marca: 'empresa ou canal que já tem um logo',
  podcast: 'podcast, entrevista, conversa, rádio',
  noticia: 'notícias, atualidades, política, resumo da semana',
  viagem: 'viagem, turismo, vlog, intercâmbio',
  negocios: 'finanças, vendas, marketing, resultados',
  adesivos: 'Reels, Shorts e TikTok, dicas rápidas, humor',
  // encerramento
  inscreva: 'pedir para se inscrever, seguir ou curtir',
  proximo: 'vídeo no YouTube, que põe os outros vídeos e o canal por cima dele',
  obrigado: 'agradecer e mostrar as redes',
  marcafim: 'empresa ou canal que já tem um logo',
}
/** Uma linha sobre o modelo, para a IA: o nome, o que se vê e para que serve. */
export const descreve = (m: Pick<Modelo, 'id' | 'n' | 'dica'>): string => m.n + '. ' + m.dica + '. Bom para: ' + SERVE[m.id]
/** O que cada texto quer dizer nos do encerramento, para a IA escrevê-los nas ideias. */
const TEXTOS: Record<string, string> = {
  inscreva: 'O título é o convite para se inscrever ou seguir, ligado ao assunto.',
  proximo: 'O título chama para o próximo vídeo, sem dizer qual é.',
  obrigado: 'No "sub" cabe o @ do criador, se ele contou qual é.',
}
/** Os modelos das ideias de abertura: vão por escrito no pedido, e modelo novo não pede outra versão da função. Os que precisam do logo da
 *  pessoa ficam de fora: a IA não tem de onde tirá-lo. */
export const modelosPorEscrito = (lado: LadoVinheta): Record<string, string> =>
  Object.fromEntries(MODELOS.filter((m) => m.lado === lado && !m.id.startsWith('marca')).map((m) => [m.id, descreve(m) + '.' + (TEXTOS[m.id] ? ' ' + TEXTOS[m.id] : '')]))
