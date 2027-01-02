// As explicações sem o mascote (o padrão; o Zivo volta em Configurações, Aparência). As cenas das dicas estão no AcoesSem.tsx. Aqui ficam os textos
// que mudam sem ele, as imagens do Upload e dos projetos, que nunca têm o mascote, e como ficam os textos das cenas que servem aos dois
// jeitos (semMascote).
import type { CenaDados, Peca, Ponteiro, Pose } from './cenaDados'
import type { IdDica } from './dicas'

type Em = Peca['em']
type Lugar = [x: number, y: number, w: number, h: number]
type Mais = Partial<Pose>

const peca = (t: Peca['t'], txt: string | undefined, [x, y, w, h]: Lugar, em?: Em, mais?: Mais): Peca => ({ t, txt, de: { x, y, w, h, ...mais }, em })
const foto = (mundo: Pose['mundo'], l: Lugar, em?: Em, mais?: Mais) => peca('foto', undefined, l, em, { mundo, ...mais })
const sinal = (s: Peca['sinal'], l: Lugar, em?: Em, mais?: Mais): Peca => ({ ...peca('sinal', undefined, l, em, mais), sinal: s })
const em = (x: number, y: number): Ponteiro => ({ x, y })

/** O que a dica diz sem o mascote (sem nada aqui, é a fala dele sem o "!"). */
export const FALAS_SEM: Partial<Record<IdDica, string>> = {
  up: 'Arraste o seu vídeo para cá',
  au: 'Melhore a sua voz aqui, com 1 clique',
  ex: 'Assista, exporte e poste o seu vídeo',
  midias: 'Arraste as suas fotos e vídeos até a fala',
  intro: 'Escolha aqui a abertura do seu vídeo',
  motion: 'Insira textos animados na hora da sua fala',
  sons: 'Insira uma música de fundo no seu vídeo',
  play: 'Dê o play aqui e ouça esta fala',
  tesoura: 'Corte a fala inteira aqui. Clique de novo, e ela volta',
  fino: 'Estique ou encurte o começo e o fim desta fala',
  tela: 'Clique e veja o vídeo na tela toda',
  veloc: 'Assista mais rápido ou mais devagar. Não afeta o vídeo, é só para a visualização',
  tudo: 'Responda às perguntas, e a Zivo IA edita tudo',
  modelo: 'Mostre um vídeo de que você gosta, e a Zivo IA copia o estilo',
  decupar: 'Clique, e a Zivo IA acha os erros para você',
  como: 'Clique aqui e veja como esta etapa funciona',
  dicas: 'Já conhece tudo? Desligue as dicas aqui',
  finos: 'Abra aqui e apare as pontas de cada fala',
  lupa: 'Digite uma palavra e veja todas as vezes em que ela foi dita',
  roteiro: 'Mande o roteiro ou só os tópicos, e a Zivo IA diz o que faltou',
  nota: 'Mede o ruído, o eco e o volume: quanto mais perto de 100, melhor está a sua voz',
  umclique: 'Clique uma vez e ouça a diferença',
  vozia: 'Escolha o que limpar, e a Zivo IA separa a sua voz',
  enviar: 'Solte aqui as suas fotos, vídeos e pastas',
  gerar: 'Descreva a imagem que falta, e a Zivo IA cria',
  kits: 'Escolha um estilo e arraste até a fala',
  criar: 'Envie a sua arte, e a Zivo IA faz o seu template',
  moia: 'Clique, e a Zivo IA insere os motions na hora certa',
  zero: 'Arraste as peças e monte o seu motion',
  abreia: 'Envie a sua logo, e a Zivo IA faz a abertura',
  miniatura: 'Escreva o texto da capa, e a Zivo IA faz a arte',
  cortes: 'Diga quantos cortes quer, e a Zivo IA acha os melhores',
  textos: 'Clique, e a Zivo IA escreve o título e a descrição',
  idiomas: 'Escolha os idiomas, e a Zivo IA traduz o vídeo',
  salvo: 'Clique no nome para trocar. O resto fica salvo sozinho',
  novo: 'Clique aqui e comece outro vídeo do zero',
  projetos: 'Abra aqui os vídeos que você já começou',
}

// ---------- as telas vazias: imagens paradas, sempre sem o mascote ----------

/** Upload: o vídeo sai da pasta do computador e é solto no editor. */
export const CENA_ENVIO: CenaDados = {
  quadros: [0],
  mouse: { 0: em(84, 62) },
  pecas: [
    peca('janela', undefined, [1, 8, 49, 84]),
    foto('surf', [6, 30, 19, 26]),
    peca('vaga', undefined, [28, 30, 19, 26]),
    foto('montanha', [6, 61, 19, 24]),
    foto('cozinha', [28, 61, 19, 24]),
    peca('solta', undefined, [57, 8, 42, 84], undefined, { on: true }),
    foto('fala', [61, 24, 34, 48]),
  ],
}
/** Meus projetos: os vídeos editados, guardados. */
export const CENA_PROJETOS: CenaDados = {
  quadros: [0],
  pecas: [
    foto('surf', [1, 42, 42, 48], undefined, { o: 0.55 }),
    foto('montanha', [57, 42, 42, 48], undefined, { o: 0.55 }),
    foto('cozinha', [22, 30, 56, 66]),
    sinal('certo', [71, 21, 12, 21.3], undefined, { on: true }),
  ],
}

// ---------- as cenas que servem aos dois jeitos ----------

const TROCA: Record<string, string> = {
  'Oi, gente! Eu sou o Zivo': 'Oi, pessoal, tudo bem?',
  'Oi, gente!': 'Oi, pessoal',
  'No sábado eu fui surfar': 'No sábado fui à praia',
  'No sábado fui surfar!': 'No sábado fui à praia',
  'Fui surfar!': 'Fui à praia',
  Surfar: 'Praia',
  'Bora surfar!': 'Boa viagem',
  Bora: 'Boa',
  'surfar!': 'viagem',
  'Bora postar!': 'Pode postar',
  'Bora jogar?': 'Vamos começar',
  'Ficou lindo!': 'Ficou ótimo',
  'Zivo surfando': 'Praia',
  'Zivo jogando': 'Jogo',
  'Zivo no show': 'Show',
  'Canal do Zivo': 'Meu canal',
  ZIVO: 'MARCA',
  'UAU!': 'Olha só',
  'Zivo, surfista': 'Ana, designer',
  '“Caí 20 vezes”': '“Errei 20 vezes”',
  levantei: 'aprendi',
  'Zivo Foguetes': 'Sua empresa',
  '120 voos': '120 obras',
  'Hoje: ondas': 'Hoje: marés',
  'Escolhe pra mim?': 'Qual combina?',
  // (o que o Zivo fala em "Como funciona")
  'Arraste o seu vídeo pra cá!': 'Arraste o seu vídeo para cá',
  'Clique em Decupar, e eu acho os erros!': 'Clique em Decupar, e a Zivo IA acha os erros',
  'Escolha a música ou me peça uma!': 'Escolha a música ou crie uma com Zivo IA',
}
/** O mesmo texto, sem o Zivo e sem o tom de personagem. */
export const semMascote = (txt: string) => TROCA[txt] ?? txt.replace(/!$/, '')
