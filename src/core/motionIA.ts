// O que a IA precisa saber para criar motions e templates: como preencher cada tipo e o que é cada opção de um template. Vai no pedido
// (a função motion-kit só tem as regras): um tipo ou uma opção nova não exige publicar a função de novo.
import { OPCOES_KIT } from './kits'
import { MO_COMUNS, MO_TPL, type TplId } from './motion'
import { CENAS_NA_TELA, GUIA_CENA, guiaImpacto, quantosImpactos, tetoImpactos, type CenaId, type GostoImpacto } from './motionCena'
import { camposNaIA, type DesenhoLivre } from './motionLivre'

/** Quantos motions a IA põe no vídeo todo. */
export type Quanto = 'poucos' | 'medida' | 'muitos'
/** De quantos em quantos segundos entra um motion, no vídeo deitado e no vídeo em pé (curto e rápido, ele leva mais). */
const CADA: Record<Quanto, [number, number]> = { poucos: [40, 15], medida: [20, 8], muitos: [10, 5] }
/** Quantos motions criar num vídeo de `dur` segundos com `falas` falas (nunca mais de um por fala), já descontando os `tem` que ele tem. */
export function quantosMotions(dur: number, falas: number, q: Quanto, emPe = false, tem = 0): number {
  return Math.max(1, Math.min(falas, 40, Math.round(dur / CADA[q][emPe ? 1 : 0])) - tem)
}

