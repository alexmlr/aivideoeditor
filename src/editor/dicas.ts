// O que aparece ao passar o mouse numa etapa, numa aba ou num botão importante (DicaZivo.tsx): uma cena com o Zivo e o que ele fala, mais
// nada. A fala é sempre a ação ("Arraste o seu vídeo pra cá!"), e só ela: dentro da cena ninguém fala outra coisa. Cada
// dica tem a cena dela (AcoesZivo.tsx), e nenhuma se repete. Estas são as do mascote, para quem o liga em Configurações; o padrão é sem ele, no
// cenasSem.ts, com as mesmas dicas. Quem tem uma explicação leva data-zivo com o nome dela. Mudou um botão ou um caminho: mude aqui também.
import type { CenaDados, Peca } from './cenaDados'
import type { Mundo } from './MundosZivo'

export interface Dica {
  /** Só aparece com a lateral recolhida, onde o botão é um ícone sem nome. */
  n: string
  /** O que o Zivo fala: o que fazer ali, começando pelo verbo. */
  fala: string
  /** Onde ele está na cena, de 0 a 100 na largura: é de lá que sai o balão. */
  ele?: number
  cena: CenaDados
}

const TRILHA = 'var(--cor-trilha)'
const TODA = { x: 0, y: 0, w: 100, h: 100 }
const cena = (n: number, ...pecas: Peca[]): CenaDados => ({ quadros: Array.from({ length: n }, (_, i) => i), pecas })
/** Uma cena em que tudo acontece no próprio desenho (AcoesZivo.tsx). */
const acao = (mundo: Mundo) => cena(1, { t: 'foto', de: { ...TODA, mundo } })

