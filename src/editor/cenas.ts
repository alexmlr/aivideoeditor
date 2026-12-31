// "Como funciona": o que cada etapa (e cada aba da etapa das mídias) faz, em três passos, e a cena que mostra os três. As das
// perguntas de "Editar o vídeo todo com Zivo IA" estão no exemplos.ts. Mudou o nome de um botão ou o jeito de fazer: mude aqui também.
import type { AbaMeio } from './abaMeio'
import type { CenaDados, Peca, Pose } from './cenaDados'
import type { Etapa } from './etapas'

const MOTION = 'var(--cor-motion)'
const ABRE = 'var(--cor-abre)'
const MIDIA = 'var(--accent)'
const TRILHA = 'var(--cor-trilha)'
const VIDEO = '#6f86b8'

/** As camadas da linha do tempo: a altura de cada uma. */
const L1 = 65
const L2 = 73.5
const L3 = 82
const L4 = 90.5
const barra = (cl: string, x: number, y: number, w: number, em?: Peca['em'], mais?: Partial<Pose>): Peca => ({ t: 'barra', de: { x, y, w, h: 6.8, cl, ...mais }, em })
const PREV = { x: 3, y: 5, w: 45, h: 53 }
const LADO = { x: 51, y: 5, w: 46, h: 53 }
const previa: Peca = { t: 'pessoa', de: PREV }
const lado: Peca = { t: 'painel', de: LADO }
const fala = (n: number, txt: string, em?: Peca['em']): Peca => ({ t: 'fala', txt, de: { x: 54, y: 9.5 + n * 11.6, w: 40, h: 9 }, em })
/** O que o Zivo diz na prévia, ao lado da cabeça dele. */
const balao = (txt: string, em?: Peca['em'], mais?: Partial<Pose>): Peca => ({ t: 'balao', txt, de: { x: 31, y: 8, w: 19, h: 13, ...mais }, em })
const rotulo = (txt: string, x: number, y: number, em?: Peca['em']): Peca => ({ t: 'rotulo', txt, de: { x, y, w: 40, h: 7 }, em })

export interface Como {
  /** Em uma frase, para que serve. Aparece também embaixo do título da tela. */
  faz: string
  /** O que o Zivo fala em cada passo: a ação, começando pelo verbo. */
  falas: [string, string, string]
  passos: [string, string][]
  cena: CenaDados
}
export type IdComo = Exclude<Etapa, 'ed' | 'mo'> | AbaMeio