/** Como preencher cada tipo (os campos vão entre parênteses, na lista montada abaixo). */
const GUIA: Record<TplId, string> = {
  let: 'a palavra-chave da fala, enorme: UMA ÚNICA palavra (ex.: "Segurança"). Nunca mais de uma.',
  cx: 'uma explicação que vale resumir: título de 1 a 4 palavras e um texto de até 180 caracteres.',
  tt: 'abre um assunto: rótulo curto (ex.: "Parte 2" ou o tema do bloco) e título de até 6 palavras.',
  nb: 'o número, a medida ou a quantia que foi dita (ex.: "85%", "3 etapas") e uma legenda de até 6 palavras.',
  ls: 'a fala enumera coisas: título curto e de 2 a 5 itens de até 5 palavras, um por linha.',
  nc: 'só quando a pessoa se apresenta: o nome e o cargo que ela disse.',
  en: 'a despedida: título de 1 a 3 palavras (ex.: "Obrigado!") e subtítulo de até 5.',
  hl: 'uma frase forte, de até 8 palavras; "destaque" copia de 1 a 3 palavras seguidas dela, a ideia principal.',
  co: 'aponta uma peça ou um detalhe que aparece na imagem: rótulo de 1 a 3 palavras (o nome dele) e texto de até 8.',
  pb: 'porcentagem ou proporção de uma meta (ex.: "75%") e legenda de até 5 palavras.',
  vs: 'a fala compara dois lados (ex.: "Antes" e "Depois", "Errado" e "Certo"): cada texto com até 8 palavras.',
  et: 'um procedimento em ordem: título curto e de 2 a 5 etapas de até 3 palavras, uma por linha.',
  qt: 'uma citação, uma norma ou um ditado, até 140 caracteres; nome = o autor ou a fonte, se foi dito (senão, vazio).',
  ck: 'o que a pessoa precisa conferir ou ter: título curto e de 2 a 5 itens de até 5 palavras, um por linha.',
  al: 'risco ou erro comum: título de 1 ou 2 palavras (ex.: "Atenção") e texto de até 12.',
  qz: 'curiosidade ou dica: rótulo curto (ex.: "Você sabia?", "Dica") e texto de até 150 caracteres.',
  tw: 'um termo de 1 a 3 palavras e a definição dele que foi dita, até 130 caracteres.',
  so: 'quando a pessoa fala do próprio perfil ou pede para seguir: nome = o @ ou o canal que foi dito; texto = chamada de até 5 palavras; rótulo = a rede (Instagram, YouTube, TikTok…).',
  lo: 'o lugar citado (cidade, evento) e a data ou um detalhe, se foi dito.',
  ft: 'de onde veio um dado, só se a fonte foi dita (ex.: "IBGE, 2025").',
  cp: 'começo de uma parte numerada: número com dois dígitos (ex.: "02") e título de até 5 palavras.',
  ma: 'um fato contado como notícia: rótulo de 1 palavra (ex.: "Notícia"), título de até 9 palavras e, em texto, a fonte ou a data, se foi dita.',
  ci: 'quando a fala manda olhar algo na imagem: até 4 palavras (ex.: "Olha isso aqui").',
  fo: '2 ou 3 partes que juntas dão um resultado: as partes, uma por linha (1 ou 2 palavras cada), e o resultado em texto (1 ou 2 palavras).',
  lt: 'datas em ordem: título curto e de 2 a 5 linhas no formato "data: fato" (fato de até 4 palavras).',
  rk: 'os primeiros colocados: título curto e de 3 a 5 itens, do 1º ao último, um por linha.',
  an: 'a parte de um todo em porcentagem (ex.: "68%") e legenda de até 5 palavras.',
  gb: 'compara de 2 a 5 valores ditos na fala: título curto e linhas no formato "nome: valor". Nunca invente um valor.',
  gl: 'um valor que mudou no tempo, com 3 a 7 pontos ditos na fala: título curto e linhas no formato "quando: valor". Nunca invente um valor.',
  ad: 'de um valor para outro: rotulo e rotulo2 = quando (até 2 palavras), numero = o valor de antes, texto2 = o de depois.',
  pr: 'um preço que foi dito: rótulo curto (ex.: "Oferta"), numero = o preço (ex.: "R$ 97"), texto = o preço antigo, se foi dito, e legenda = a condição, até 5 palavras.',
  ct: 'contagem regressiva para algo que vai começar: número de 3 a 10 e legenda de até 3 palavras.',
  bu: 'uma pergunta que alguém digitaria numa busca, até 7 palavras, em minúsculas.',
  no: 'um aviso que chega no celular: título de até 3 palavras e texto de até 7.',
  ch: 'uma conversa contada na fala: de 2 a 4 mensagens curtas, uma por linha, alternando quem fala.',
  cm: 'o comentário de alguém: nome = o @ dito (senão "@seguidor") e texto de até 14 palavras.',
  de: 'o que um cliente disse, só se a fala conta isso: texto de até 16 palavras, nome e cargo ou empresa.',
  eq: 'uma pergunta com o resultado em porcentagens ditas: título curto e linhas no formato "opção: 64%".',
  bt: 'quando a fala pede para se inscrever, seguir, comprar ou clicar: botão de 1 ou 2 palavras e legenda de até 5.',
  ...GUIA_CENA,
  // (o guia dele sai do próprio desenho: guiaDela)
  lv: '',
}

/** A lista dos tipos para a IA: o id, o nome, os campos que ele usa e como preencher. */
export const guiaTipos = (ids: readonly TplId[] = MO_COMUNS) => ids.map((k) => '- ' + k + ' = ' + MO_TPL[k].n + ' (' + MO_TPL[k].campos.map(([c]) => c).join(', ') + '): ' + GUIA[k]).join('\n')

