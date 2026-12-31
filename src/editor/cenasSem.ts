// As explicações sem o mascote (o padrão; o Zivo volta em Configurações, Aparência). As cenas das dicas estão no AcoesSem.tsx. Aqui ficam os textos
// que mudam sem ele, as animações do Upload e dos projetos, que nunca têm o mascote, e como ficam os textos das cenas que servem aos dois
// jeitos (semMascote).
import type { CenaDados, Peca, Ponteiro, Pose } from './cenaDados'
import type { IdDica } from './dicas'

type Em = Peca['em']
type Lugar = [x: number, y: number, w: number, h: number]
type Mais = Partial<Pose>

const peca = (t: Peca['t'], txt: string | undefined, [x, y, w, h]: Lugar, em?: Em, mais?: Mais): Peca => ({ t, txt, de: { x, y, w, h, ...mais }, em })
const foto = (mundo: Pose['mundo'], l: Lugar, em?: Em, mais?: Mais) => peca('foto', undefined, l, em, { mundo, ...mais })
const painel = (l: Lugar, em?: Em, mais?: Mais) => peca('painel', undefined, l, em, mais)
const sinal = (s: Peca['sinal'], l: Lugar, em?: Em, mais?: Mais): Peca => ({ ...peca('sinal', undefined, l, em, mais), sinal: s })
/** Escondida até o quadro q (e pequena, para entrar crescendo). */
const NADA = { o: 0, s: 0.6 }
const surge = (q: number, mais?: Mais): Em => ({ [q]: { o: 1, s: 1, ...mais } })
const clica = (x: number, y: number): Ponteiro => ({ x, y, clica: true })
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
  tudo: 'Responda às perguntas, e a Zivo IA edita tudo',
  modelo: 'Mostre um vídeo de que você gosta, e a Zivo IA copia o estilo',
  decupar: 'Clique, e a Zivo IA acha os erros para você',
  como: 'Clique aqui e veja como esta etapa funciona',
  dicas: 'Já conhece tudo? Desligue as dicas aqui',
  finos: 'Abra aqui e apare as pontas de cada fala',
  roteiro: 'Cole o seu roteiro aqui, e a Zivo IA confere a fala',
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

// ---------- as telas vazias: sempre sem o mascote ----------

/** Upload: procurar nas pastas do computador e arrastar o vídeo para o editor. */
export const CENA_ENVIO: CenaDados = {
  quadros: [0, 0, 0, 0, 0, 0],
  mouse: { 0: em(30, 74), 1: clica(13.5, 48), 2: clica(35, 40), 3: em(76, 48), 4: em(82, 80) },
  pecas: [
    peca('janela', undefined, [1, 8, 49, 84]),
    ...['Vídeos', 'Fotos', 'Músicas'].map((t, i) => peca('pasta', t, [[6, 20.5, 35][i], 30, 11, 34], { 1: i === 0 ? { on: true } : {}, 2: { o: 0, s: 0.8 }, 5: { o: 0 } }, { s: 1 })),
    foto('surf', [6, 30, 19, 26], surge(2), NADA),
    foto('fala', [28, 30, 19, 26], surge(2), NADA),
    foto('montanha', [6, 61, 19, 24], surge(2), NADA),
    foto('cozinha', [28, 61, 19, 24], surge(2), NADA),
    peca('solta', undefined, [57, 8, 42, 84], { 3: { on: true }, 5: { on: false } }),
    foto('fala', [28, 30, 19, 26], { 2: { o: 1 }, 3: { x: 62, y: 22, w: 32, h: 47 }, 5: { o: 1 } }, { o: 0 }),
    sinal('certo', [73.5, 62, 9, 18], { 4: { o: 1, s: 1, on: true } }, NADA),
  ],
}
/** Meus projetos: cada vídeo editado fica guardado sozinho, um ao lado do outro. */
const FEITOS = ['surf', 'cozinha', 'montanha'] as const
export const CENA_PROJETOS: CenaDados = {
  quadros: [0, 0, 0, 0, 0, 0, 0],
  pecas: [
    ...FEITOS.map((_, i) => peca('vaga', undefined, [8 + i * 29.5, 69, 25, 28])),
    painel([27, 1, 46, 58]),
    ...FEITOS.flatMap((m, i): Peca[] => {
      const q = i * 2
      const lugar = { x: 8 + i * 29.5, y: 69, w: 25, h: 28 }
      return [foto(m, [29.5, 4, 41, 44], { [q]: { o: 1 }, [q + 2]: { ...lugar, o: 1 } }, { o: 0 }), sinal('certo', [lugar.x + 21.5, 64, 6, 10.7], { [q + 2]: { o: 1, s: 1, on: true } }, NADA)]
    }),
    peca('enche', undefined, [31, 51.5, 38, 3.6], { 0: { v: 30 }, 1: { v: 100 }, 2: { v: 30 }, 3: { v: 100 }, 4: { v: 30 }, 5: { v: 100 }, 6: { v: 0 } }, { v: 0 }),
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