const TODAS = {
  // ---------- as etapas ----------
  up: {
    n: 'Upload', ele: 50, fala: 'Arraste o seu vídeo pra cá!',
    cena: acao('nave'),
  },
  cut: {
    n: 'Decupagem', fala: 'Corte aqui os erros e as repetições!',
    cena: acao('corta'),
  },
  au: {
    n: 'Tratamento da Voz', fala: 'Melhore a sua voz aqui, com 1 clique!',
    cena: cena(4,
      { t: 'pessoa', de: { ...TODA, mundo: 'podcast' } },
      { t: 'onda', de: { x: 3, y: 66, w: 94, h: 32, cl: '#c9cbe0', v: 30 }, em: { 1: { v: 55 }, 2: { cl: 'var(--ok)', v: 100 }, 3: { v: 84 } } },
    ),
  },
  ed: {
    n: 'Edição', ele: 50, fala: 'Insira aqui imagens, música e textos animados!',
    cena: acao('malabares'),
  },
  ex: {
    n: 'Finalização', fala: 'Assista, exporte e poste o seu vídeo!',
    cena: cena(4,
      { t: 'foto', de: { ...TODA, mundo: 'foguete' } },
      { t: 'arquivo', txt: 'MP4', de: { x: 78, y: 58, w: 17, h: 34, o: 0 }, em: { 1: { o: 1 }, 2: { on: true } } },
      { t: 'enche', de: { x: 6, y: 92, w: 66, h: 3.5, v: 0 }, em: { 1: { v: 45 }, 2: { v: 100 } } },
    ),
  },
  // ---------- as abas da etapa das mídias ----------
  midias: {
    n: 'Minhas mídias', ele: 50, fala: 'Arraste as suas fotos e vídeos até a fala!',
    cena: acao('encaixa'),
  },
  efeitos: {
    n: 'Controle de Efeitos', ele: 16, fala: 'Clique num item da linha do tempo e ajuste aqui!',
    cena: acao('mesa'),
  },
  intro: {
    n: 'Aberturas (Vinhetas)', ele: 50, fala: 'Escolha aqui a abertura do seu vídeo!',
    cena: acao('cortina'),
  },
  motion: {
    n: 'Motion Graphics', ele: 34, fala: 'Insira textos animados na hora da sua fala!',
    cena: acao('magico'),
  },
  sons: {
    n: 'Trilha e Efeitos Sonoros', fala: 'Insira uma música de fundo no seu vídeo!',
    cena: cena(4,
      { t: 'foto', de: { ...TODA, mundo: 'show' } },
      { t: 'onda', de: { x: 3, y: 66, w: 94, h: 32, cl: TRILHA, v: 30 }, em: { 1: { v: 100 }, 2: { v: 55 }, 3: { v: 90 } } },
    ),
  },
  legendas: {
    n: 'Legendas Animadas', ele: 50, fala: 'Ligue aqui as legendas e escolha o estilo!',
    cena: acao('karaoke'),
  },
  play: {
    n: 'Ouvir a fala', ele: 23, fala: 'Dê o play aqui e ouça esta fala!',
    cena: acao('sofa'),
  },
  tesoura: {
    n: 'Cortar a fala inteira', ele: 25, fala: 'Corte a fala inteira aqui. Clique de novo, e ela volta!',
    cena: acao('triturador'),
  },
  fino: {
    n: 'Cortes finos da fala', ele: 50, fala: 'Estique ou encurte o começo e o fim desta fala!',
    cena: acao('sanfona'),
  },
  // ---------- embaixo da prévia ----------
  legver: {
    n: 'Mostrar as legendas', ele: 80, fala: 'Ligue aqui e veja as legendas no vídeo!',
    cena: acao('aviao'),
  },
  enquadrar: {
    n: 'Enquadrar', ele: 65, fala: 'Aproxime, mova ou gire a imagem aqui!',
    cena: acao('recorte'),
  },
  grade: {
    n: 'Grade', ele: 66, fala: 'Ligue as linhas para alinhar. Elas não vão para o vídeo!',
    cena: acao('alinha'),
  },
  tela: {
    n: 'Tela cheia', ele: 50, fala: 'Clique e veja o vídeo bem grande!',
    cena: acao('telao'),
  },
  // ---------- Upload ----------
  tudo: {
    n: 'Editar o vídeo todo com Zivo IA', ele: 50, fala: 'Responda às perguntas, e eu edito tudo!',
    cena: acao('polvo'),
  },
  modelo: {
    n: 'Editar no estilo de outro vídeo', ele: 75, fala: 'Me mostre um vídeo de que você gosta, e eu copio o estilo!',
    cena: acao('espelho'),
  },
  decupar: {
    n: 'Decupar com Zivo IA', ele: 39, fala: 'Clique, e eu acho os erros para você!',
    cena: acao('martelo'),
  },
  veloc: {
    n: 'Velocidade de reprodução', ele: 46, fala: 'Assista mais rápido ou mais devagar. O vídeo não muda, é só para você ver!',
    cena: acao('esteira'),
  },
  // ---------- o alto de cada etapa ----------
  como: {
    n: 'Como funciona', ele: 24, fala: 'Clique aqui, e eu explico esta etapa inteira!',
    cena: acao('professor'),
  },
  dicas: {
    n: 'Dicas', ele: 50, fala: 'Já sabe tudo? Desligue as minhas dicas aqui!',
    cena: acao('chave'),
  },
  // ---------- Decupagem ----------
  cortadas: {
    n: 'Exibir falas cortadas', ele: 24, fala: 'Ligue aqui e veja o que ficou de fora!',
    cena: acao('lanterna'),
  },
  finos: {
    n: 'Cortes finos de todos os blocos', ele: 30, fala: 'Abra aqui e apare as pontas de cada fala!',
    cena: acao('barbeiro'),
  },
  // (em todas as etapas)
  lupa: {
    n: 'Pesquisar no roteiro', ele: 22, fala: 'Diga a palavra, que eu pesco onde ela foi dita!',
    cena: acao('pescador'),
  },
  roteiro: {
    n: 'O seu roteiro', fala: 'Mande o roteiro ou só os tópicos, e eu digo o que faltou!', ele: 50,
    cena: cena(4,
      { t: 'foto', de: { ...TODA, mundo: 'detetive' } },
      { t: 'titulo', txt: 'Falta uma parte', de: { x: 4, y: 8, w: 50, h: 24, o: 0, s: 0.5, cl: '#e0563f' }, em: { 1: { o: 1, s: 1 }, 3: { txt: 'Achei!', cl: 'var(--ok)' } } },
    ),
  },
  // ---------- Tratamento da Voz ----------
  nota: {
    n: 'Nota da voz', ele: 30, fala: 'Deixe perto de 100: eu ouço o ruído, o eco e o volume!',
    cena: acao('jurado'),
  },
  umclique: {
    n: 'Melhorar com 1 clique', ele: 50, fala: 'Clique uma vez e ouça a diferença!',
    cena: acao('botao'),
  },
  vozia: {
    n: 'Melhorar com Zivo IA', ele: 26, fala: 'Escolha o que limpar, e eu separo a sua voz!',
    cena: acao('aspirador'),
  },
  // ---------- Mídias ----------
  enviar: {
    n: 'Enviar mídias', ele: 50, fala: 'Solte aqui as suas fotos, vídeos e pastas!',
    cena: acao('caixa'),
  },
  gerar: {
    n: 'Gerar mídias com Zivo IA', ele: 37, fala: 'Me peça as imagens que faltam, e eu crio!',
    cena: acao('pintura'),
  },
  // ---------- Motion Graphics ----------
  kits: {
    n: 'Templates', ele: 50, fala: 'Escolha um estilo e arraste até a fala!',
    cena: acao('provador'),
  },
  criar: {
    n: 'Crie o template', ele: 37, fala: 'Me envie a sua arte, e eu faço o seu template!',
    cena: acao('cientista'),
  },
  moia: {
    n: 'Motions com Zivo IA', ele: 50, fala: 'Clique, e eu ponho os motions na hora certa!',
    cena: acao('maestro'),
  },
  zero: {
    n: 'Criar do zero', ele: 29, fala: 'Arraste as peças e monte o seu motion!',
    cena: acao('obra'),
  },
  // ---------- Aberturas ----------
  abreia: {
    n: 'Aberturas com Zivo IA', ele: 30, fala: 'Me envie a sua logo, e eu faço a abertura!',
    cena: acao('fogos'),
  },
  // ---------- Finalização ----------
  miniatura: {
    n: 'Miniatura (thumbnail)', ele: 33, fala: 'Escreva o texto da capa, e eu faço a arte!',
    cena: acao('fotografo'),
  },
  cortes: {
    n: 'Cortes para Reels e Shorts', ele: 25, fala: 'Diga quantos cortes quer, e eu acho os melhores!',
    cena: acao('ninja'),
  },
  textos: {
    n: 'Títulos e capítulos', ele: 25, fala: 'Clique, e eu escrevo o título e a descrição!',
    cena: acao('datilografa'),
  },
  idiomas: {
    n: 'Outros idiomas', ele: 38, fala: 'Escolha os idiomas, e eu traduzo o vídeo!',
    cena: acao('globo'),
  },
  // ---------- o projeto aberto, na lateral ----------
  salvo: {
    n: 'O seu projeto', ele: 25, fala: 'Clique no nome para trocar. O resto eu salvo!',
    cena: acao('cofre'),
  },
  novo: {
    n: 'Novo projeto', ele: 30, fala: 'Clique aqui e comece outro vídeo do zero!',
    cena: acao('jardim'),
  },
  projetos: {
    n: 'Meus projetos', ele: 40, fala: 'Abra aqui os vídeos que você já começou!',
    cena: acao('estante'),
  },
  // ---------- o pé da lateral ----------
  conexoes: {
    n: 'Conexões', ele: 50, fala: 'Ligue a sua IA aqui e edite os vídeos conversando diretamente pelo chat da IA do seu computador!',
    cena: acao('tomada'),
  },
  config: {
    n: 'Configurações', ele: 39, fala: 'Mude aqui as cores, defina a sua marca e os atalhos!',
    cena: acao('mecanico'),
  },
} satisfies Record<string, Dica>

export type IdDica = keyof typeof TODAS
export const DICAS: Record<IdDica, Dica> = TODAS
export const temDica = (id: string | undefined): id is IdDica => !!id && Object.hasOwn(DICAS, id)