// (uma história só: o Zivo grava como foi o fim de semana dele, e cada etapa mostra o que acontece com o vídeo)
export const COMO: Record<IdComo, Como> = {
  up: {
    faz: 'Aqui entra o vídeo como saiu da câmera. A Zivo IA escuta a fala e marca o que cortar.',
    falas: ['Arraste o seu vídeo pra cá!', 'Acerte o quadro: posição, zoom e giro!', 'Clique em Decupar, e eu acho os erros!'],
    passos: [
      ['Envie o vídeo bruto', 'Arraste o arquivo para cá ou clique para escolher. Ele fica no seu computador: só o áudio vai para a transcrição.'],
      ['Acerte o quadro, se precisar', 'Um clique no vídeo abre o enquadramento: posição, zoom e giro.'],
      ['Clique em Decupar com Zivo IA', 'Ela escreve o que você disse e marca os erros, as repetições e as pausas.'],
    ],
    cena: {
      quadros: [0, 0, 1, 1, 2, 2],
      mouse: { 0: { x: 86, y: 22 }, 1: { x: 51.5, y: 64 }, 2: { x: 60, y: 44, clica: true }, 3: { x: 79, y: 70 }, 4: { x: 55, y: 88, clica: true }, 5: { x: 60, y: 92 } },
      pecas: [
        { t: 'foto', de: { x: 5, y: 5, w: 90, h: 72, mundo: 'naveLivre' }, em: { 2: { o: 0 } } },
        { t: 'pessoa', de: { x: 20, y: 8, w: 60, h: 66, o: 0 }, em: { 2: { o: 1 }, 3: { s: 1.28 }, 5: { ...PREV, h: 66 } } },
        { t: 'anel', de: { x: 20, y: 8, w: 60, h: 66, o: 0 }, em: { 2: { o: 1 }, 4: { o: 0 } } },
        { t: 'arquivo', txt: 'MP4', de: { x: 80, y: 7, w: 11, h: 22 }, em: { 1: { x: 44.5, y: 50 }, 2: { y: 34, s: 0.4, o: 0 } } },
        ...['Oi, gente! Eu sou o Zivo', 'Hoje eu... é... hum...', 'No sábado eu fui surfar', 'No sábado eu... opa', 'E depois fiz panquecas!'].map(
          (txt, n): Peca => ({ ...fala(n, txt, { 5: { o: 1, on: n === 1 || n === 3 } }), de: { x: 51, y: 9 + n * 12.6, w: 46, h: 10, o: 0 } }),
        ),
        { t: 'botao', ia: true, txt: 'Decupar com Zivo IA', de: { x: 28, y: 81, w: 44, h: 13, o: 0.35 }, em: { 2: { o: 1 }, 4: { on: true } } },
      ],
    },
  },
  cut: {
    faz: 'Aqui você confere o que a Zivo IA cortou. Cortar no texto corta no vídeo.',
    falas: ['Dê o play e ouça cada fala!', 'Corte aqui os erros e as repetições!', 'Acerte o corte, frame a frame!'],
    passos: [
      ['Ouça cada fala', 'O roteiro é o seu vídeo em texto. O play de um bloco toca só ele, ou dali até o fim: você escolhe em cima.'],
      ['Corte ou traga de volta', 'A tesoura corta o bloco inteiro; um clique numa palavra corta só ela. O arquivo original não muda.'],
      ['Acerte o começo e o fim', 'O lápis põe ou tira frames antes e depois da fala, até o corte ficar natural.'],
    ],
    cena: {
      quadros: [0, 0, 1, 1, 2, 2],
      mouse: { 0: { x: 57, y: 16, clica: true }, 2: { x: 92, y: 38, clica: true }, 4: { x: 32, y: 84, clica: true }, 5: { x: 40, y: 84 } },
      pecas: [
        previa,
        balao('Oi, gente!', { 0: { o: 1 }, 2: { txt: 'Hoje eu... é...' }, 3: { o: 0 }, 5: { o: 1, txt: 'Fui surfar!' } }, { o: 0 }),
        lado,
        ...['Oi, gente! Eu sou o Zivo', 'No sábado eu fui surfar', 'Hoje eu... é... hum...', 'E depois fiz panquecas!'].map((txt, n): Peca => {
          const f = fala(n, txt, n === 0 ? { 0: { v: 1 }, 1: { v: 100 }, 2: { v: 0 } } : n === 2 ? { 2: { on: true } } : undefined)
          return { ...f, de: { ...f.de, w: 34 } }
        }),
        ...[0, 1, 2, 3].map((n): Peca => ({ t: 'sinal', sinal: 'corta', de: { x: 89.5, y: 9.9 + n * 11.6, w: 4.6, h: 8.2, cl: 'var(--cut)' }, em: n === 2 ? { 2: { on: true } } : undefined })),
        rotulo('Na linha do tempo, o corte acontece junto', 3, 67),
        barra(VIDEO, 3, 78, 28, { 0: { on: true }, 2: { on: false }, 4: { on: true }, 5: { w: 36 } }, { h: 13, txt: 'Oi, gente!' }),
        barra(VIDEO, 32, 78, 20, { 5: { x: 40 } }, { h: 13, txt: 'Surfar' }),
        barra(VIDEO, 53, 78, 18, { 2: { on: true, cl: 'var(--cut)' }, 3: { w: 0, o: 0 } }, { h: 13, txt: 'é... hum...' }),
        barra(VIDEO, 72, 78, 25, { 3: { x: 53 }, 5: { x: 61 } }, { h: 13, txt: 'Panquecas' }),
      ],
    },
  },
  au: {
    faz: 'Aqui a sua voz fica limpa, no volume certo e gostosa de ouvir.',
    falas: ['Clique aqui e melhore a sua voz!', 'Mude os controles enquanto ouve!', 'Compare o antes e o depois!'],
    passos: [
      ['Melhore com 1 clique', 'O editor mede a sua gravação e ajusta sozinho, sem gastar créditos.'],
      ['Ajuste do seu jeito', 'Voz, limpeza e estilo: aperte o play e mude enquanto ouve.'],
      ['Compare com o original', 'Volte ao som de antes quando quiser, para ouvir a diferença.'],
    ],
    cena: {
      quadros: [0, 0, 1, 1, 2, 2],
      mouse: { 0: { x: 74, y: 17, clica: true }, 2: { x: 66, y: 37 }, 3: { x: 84, y: 37 }, 4: { x: 90, y: 51, clica: true }, 5: { x: 90, y: 51, clica: true } },
      pecas: [
        { t: 'pessoa', de: { ...PREV, mundo: 'podcast' } },
        balao('Tem ruído...', { 0: { txt: 'Que voz limpa!' }, 3: { txt: 'Mais presença!' }, 4: { txt: 'Tem ruído...' }, 5: { txt: 'Agora sim!' } }),
        lado,
        { t: 'botao', txt: 'Melhorar com 1 clique', de: { x: 54, y: 10, w: 40, h: 11.5 }, em: { 0: { on: true } } },
        rotulo('Presença da voz', 54, 25.5),
        { t: 'regua', de: { x: 54, y: 33, w: 40, h: 8, v: 30 }, em: { 3: { v: 76 } } },
        { t: 'rotulo', txt: 'Ouvir com o tratamento', de: { x: 54, y: 47.5, w: 30, h: 7 } },
        { t: 'chave', de: { x: 85, y: 47, w: 9, h: 8.5 }, em: { 0: { on: true }, 4: { on: false }, 5: { on: true } } },
        { t: 'onda', de: { x: 3, y: 67, w: 94, h: 26, cl: 'var(--muted)', v: 34 }, em: { 0: { cl: 'var(--ok)', v: 74 }, 3: { v: 96 }, 4: { cl: 'var(--muted)', v: 34 }, 5: { cl: 'var(--ok)', v: 96 } } },
      ],
    },
  },
  midias: {
    faz: 'Imagens e vídeos que aparecem enquanto você fala, para mostrar o que você está dizendo.',
    falas: ['Solte aqui as suas fotos e vídeos!', 'Arraste a imagem até a fala!', 'Puxe a ponta para ela durar mais!'],
    passos: [
      ['Traga as suas ou crie com Zivo IA', 'Solte os arquivos em Minhas mídias, ou peça para ela criar as que faltam.'],
      ['Arraste até a fala', 'Solte na linha do tempo, embaixo do que você diz. A sua voz continua tocando.'],
      ['Estique ou encurte', 'Puxe a ponta da mídia para mudar o tempo dela na tela.'],
    ],
    cena: {
      quadros: [0, 0, 1, 1, 2],
      mouse: { 0: { x: 74, y: 50, clica: true }, 1: { x: 87, y: 21 }, 2: { x: 46, y: 77 }, 3: { x: 56, y: 77 }, 4: { x: 71, y: 77 } },
      pecas: [
        previa,
        { t: 'foto', de: { ...PREV, o: 0, mundo: 'surf' }, em: { 3: { o: 1 }, 4: { s: 1.1 } } },
        balao('No sábado fui surfar!'),
        lado,
        { t: 'foto', de: { x: 54, y: 10, w: 12.4, h: 21, mundo: 'cozinha' } },
        { t: 'foto', de: { x: 67.8, y: 10, w: 12.4, h: 21, mundo: 'jogo' } },
        { t: 'foto', de: { x: 81.6, y: 10, w: 12.4, h: 21, o: 0, mundo: 'surf' }, em: { 1: { o: 1 } } },
        { t: 'botao', ia: true, txt: 'Gerar com Zivo IA', de: { x: 56, y: 43, w: 36, h: 11 }, em: { 0: { on: true } } },
        barra(VIDEO, 3, L3, 34, undefined, { txt: 'Oi, gente!' }),
        barra(VIDEO, 38, L3, 33, undefined, { txt: 'No sábado fui surfar!' }),
        barra(VIDEO, 72, L3, 25, undefined, { txt: 'E fiz panquecas' }),
        { t: 'foto', de: { x: 81.6, y: 10, w: 12.4, h: 21, o: 0, mundo: 'surf' }, em: { 1: { o: 1 }, 2: { x: 38, y: L2, w: 18, h: 6.8 }, 3: { o: 0 } } },
        barra(MIDIA, 38, L2, 18, { 3: { o: 1, on: true }, 4: { w: 33 } }, { o: 0, txt: 'Zivo surfando' }),
        barra(TRILHA, 3, L4, 94),
      ],
    },
  },
  efeitos: {
    faz: 'Tudo o que você clica na linha do tempo se ajusta aqui.',
    falas: ['Clique num item da linha do tempo!', 'Veja: os controles dele abrem aqui!', 'Mude e veja na hora!'],
    passos: [
      ['Clique num item da linha do tempo', 'Uma mídia, um motion, a sua fala, a trilha, a abertura ou uma transição.'],
      ['Os controles dele aparecem aqui', 'Cada item traz só os dele: velocidade, efeitos, som, texto, cores…'],
      ['Mude e veja na hora', 'A prévia mostra cada mudança. Ctrl + Z desfaz.'],
    ],
    cena: {
      quadros: [0, 1, 2, 2],
      mouse: { 0: { x: 52, y: 77, clica: true }, 1: { x: 66, y: 35 }, 2: { x: 86, y: 35 } },
      pecas: [
        previa,
        { t: 'foto', de: { ...PREV, o: 0, mundo: 'jogo' }, em: { 0: { o: 1 }, 2: { s: 1.45 } } },
        lado,
        { t: 'rotulo', txt: 'Zivo jogando', de: { x: 54, y: 9.5, w: 40, h: 9, o: 0, on: true }, em: { 1: { o: 1 } } },
        { t: 'rotulo', txt: 'Zoom', de: { x: 54, y: 22, w: 40, h: 7, o: 0 }, em: { 1: { o: 1 } } },
        { t: 'regua', de: { x: 54, y: 30, w: 40, h: 8, v: 24, o: 0 }, em: { 1: { o: 1 }, 2: { v: 82 } } },
        { t: 'rotulo', txt: 'Velocidade', de: { x: 54, y: 40, w: 40, h: 7, o: 0 }, em: { 1: { o: 1 } } },
        { t: 'regua', de: { x: 54, y: 48, w: 40, h: 8, v: 55, o: 0 }, em: { 1: { o: 1 } } },
        barra(MOTION, 12, L1, 20, undefined, { txt: 'Motion' }),
        barra(MIDIA, 40, L2, 26, { 0: { on: true } }, { txt: 'Zivo jogando' }),
        barra(VIDEO, 3, L3, 94, undefined, { txt: 'A sua fala' }),
        barra(TRILHA, 3, L4, 94, undefined, { txt: 'Trilha' }),
      ],
    },
  },
  intro: {
    faz: 'A vinheta que abre o vídeo e a que se despede de quem assiste.',
    falas: ['Escolha a abertura de que mais gostou!', 'Coloque o seu nome, a sua logo e as suas cores!', 'Clique em Usar, e ela abre o vídeo!'],
    passos: [
      ['Escolha um modelo', 'Passe o mouse para ver cada um em movimento, ou crie um com Zivo IA a partir da sua arte.'],
      ['Deixe com a sua cara', 'O nome, a logo e as três cores. O som já vem junto.'],
      ['Insira no vídeo', 'Ela entra antes da sua fala, e o vídeo anda para a frente. A mesma pode servir de encerramento.'],
    ],
    cena: {
      quadros: [0, 0, 1, 2, 2],
      mouse: { 0: { x: 86, y: 18 }, 1: { x: 86, y: 18, clica: true }, 2: { x: 66, y: 51, clica: true }, 3: { x: 86, y: 51, clica: true }, 4: { x: 88, y: 55 } },
      pecas: [
        previa,
        { t: 'foto', de: { ...PREV, o: 0, mundo: 'cinema' }, em: { 0: { o: 1 } } },
        { t: 'titulo', txt: 'Canal do Zivo', de: { x: 7, y: 41, w: 37, h: 13, o: 0, cl: ABRE }, em: { 0: { o: 1 }, 2: { cl: MOTION } } },
        lado,
        { t: 'titulo', txt: 'ZIVO', de: { x: 54, y: 9.5, w: 19, h: 16, cl: MIDIA } },
        { t: 'foto', de: { x: 75, y: 9.5, w: 19, h: 16, mundo: 'cinema' } },
        { t: 'titulo', txt: 'ZIVO', de: { x: 54, y: 28, w: 19, h: 16, cl: TRILHA } },
        { t: 'titulo', txt: 'ZIVO', de: { x: 75, y: 28, w: 19, h: 16, cl: VIDEO } },
        { t: 'anel', de: { x: 75, y: 9.5, w: 19, h: 16, o: 0 }, em: { 1: { o: 1 } } },
        { t: 'barra', de: { x: 54, y: 48, w: 5.5, h: 7.5, cl: MIDIA } },
        { t: 'barra', de: { x: 61, y: 48, w: 5.5, h: 7.5, cl: MOTION }, em: { 2: { on: true } } },
        { t: 'barra', de: { x: 68, y: 48, w: 5.5, h: 7.5, cl: ABRE } },
        { t: 'botao', txt: 'Usar', de: { x: 76, y: 46, w: 18, h: 10.5 }, em: { 3: { on: true } } },
        barra(ABRE, 3, L2, 17, { 3: { o: 1, on: true } }, { o: 0, txt: 'Abertura' }),
        barra(VIDEO, 3, L3, 74, { 3: { x: 21 } }, { txt: 'A sua fala' }),
        barra(TRILHA, 3, L4, 92, undefined, { txt: 'Trilha' }),
      ],
    },
  },
  motion: {
    faz: 'Textos e gráficos animados que reforçam o que você fala.',
    falas: ['Escolha o template com a sua cara!', 'Marque as palavras no roteiro!', 'Fale, e o texto entra na hora certa!'],
    passos: [
      ['Escolha um template', 'Ele dá a cara de todos os motions: cores, letras e movimento. Você também pode criar o seu.'],
      ['Marque as palavras no roteiro', 'Clique e arraste por cima delas, ou deixe a Zivo IA escolher os trechos.'],
      ['Ele entra na hora da fala', 'Cada palavra aparece quando você a diz, e longe do seu rosto.'],
    ],
    cena: {
      quadros: [0, 1, 1, 2, 2],
      mouse: { 0: { x: 63, y: 18, clica: true }, 1: { x: 60, y: 41 }, 2: { x: 90, y: 41 }, 3: { x: 91, y: 60 } },
      pecas: [
        previa,
        balao('Oi, gente!', { 1: { txt: 'A receita é...' }, 3: { txt: '3 ovos' }, 4: { txt: 'e 1 banana!' } }),
        { t: 'titulo', txt: '3 ovos', de: { x: 5, y: 40, w: 17, h: 14, o: 0, s: 0.6, cl: MOTION }, em: { 3: { o: 1, s: 1 } } },
        { t: 'titulo', txt: '1 banana', de: { x: 29, y: 40, w: 17, h: 14, o: 0, s: 0.6, cl: MOTION }, em: { 4: { o: 1, s: 1 } } },
        lado,
        { t: 'titulo', txt: 'Texto', de: { x: 54, y: 9.5, w: 19, h: 16, cl: MOTION } },
        { t: 'titulo', txt: 'Texto', de: { x: 75, y: 9.5, w: 19, h: 16, cl: ABRE } },
        { t: 'anel', de: { x: 54, y: 9.5, w: 19, h: 16, o: 0 }, em: { 0: { o: 1 } } },
        { t: 'marca', de: { x: 59.6, y: 35.5, w: 0, h: 8.5, cl: MOTION }, em: { 2: { w: 30 } } },
        { t: 'fala', txt: 'Vai 3 ovos e 1 banana', de: { x: 54, y: 34, w: 40, h: 11.5 } },
        barra(MOTION, 40, L1, 26, { 2: { o: 1 }, 3: { on: true } }, { o: 0, txt: '3 ovos e 1 banana' }),
        barra(VIDEO, 3, L3, 94, undefined, { txt: 'A sua fala' }),
        barra(TRILHA, 3, L4, 94),
        { t: 'enche', de: { x: 38, y: 63, w: 0.7, h: 35 }, em: { 3: { x: 46 }, 4: { x: 60 } } },
      ],
    },
  },
  sons: {
    faz: 'A música de fundo e os sons que dão ritmo ao vídeo.',
    falas: ['Escolha a música ou me peça uma!', 'Abaixe a música para a sua voz aparecer!', 'Faça a música subir junto com a imagem!'],
    passos: [
      ['Escolha ou crie a música', 'Use um arquivo seu ou diga o clima, e a Zivo IA compõe para você.'],
      ['Acerte o volume', 'Clique na trilha para mudar o volume, o começo e o fim dela.'],
      ['Faça a música subir com uma mídia', 'Nos controles da mídia: ela cresce enquanto a imagem aparece e volta ao normal depois.'],
    ],
    cena: {
      quadros: [0, 0, 1, 1, 2, 2],
      mouse: { 0: { x: 74, y: 17, clica: true }, 2: { x: 80, y: 37 }, 3: { x: 68, y: 37 }, 4: { x: 90, y: 51, clica: true }, 5: { x: 91, y: 55 } },
      pecas: [
        previa,
        balao('Falta uma música', { 1: { txt: 'Muito alta!' }, 3: { txt: 'Perfeito!' }, 5: { o: 0 } }),
        { t: 'foto', de: { ...PREV, o: 0, mundo: 'show' }, em: { 5: { o: 1, s: 1.12 } } },
        lado,
        { t: 'botao', ia: true, txt: 'Criar com Zivo IA', de: { x: 54, y: 10, w: 40, h: 11.5 }, em: { 0: { on: true } } },
        rotulo('Volume da música', 54, 25.5),
        { t: 'regua', de: { x: 54, y: 33, w: 40, h: 8, v: 66 }, em: { 3: { v: 34 } } },
        { t: 'rotulo', txt: 'Subir com a mídia', de: { x: 54, y: 47.5, w: 30, h: 7 } },
        { t: 'chave', de: { x: 85, y: 47, w: 9, h: 8.5 }, em: { 4: { on: true } } },
        barra(MIDIA, 40, L1, 24, undefined, { txt: 'Zivo no show' }),
        barra(VIDEO, 3, L2, 94, undefined, { txt: 'A sua fala' }),
        { t: 'onda', de: { x: 3, y: L3, w: 94, h: 15, cl: TRILHA, v: 0, o: 0 }, em: { 1: { o: 1, v: 80 }, 3: { v: 34 } } },
        { t: 'onda', de: { x: 40, y: L3, w: 24, h: 15, cl: TRILHA, v: 34, o: 0 }, em: { 4: { o: 1, v: 100 } } },
      ],
    },
  },
  legendas: {
    faz: 'O que você fala, escrito na tela, para quem assiste sem som.',
    falas: ['Ligue as legendas aqui!', 'Escolha o estilo, do calmo ao animado!', 'Arraste a legenda para onde preferir!'],
    passos: [
      ['Ligue as legendas', 'Elas já saem prontas da transcrição, no tempo certo.'],
      ['Escolha o estilo', 'De discreta a animada palavra por palavra, com a letra e as cores que você quiser.'],
      ['Arraste para o lugar', 'Clique na legenda, na prévia, e leve para onde preferir.'],
    ],
    cena: {
      quadros: [0, 1, 1, 2, 2],
      mouse: { 0: { x: 90, y: 14, clica: true }, 1: { x: 84, y: 40, clica: true }, 3: { x: 26, y: 44.5 }, 4: { x: 26, y: 53 } },
      pecas: [
        previa,
        balao('Bora surfar!'),
        { t: 'palavra', txt: 'Bora', de: { x: 8.5, y: 38.5, w: 14, h: 10, o: 0, cl: '#fff' }, em: { 0: { o: 1 }, 1: { on: true, cl: '#ffd84a' }, 2: { on: false }, 3: { on: true }, 4: { y: 47 } } },
        { t: 'palavra', txt: 'surfar!', de: { x: 22.5, y: 38.5, w: 21, h: 10, o: 0, cl: '#fff' }, em: { 0: { o: 1 }, 1: { cl: '#ffd84a' }, 2: { on: true }, 3: { on: false }, 4: { y: 47, on: true } } },
        lado,
        { t: 'rotulo', txt: 'Legendas no vídeo', de: { x: 54, y: 10.5, w: 30, h: 7.5 } },
        { t: 'chave', de: { x: 85, y: 10, w: 9, h: 8.5 }, em: { 0: { on: true } } },
        { t: 'titulo', txt: 'Simples', de: { x: 54, y: 27, w: 19, h: 18, cl: VIDEO } },
        { t: 'titulo', txt: 'Palavra a palavra', de: { x: 75, y: 27, w: 19, h: 18, cl: MOTION } },
        { t: 'anel', de: { x: 75, y: 27, w: 19, h: 18, o: 0 }, em: { 1: { o: 1 } } },
        barra(MIDIA, 40, L2, 24, undefined, { txt: 'Zivo surfando' }),
        barra(VIDEO, 3, L3, 94, undefined, { txt: 'A sua fala' }),
        barra(TRILHA, 3, L4, 94),
      ],
    },
  },
  ex: {
    faz: 'Assista ao resultado, prepare a publicação e leve o vídeo pronto.',
    falas: ['Assista ao vídeo até o fim!', 'Prepare a capa, os títulos e os cortes!', 'Clique em Exportar e poste!'],
    passos: [
      ['Assista até o fim', 'É assim que o vídeo vai sair. Se quiser mudar algo, volte à etapa: nada se perde.'],
      ['Prepare a publicação', 'Miniatura, títulos e capítulos, cortes para Reels e Shorts e outros idiomas.'],
      ['Exporte', 'O vídeo em MP4, pronto para postar, ou o projeto para abrir no Premiere e no DaVinci.'],
    ],
    cena: {
      quadros: [0, 0, 0, 1, 1, 2, 2],
      mouse: { 0: { x: 32, y: 56, clica: true }, 3: { x: 16, y: 13, clica: true }, 5: { x: 80, y: 85, clica: true }, 6: { x: 84, y: 91 } },
      pecas: [
        { t: 'foto', de: { x: 3, y: 4, w: 22, h: 18, mundo: 'heroi' } },
        { t: 'titulo', txt: 'Títulos', de: { x: 27, y: 4, w: 22, h: 18, cl: ABRE } },
        { t: 'titulo', txt: 'Reels', de: { x: 51, y: 4, w: 22, h: 18, cl: MOTION } },
        { t: 'titulo', txt: 'Hello!', de: { x: 75, y: 4, w: 22, h: 18, cl: TRILHA } },
        { t: 'anel', de: { x: 3, y: 4, w: 22, h: 18, o: 0 }, em: { 3: { o: 1 }, 4: { x: 51 }, 5: { o: 0 } } },
        { t: 'pessoa', de: { x: 3, y: 27, w: 58, h: 66 } },
        { t: 'foto', de: { x: 3, y: 27, w: 58, h: 66, o: 0, mundo: 'surf' }, em: { 1: { o: 1 }, 2: { mundo: 'cozinha' }, 3: { o: 0 } } },
        balao('Oi, gente!', { 1: { o: 0 }, 3: { o: 1, txt: 'Ficou lindo!' }, 6: { txt: 'Bora postar!' } }, { x: 39, y: 31, w: 20, h: 14 }),
        { t: 'enche', de: { x: 6, y: 88, w: 52, h: 2, v: 0 }, em: { 0: { v: 25 }, 1: { v: 50 }, 2: { v: 75 }, 3: { v: 100 } } },
        { t: 'painel', de: { x: 64, y: 27, w: 33, h: 66 } },
        { t: 'arquivo', txt: 'MP4', de: { x: 67.5, y: 34, w: 11.5, h: 25 }, em: { 5: { on: true } } },
        { t: 'arquivo', txt: 'XML', de: { x: 82, y: 34, w: 11.5, h: 25 } },
        { t: 'enche', de: { x: 67, y: 67, w: 27, h: 3, v: 0 }, em: { 5: { v: 12 }, 6: { v: 100 } } },
        { t: 'botao', txt: 'Exportar', de: { x: 67, y: 77, w: 27, h: 12 }, em: { 5: { on: true } } },
      ],
    },
  },
}