/** O motion que a pessoa fez do zero e que vem no template em uso: a IA também o põe no vídeo. */
export interface MotionDela {
  /** O nome do template. */
  n: string
  d: DesenhoLivre
}
const numaLinha = (s: string) => s.trim().replace(/\s*\n\s*/g, ' / ').replace(/"/g, "'")
/** Como preenchê-lo: um campo por texto dele, com o que ela deixou de exemplo. proprios = com os nomes que os textos têm no motion (a IA conectada). */
export function guiaDela({ n, d }: MotionDela, proprios = false): string {
  const cs = camposNaIA(d).map(([c, k]) => ({ k: proprios ? c.campo : k, s: numaLinha(c.s), max: Math.max(12, Math.min(140, Math.round(c.s.length * 1.4))) }))
  return (
    '- lv = "' + numaLinha(n) + '", o motion que a própria pessoa desenhou (' + cs.map((c) => c.k).join(', ') + '): ela espera vê-lo no vídeo. Use-o sempre que a fala preencher todos os campos dele, sem o pôr em dois motions seguidos. ' +
    'Cada campo entra no lugar de um texto que ela deixou de exemplo: ' + cs.map((c) => c.k + ' = "' + (c.s.length > 80 ? c.s.slice(0, 79) + '…' : c.s) + '", até ' + c.max + ' letras').join('; ') + '. ' +
    'O que serve para qualquer momento (o nome do quadro, um @, um rótulo fixo) você copia igual.'
  )
}

/**
 * Quando cada coisa aparece. O editor anima as palavras no instante em que elas são ditas (motionFala.ts); a marca " @ " diz onde está, na
 * fala, o que foi para a tela com outras palavras, e sai antes de o texto ser mostrado (camposDaIA, em motion.ts).
 */
export const guiaFala = () =>
  `NA HORA DA FALA (vale para todos os tipos e por cima de qualquer outra regra sobre o trecho e os textos):
O editor anima cada palavra, cada item e cada número no instante exato em que a pessoa o diz. Nada pode aparecer antes de ser dito: uma lista que já mostra o que ainda vem pela frente estraga o vídeo.
- O motion entra onde o conteúdo dele começa a ser dito. "trecho" começa exatamente nessa palavra, e não na introdução dela ("e tem mais uma coisa que…"), e vai até a última coisa que o motion mostra.
- Só entra na tela o que a pessoa diz. Itens, partes, lados, datas e valores vêm na ordem em que são ditos (no ranking, sempre do 1º ao último).
- Escreva com as palavras que a pessoa usa e na ordem em que ela as diz, sempre que der: cada uma acende quando é dita.
- No fim de cada linha de "itens" e no fim de cada um dos outros campos, escreva " @ " e as 2 a 5 primeiras palavras da fala no ponto em que aquilo é dito, copiadas sem mudar nada. Exemplo: "Responda em 1 dia @ a gente responde no máximo". O editor usa a marca para acertar a hora e a apaga antes de mostrar o texto.
- Ficam sem a marca: um título ou rótulo que a pessoa não diz (ele entra junto com o motion), "destaque" e o texto de um botão.
- Uma lista, as etapas ou uma comparação podem continuar nas falas seguintes: "fala" é a primeira delas, as marcas copiam as palavras das outras, e nenhuma dessas falas recebe outro motion.
- O motion ainda fica cerca de 1 segundo na tela depois da última palavra dele: o próximo só começa depois disso.
- O editor põe o motion longe do rosto de quem fala. Textos curtos cabem ao lado dele; os compridos, não.`
/** Os momentos de impacto num pedido: quantos, com quais cenas, e se é só deles. */
export interface Impacto {
  n: number
  ids: readonly CenaId[]
  emPe: boolean
  so: boolean
}
/** Os momentos de impacto que este vídeo recebe, com o que a pessoa escolheu. tem = as cenas que ele já tem. null = nenhum. */
export function impactoDe(g: GostoImpacto, dur: number, falas: number, emPe: boolean, tem = 0): Impacto | null {
  const n = g.on ? (g.n ? Math.min(g.n, tetoImpactos(falas)) : Math.max(tem ? 0 : 1, quantosImpactos(dur, falas, emPe, tem))) : 0
  return n && falas ? { n, ids: g.ids.length ? g.ids : CENAS_NA_TELA, emPe, so: g.so } : null
}
/**
 * Quantos motions criar num vídeo, com os momentos de impacto, contando os `tem` que ele já tem (`cenas` deles são de impacto). Quem pediu só os
 * de impacto num vídeo que já tem todos os que cabem não recebe nenhum.
 */
export function contaMotions(quanto: Quanto, g: GostoImpacto, v: { dur: number; falas: number; emPe: boolean; tem: number; cenas: number }): { im: Impacto | null; alvo: number } {
  const im = impactoDe(g, v.dur, v.falas, v.emPe, v.cenas)
  const n = im?.n ?? 0
  const comuns = g.on && g.so ? 0 : quantosMotions(v.dur, v.falas, quanto, v.emPe, Math.max(0, v.tem - v.cenas))
  return { im, alvo: Math.max(n, Math.min(40, v.falas, comuns + n)) }
}
/** Os tipos que a IA pode usar num pedido. marcadas = as cenas que a pessoa já escolheu para falas marcadas; dela = o que ela fez do zero. */
export const tiposDoPedido = (im?: Impacto | null, marcadas: readonly CenaId[] = [], dela?: MotionDela | null): TplId[] => [
  ...(im?.so ? [] : MO_COMUNS), ...(im?.ids ?? marcadas), ...(dela && !im?.so ? ['lv' as const] : []),
]
/** O guia que vai em todo pedido de motions. */
export const guiaMotions = (im?: Impacto | null, marcadas: readonly CenaId[] = [], dela?: MotionDela | null) =>
  guiaTipos(tiposDoPedido(im, marcadas)) + (dela && !im?.so ? '\n' + guiaDela(dela) : '') + '\n\n' + guiaFala() + (im ? '\n\n' + guiaImpacto(im.n, im.ids, im.emPe, im.so) : '')

type Diz = { [P in keyof typeof OPCOES_KIT]: Record<(typeof OPCOES_KIT)[P][number], string> }
/** O que é cada opção de um template. */
const DIZ: Diz = {
  placa: {
    solida: 'cartão liso de uma cor, com sombra leve (aplicativo)', vidro: 'placa translúcida com reflexo de luz na borda', contorno: 'cor viva com contorno grosso e sombra dura (neo-brutalismo)',
    papel: 'papel rasgado preso com fita (colagem)', linhas: 'página lisa com fios finos (revista)', faixa: 'faixas inclinadas (esporte, impacto)', tecnica: 'quadro escuro com grade e cantos marcados (interface técnica)',
    degrade: 'degradê de cores que se move', rabisco: 'folha com o contorno desenhado à mão', listras: 'listras arredondadas dos anos 70', janela: 'janela de computador antigo, com barra de título', nada: 'sem placa, só o texto com uma sombra suave atrás (cinema)',
    opala: 'vidro líquido perolado, com reflexos coloridos na borda', cromo: 'aço escovado escuro com formas de cromo líquido', balao: 'plástico inflado e brilhante, em 3D', aero: 'azul e verde brilhantes dos anos 2000, com bolhas e céu',
    neon: 'moldura de tubo de néon num fundo escuro', synth: 'pôr do sol e grade em perspectiva dos anos 80', holo: 'folha holográfica prateada que muda de cor', calor: 'manchas de câmera térmica com granulado', ouro: 'preto com filetes e pó de ouro',
    strass: 'rosa brilhante com strass e estrelas dos anos 2000',
    cyber: 'chapa de cantos cortados com listras de aviso (cyberpunk)', vhs: 'tela azul de videocassete', pixel: 'caixa de diálogo de videogame antigo', terminal: 'monitor de fósforo com código', matriz: 'letreiro de lâmpadas de LED',
    embarque: 'painel de aeroporto com plaquinhas', planta: 'papel azul de projeto, com medidas', feixe: 'cartão escuro com um feixe de luz que corre na borda (aplicativo de tecnologia)', relevo: 'superfície macia, com botões moldados nela',
    conversa: 'balão de aplicativo de mensagem', podcast: 'tocador de áudio com a onda da voz', telejornal: 'tarjas polidas de televisão', campeonato: 'tecido de camisa de time', mapa: 'mapa de ruas com rota e alfinete', planilha: 'células de uma planilha',
    riso: 'impressão de duas tintas desencontradas, com retícula', jornal: 'primeira página de jornal impresso', recado: 'papelzinho colorido de colar', album: 'cartão de álbum com fitas, costura e flores', recortes: 'papéis coloridos cortados à tesoura',
    lousa: 'quadro-negro com moldura de madeira', pincel: 'pincelada larga de tinta', aquarela: 'mancha de aquarela clara', grafite: 'muro com spray e tinta que escorre', gibi: 'quadrinho pop, com pontos', manga: 'mangá em preto e branco, com linhas de ação',
    cupom: 'papel de caixa registradora', ingresso: 'bilhete antigo com canhoto', bordado: 'remendo de brim costurado',
    suico: 'cor chapada e barras a 45 graus (design suíço)', bauhaus: 'azulejos de formas geométricas', memphis: 'estampas e rabiscos dos anos 90', deco: 'molduras e leques dourados (art déco)', botanico: 'cartão orgânico com folhas em volta',
    cinetico: 'faixas de setas que correm', viral: 'sem placa, letra de contorno grosso (vídeo curto)', fio: 'sem placa, letras finas e uma linha só (luxo)', gotico: 'preto com arcos góticos e lâminas', executivo: 'cartão branco com barra lateral (empresa)',
    nuvem: 'nuvem fofa com estrelas e arco-íris (infantil)', retrospecto: 'cor forte com formas onduladas que giram',
  },
  entrada: {
    sobe: 'desliza para cima', mascara: 'cada linha sobe por trás de uma borda', mola: 'salta, com elástico', corte: 'aparece em cortes secos, como colagem', digita: 'letra a letra', foco: 'do desfocado ao nítido',
    escreve: 'como escrito à mão', estica: 'esticado e rápido', embaralha: 'caracteres que se embaralham até formar o texto', abre: 'as letras se afastam devagar',
    glitch: 'com falhas de imagem', pisca: 'pisca até firmar, como uma lâmpada', vira: 'cada letra vira, como plaquinha', cai: 'cada letra cai e quica', onda: 'as letras chegam em onda', zoom: 'de muito grande ao tamanho certo', desliza: 'corre pelo lado',
  },
  acabamento: {
    liso: 'letras de cor chapada', neon: 'letras acesas, com brilho', contorno: 'letras com contorno grosso', chroma: 'com as cores separadas, como TV antiga', sobreposto: 'duas tintas desencontradas', dura: 'com sombra dura', relevo: 'moldadas na superfície', metal: 'com brilho de metal',
  },
  enfase: {
    marca: 'marca-texto por trás', caixa: 'caixa cheia por trás', sublinha: 'traço embaixo', cor: 'a palavra na cor de destaque', circulo: 'circulada à mão', italico: 'em itálico, na cor de destaque', degrade: 'letras em degradê', colchete: 'entre colchetes',
    brilho: 'a palavra acende', onda: 'linha ondulada embaixo', pincel: 'pincelada por trás', sombra: 'sombra colorida', raios: 'risquinhos em volta',
  },
  selo: { pilula: 'pílula', caixa: 'caixa reta', colchete: 'entre colchetes', fita: 'pedaço de fita', linha: 'com um fio ao lado', rabisco: 'sublinhado à mão', etiqueta: 'etiqueta de preço', carimbo: 'carimbo', dymo: 'fita de rotulador, em relevo', neon: 'moldura acesa', seta: 'com uma seta', balao: 'balão de fala', estrela: 'com uma estrela', ponto: 'com um ponto de cor', barra: 'com uma barrinha' },
  marca: { disco: 'disco', quadrado: 'quadrado', numero: 'números', rabisco: 'sinal feito à mão', traco: 'travessão', pixel: 'pixels', estrela: 'estrela', seta: 'seta', anel: 'anel', bolha: 'bolinha em volume', losango: 'losango', cruz: 'cruz', coracao: 'coração' },
  grafico: { macio: 'cantos arredondados', blocos: 'blocos retos', fino: 'linhas finas', rabisco: 'à mão', listrado: 'listrado', neon: 'linhas acesas', pontos: 'de pontinhos', hachura: 'riscados', relevo: 'em volume' },
  letra: {
    recorte: 'letras recortadas de revistas', vidro: 'dentro de um vidro', blocos: 'um bloco colorido por letra', mascara: 'revelada por uma tarja', selecao: 'dentro da caixa de seleção de um programa de design', eco: 'com contornos repetidos atrás',
    codigo: 'como uma linha de código', degrade: 'letras em degradê que se move', contorno: 'desenhada e pintada à mão', abre: 'letras espaçadas que se afastam', camadas: 'camadas coloridas atrás (anos 70)', janela: 'numa janela de computador antigo',
    cromo: 'cromo líquido', balao: 'letras de balão', gel: 'gel brilhante', neon: 'tubo de néon', sol: 'cromo dos anos 80 com o sol atrás', holo: 'adesivo holográfico', calor: 'cores de câmera térmica', ouro: 'ouro em volume', strass: 'cheia de strass',
    glitch: 'com falhas digitais', fitavhs: 'imagem de fita que treme', pixel: 'blocos de pixels', ascii: 'feita de caracteres de código', led: 'lâmpadas de LED', flap: 'plaquinhas de aeroporto que viram', planta: 'desenho técnico com medidas', brilho: 'um brilho corre por ela',
    relevo: 'moldada na superfície', fala: 'num balão de mensagem', onda: 'barras de áudio que formam a palavra', urgente: 'tarja de notícia urgente', camisa: 'como o nome na camisa do time', rota: 'com uma rota de mapa', celulas: 'uma célula por letra',
    riso: 'duas tintas impressas', jornal: 'manchete de jornal', notas: 'um papelzinho por letra', polaroid: 'uma foto por letra, num varal', tesoura: 'cortada à tesoura', giz: 'a giz', pincel: 'sobre uma pincelada', aquarela: 'pintada com aquarela', spray: 'grafite',
    gibi: 'numa explosão de quadrinhos', manga: 'com linhas de ação', cupom: 'impressa num cupom', ingresso: 'um bilhete por letra', bordado: 'bordada',
    suico: 'tarja vermelha com barras', bauhaus: 'um azulejo por letra', confete: 'estampada, com confete', deco: 'placa dourada art déco', ramos: 'com ramos em volta', cinetico: 'repetida em faixas que correm', viral: 'legenda gigante que acende', fio: 'fina, com uma linha',
    gotico: 'gótica de metal', arcoiris: 'adesivos com nuvens e arco-íris atrás', discos: 'com discos ondulados que giram',
  },
  textura: { nenhuma: 'sem textura', papel: 'fibras de papel', grao: 'granulado', grade: 'grade fina', pontos: 'pontos', pautado: 'folha pautada', reticula: 'retícula de impressão', varredura: 'linhas de televisão', tecido: 'trama de tecido', toner: 'falhas de fotocópia' },
  saida: { volta: 'faz a entrada ao contrário', some: 'desaparece', sobe: 'sobe', desce: 'cai', lado: 'sai pelo lado', encolhe: 'encolhe', desliga: 'desliga como uma TV', glitch: 'some com falhas', estoura: 'cresce e estoura', gira: 'sai girando' },
  som: { suave: 'discretos', papel: 'papel e fita', vidro: 'cristalinos', pop: 'estalos alegres', grave: 'batidas graves', digital: 'bipes', lapis: 'lápis e giz', cinema: 'graves de trailer', retro: 'sintetizador antigo', janela: 'cliques de computador antigo', neon: 'zumbido e estalos de luz', fliper: 'fliperama', metal: 'lâminas e metal', carimbo: 'carimbadas', spray: 'lata de spray', giz: 'giz na lousa', bolha: 'bolhas', placar: 'ginásio, com buzina', noticia: 'cordas de telejornal', magia: 'sininhos', flap: 'plaquinhas virando', impressora: 'impressora e papel' },
}
/** As opções de um template, com o que é cada uma. */
export const guiaKit = () =>
  (Object.keys(OPCOES_KIT) as (keyof typeof OPCOES_KIT)[]).map((p) => p + ': ' + (OPCOES_KIT[p] as readonly string[]).map((v) => v + ' (' + (DIZ[p] as Record<string, string>)[v] + ')').join('; ')).join('\n')