// ---------- Controle de Efeitos, sem nada escolhido: o ponteiro clica em cada item da linha do tempo ----------

const itens: [string, string, string, number, number, number][] = [
  ['Motion', 'texto, cores, lugar e animação', MOTION, 16, 0, 22],
  ['Abertura', 'nome, logo, cores e duração', ABRE, 0, 1, 15],
  ['Mídia', 'enquadramento, efeitos e som', MIDIA, 30, 1, 26],
  ['Transição', 'tipo e duração', MIDIA, 56, 1, 9],
  ['Mídia', 'enquadramento, efeitos e som', MIDIA, 65, 1, 22],
  ['Vídeo gravado', 'velocidade, efeitos e volume', VIDEO, 15, 2, 85],
  ['Trilha', 'volume, começo e fim', TRILHA, 0, 3, 100],
]
/** O nome de cada item e o que se ajusta nele, na ordem dos cliques. */
export const ITENS_LINHA = itens.map(([n, d]) => [n, d] as const)
export const CENA_LINHA: CenaDados = {
  quadros: itens.map((_, i) => i),
  mouse: Object.fromEntries(itens.map(([, , , x, l, w], i) => [i, { x: x + Math.min(w / 2, 30 + i * 3), y: 12 + l * 25, clica: true }])),
  pecas: itens.map(([, , cl, x, l, w], i): Peca => ({ t: i === 3 ? 'trocar' : 'barra', de: { x, y: 2 + l * 25, w, h: 21, cl }, em: { [i]: { on: true }, [i + 1]: { on: false } } })),
}
