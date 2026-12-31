// Motion Graphics → "Crie o template": o que a pessoa escolhe sobre o template que a Zivo IA vai criar (o estilo, a animação, as letras, as
// cores…). Tudo é opcional: o que fica vazio a IA decide, olhando a referência. Cada escolha vai por escrito no pedido (textoDirecao) e
// também vale por cima do que voltar (comDirecao): o que ela marcou, o template tem. As mesmas escolhas montam a prévia, antes de gastar.
import { brilho, contraste, coresNoPar, KITS, legivel, mistura, rgbDe, sobreCor, terceiraCor, type CoresKit, type EnfaseKit, type EntradaKit, type Esquema, type FichaKit, type PlacaKit, type SomKit, type TexturaKit } from './kits'

/** n = o nome na tela; d = uma linha que explica; ia = como a IA lê a escolha. */
interface Opcao<T extends string = string> {
  id: T
  n: string
  d: string
  ia: string
}
/** `kit` = o template pronto que mostra a opção na tela. */
type ComKit = Opcao & { kit: string }

export const PARTES_REF = [
  { id: 'cores', n: 'Cores', ia: 'as cores' },
  { id: 'letras', n: 'Letras', ia: 'as letras' },
  { id: 'formas', n: 'Formas', ia: 'as formas e os elementos gráficos' },
  { id: 'texturas', n: 'Texturas', ia: 'as texturas e os materiais' },
  { id: 'clima', n: 'Clima', ia: 'o clima' },
] as const
export type ParteRef = (typeof PARTES_REF)[number]['id']

export const ESTILOS_DIR = [
  { id: 'limpo', n: 'Limpo e moderno', d: 'Cartões claros e respiro', kit: 'painel', ia: 'limpo e moderno, como um bom aplicativo: poucos elementos, bastante respiro, hierarquia clara' },
  { id: 'minimo', n: 'Minimalista', d: 'Quase só as letras', kit: 'fio', ia: 'minimalista: quase só a tipografia, com um fio ou um ponto de cor, e nada sobrando' },
  { id: 'corporativo', n: 'Corporativo', d: 'Sóbrio e confiável', kit: 'executivo', ia: 'corporativo e confiável: sóbrio, bem alinhado, cores contidas' },
  { id: 'tecnologico', n: 'Tecnológico', d: 'Luz e interface', kit: 'feixe', ia: 'tecnológico: escuro, linhas de luz e detalhes de interface' },
  { id: 'esportivo', n: 'Esportivo', d: 'Rápido e com garra', kit: 'campeonato', ia: 'esportivo: inclinado, rápido, de alto contraste, com garra' },
  { id: 'elegante', n: 'Elegante', d: 'Fino, com espaço', kit: 'deco', ia: 'elegante, de luxo: letras finas ou com serifa, muito espaço, detalhes delicados' },
  { id: 'editorial', n: 'Editorial', d: 'Página de revista', kit: 'revista', ia: 'editorial, como uma revista: tipografia grande, fios finos, grade de página' },
  { id: 'divertido', n: 'Divertido', d: 'Cores e formas soltas', kit: 'memphis', ia: 'divertido e alegre: cores vivas, formas soltas, movimento elástico' },
  { id: 'mao', n: 'Feito à mão', d: 'Lápis e rabisco', kit: 'caderno', ia: 'feito à mão: traço irregular, rabiscos, papel' },
  { id: 'colagem', n: 'Colagem', d: 'Papel, fita e recorte', kit: 'dossie', ia: 'colagem: recortes de papel, fita adesiva, camadas, animação em poucos quadros' },
  { id: 'retro', n: 'Retrô', d: 'Anos 60 a 90', kit: 'retro', ia: 'retrô: referências das décadas de 60 a 90, nas cores e nas letras delas' },
  { id: 'gamer', n: 'Gamer', d: 'Néon e transmissão', kit: 'neon', ia: 'gamer: néon no escuro, brilho, energia de transmissão ao vivo' },
  { id: 'urbano', n: 'Urbano', d: 'Muro, spray, atitude', kit: 'grafite', ia: 'urbano: muro, spray, adesivo, atitude de rua' },
  { id: 'natural', n: 'Natural', d: 'Folhas e tons de terra', kit: 'botanico', ia: 'natural e orgânico: folhas, tons de terra, formas e texturas suaves' },
  { id: 'cinema', n: 'Cinema', d: 'Escuro e dramático', kit: 'cinema', ia: 'de cinema: escuro, letras espaçadas, luz, movimento lento e dramático' },
  { id: 'infantil', n: 'Infantil', d: 'Fofo e arredondado', kit: 'nuvem', ia: 'infantil: fofo, arredondado, cores de brinquedo' },
] satisfies ComKit[]

export const ANIMACOES_DIR: (Opcao & { entradas: EntradaKit[] })[] = [
  { id: 'suave', n: 'Suave', d: 'Desliza e assenta', entradas: ['sobe', 'foco', 'mascara'], ia: 'suave: tudo desliza e assenta sem pressa' },
  { id: 'elastica', n: 'Elástica', d: 'Salta e quica', entradas: ['mola', 'cai', 'estica'], ia: 'elástica: tudo salta, estica e quica' },
  { id: 'seca', n: 'Rápida e seca', d: 'Cortes e batidas', entradas: ['corte', 'zoom', 'estica'], ia: 'rápida e seca: cortes e batidas, sem desaceleração longa' },
  { id: 'deslizando', n: 'Deslizando', d: 'Entra pelo lado', entradas: ['desliza', 'estica'], ia: 'deslizando: tudo corre e entra pelo lado' },
  { id: 'revela', n: 'Por trás da linha', d: 'Surge de uma borda', entradas: ['mascara', 'abre'], ia: 'revelada: cada linha surge por trás de uma borda' },
  { id: 'cinema', n: 'De cinema', d: 'Foco e aproximação', entradas: ['foco', 'zoom', 'abre'], ia: 'de cinema: foco que se acerta, aproximação lenta' },
  { id: 'letras', n: 'Letra por letra', d: 'Uma de cada vez', entradas: ['onda', 'vira', 'cai'], ia: 'letra por letra: cada uma chega no seu tempo' },
  { id: 'digitada', n: 'Digitada', d: 'Como num teclado', entradas: ['digita'], ia: 'digitada, com cursor' },
  { id: 'escrita', n: 'Escrita à mão', d: 'O traço aparece', entradas: ['escreve'], ia: 'escrita à mão: o traço aparece aos poucos' },
  { id: 'falha', n: 'Com falhas', d: 'Interferência', entradas: ['glitch', 'embaralha', 'pisca'], ia: 'com falhas de imagem, interferência e caracteres trocados' },
]
export const ENERGIAS_DIR = [
  { id: 'calma', n: 'Calma', ia: 'calma: poucas coisas se mexem, e devagar' },
  { id: 'viva', n: 'Equilibrada', ia: 'equilibrada: viva sem cansar' },
  { id: 'forte', n: 'Intensa', ia: 'intensa: muito movimento, com batida' },
] as const

const ALTAS = ['bebas', 'anton', 'oswald', 'barlowcond', 'teko', 'fjalla', 'bigshoulders', 'sairacond', 'sairaextra', 'specialcond', 'robotocond', 'archivonarrow', 'staatliches']
const REDONDAS = ['fredoka', 'nunito', 'baloo', 'quicksand', 'varela', 'comfortaa', 'lilita', 'titan', 'paytone', 'chewy', 'bagel', 'modak']
/** As fontes dos títulos de cada jeito de letra (ids de fontesMo.ts, a primeira é a da tela) e, quando ele depende disso, a grossura. */
export const LETRAS_DIR: (Opcao & { fontes: string[]; peso?: [number, number] })[] = [
  { id: 'fortes', n: 'Fortes', d: 'Grossas e largas', fontes: ['archivoblack', 'dela', 'unbounded', 'montserrat', 'poppins', 'rubik', 'russo', 'passion', 'alfaslab', 'paytone', 'specialexp', 'bowlby', 'titan', 'epilogue', 'archivo', 'inter', 'anton'], peso: [700, 900], ia: 'fortes: grossas e largas' },
  { id: 'altas', n: 'Altas', d: 'Estreitas, de cartaz', fontes: ALTAS, ia: 'altas e estreitas, de cartaz' },
  { id: 'modernas', n: 'Modernas', d: 'Sem serifa, limpas', fontes: ['geist', 'inter', 'poppins', 'jakarta', 'space', 'manrope', 'outfit', 'sora', 'urbanist', 'figtree', 'onest', 'hanken', 'bricolage', 'funnel', 'intertight', 'redhat', 'epilogue', 'dmsans', 'montserrat', 'lexend', 'syne', 'spartan', 'plexsans', 'worksans', 'archivo', 'kanit', 'barlow', 'rubik', 'raleway', 'jost'], ia: 'modernas, sem serifa' },
  { id: 'serifa', n: 'Com serifa', d: 'Clássicas, de livro', fontes: ['playfair', 'dmserif', 'instrument', 'fraunces', 'abril', 'bodoni', 'prata', 'gloock', 'youngserif', 'cormorant', 'cinzel', 'marcellus', 'oldstandard', 'lora', 'ebgaramond', 'newsreader', 'crimson', 'merriweather', 'baskerville', 'robotoslab', 'zillaslab', 'cinzeldeco'], ia: 'com serifa, clássicas' },
  { id: 'mao', n: 'Escritas à mão', d: 'Pincel e caneta', fontes: ['caveatbrush', 'marker', 'caveat', 'pacifico', 'kaushan', 'satisfy', 'dancing', 'yellowtail', 'rocksalt', 'amatic', 'gochi', 'patrick', 'knewave', 'sedgwick', 'covered', 'shadows', 'indie', 'mrdafoe', 'reenie', 'architects', 'schoolbell', 'homemade', 'kalam', 'greatvibes', 'sacramento', 'parisienne', 'allura', 'comicneue', 'gaegu'], ia: 'escritas à mão' },
  { id: 'redondas', n: 'Arredondadas', d: 'Macias e simpáticas', fontes: REDONDAS, ia: 'arredondadas, macias' },
  { id: 'finas', n: 'Finas', d: 'Leves e delicadas', fontes: ['jost', 'josefin', 'raleway', 'outfit', 'urbanist', 'inter', 'montserrat', 'poiret', 'cormorant', 'worksans', 'geist'], peso: [100, 300], ia: 'finas e leves' },
  { id: 'codigo', n: 'De código', d: 'Todas da mesma largura', fontes: ['jetbrains', 'spacemono', 'plexmono', 'geistmono', 'firacode', 'robotomono', 'courier', 'specialelite', 'vt323', 'sharetech', 'dotgothic', 'chakra', 'oxanium', 'orbitron'], ia: 'de código ou de máquina de escrever' },
  { id: 'decorativas', n: 'Decorativas', d: 'De estilo único', fontes: ['lobster', 'righteous', 'bungee', 'bangers', 'monoton', 'shrikhand', 'limelight', 'rye', 'pirata', 'unifraktur', 'unifrakturcook', 'grenze', 'pressstart', 'silkscreen', 'jersey', 'tiltneon', 'audiowide', 'michroma', 'krona', 'syncopate', 'graduate', 'reggae', 'blackops', 'rubikmono', 'chango', 'cabinsketch', 'fredericka', 'stardos', 'wetpaint', 'spraypaint', 'doto', 'poiret', 'orbitron'], ia: 'decorativas, de estilo marcante' },
]

export const FUNDOS_DIR: (Opcao & { placas: PlacaKit[]; kit: string })[] = [
  { id: 'cartoes', n: 'Cartões', d: 'Placas lisas', kit: 'painel', placas: ['solida', 'executivo', 'feixe', 'relevo', 'conversa', 'retrospecto', 'mapa', 'nuvem'], ia: 'cartões lisos' },
  { id: 'vidro', n: 'Vidro', d: 'Translúcido, com reflexo', kit: 'vidro', placas: ['vidro', 'opala', 'aero', 'podcast'], ia: 'placas de vidro' },
  { id: 'papel', n: 'Papel', d: 'Rasgado, colado, impresso', kit: 'dossie', placas: ['papel', 'album', 'recado', 'recortes', 'riso', 'jornal', 'cupom', 'ingresso', 'aquarela', 'rabisco'], ia: 'papel' },
  { id: 'faixas', n: 'Faixas', d: 'Tarjas em movimento', kit: 'impacto', placas: ['faixa', 'cinetico', 'telejornal', 'pincel', 'embarque', 'campeonato'], ia: 'faixas e tarjas' },
  { id: 'contorno', n: 'Contorno forte', d: 'Traço grosso, cor chapada', kit: 'bloco', placas: ['contorno', 'gibi', 'memphis', 'bauhaus', 'manga', 'grafite', 'bordado', 'listras'], ia: 'blocos de contorno forte' },
  { id: 'telas', n: 'Telas', d: 'Janelas e painéis', kit: 'janela', placas: ['janela', 'tecnica', 'terminal', 'cyber', 'pixel', 'vhs', 'matriz', 'planta', 'planilha'], ia: 'telas, janelas e painéis' },
  { id: 'luz', n: 'Luz', d: 'Degradê, néon e metal', kit: 'aurora', placas: ['degrade', 'neon', 'synth', 'calor', 'holo', 'cromo', 'balao', 'strass'], ia: 'luz: degradês, néon e metal' },
  { id: 'linhas', n: 'Linhas finas', d: 'Fios e molduras', kit: 'revista', placas: ['linhas', 'suico', 'deco', 'ouro', 'botanico', 'gotico'], ia: 'página lisa com fios finos e molduras' },
  { id: 'nada', n: 'Só o texto', d: 'Direto sobre o vídeo', kit: 'viral', placas: ['nada', 'viral', 'fio'], ia: 'só o texto, sem placa' },
]

export const CANTOS_DIR = [
  { id: 'retos', n: 'Retos', raio: 0, ia: 'cantos retos' },
  { id: 'suaves', n: 'Suaves', raio: 14, ia: 'cantos levemente arredondados' },
  { id: 'redondos', n: 'Redondos', raio: 36, ia: 'cantos bem arredondados' },
] as const
export const ENFASES_DIR: { id: EnfaseKit; n: string }[] = [
  { id: 'marca', n: 'Marca-texto' }, { id: 'caixa', n: 'Caixa' }, { id: 'cor', n: 'Outra cor' }, { id: 'sublinha', n: 'Sublinhado' }, { id: 'circulo', n: 'Círculo' }, { id: 'degrade', n: 'Degradê' },
  { id: 'brilho', n: 'Brilho' }, { id: 'pincel', n: 'Pincelada' }, { id: 'onda', n: 'Onda' }, { id: 'raios', n: 'Raios' }, { id: 'italico', n: 'Itálico' }, { id: 'sombra', n: 'Sombra' }, { id: 'colchete', n: 'Colchetes' },
]
export const TEXTURAS_DIR: { id: TexturaKit; n: string }[] = [
  { id: 'nenhuma', n: 'Lisa' }, { id: 'papel', n: 'Papel' }, { id: 'grao', n: 'Granulado' }, { id: 'pontos', n: 'Pontos' }, { id: 'grade', n: 'Grade' },
  { id: 'reticula', n: 'Retícula' }, { id: 'pautado', n: 'Caderno' }, { id: 'varredura', n: 'TV antiga' }, { id: 'tecido', n: 'Tecido' }, { id: 'toner', n: 'Xerox' },
]
export const ELEMENTOS_DIR = [
  { id: 'geometricos', n: 'Geométricos', ia: 'geométricos: círculos, triângulos, cruzes, arcos, tramas' },
  { id: 'organicos', n: 'Orgânicos', ia: 'orgânicos: manchas, ondas, folhas, curvas soltas' },
  { id: 'rabiscos', n: 'Rabiscos', ia: 'rabiscos feitos à mão: setas, espirais, estrelas, sublinhados' },
  { id: 'assunto', n: 'Do meu assunto', ia: 'símbolos simples do assunto da pessoa' },
  { id: 'nao', n: 'Sem elementos', ia: '' },
] as const
export const SONS_DIR: { id: SomKit; n: string }[] = [
  { id: 'suave', n: 'Suaves' }, { id: 'pop', n: 'Estalos' }, { id: 'grave', n: 'Batidas' }, { id: 'cinema', n: 'Cinema' }, { id: 'vidro', n: 'Cristal' }, { id: 'digital', n: 'Digitais' }, { id: 'magia', n: 'Magia' }, { id: 'bolha', n: 'Bolhas' },
  { id: 'papel', n: 'Papel' }, { id: 'lapis', n: 'Lápis' }, { id: 'giz', n: 'Giz' }, { id: 'carimbo', n: 'Carimbo' }, { id: 'spray', n: 'Spray' }, { id: 'impressora', n: 'Impressora' }, { id: 'janela', n: 'Cliques' }, { id: 'flap', n: 'Plaquinhas' },
  { id: 'neon', n: 'Néon' }, { id: 'metal', n: 'Metal' }, { id: 'retro', n: 'Sintetizador' }, { id: 'fliper', n: 'Fliperama' }, { id: 'placar', n: 'Estádio' }, { id: 'noticia', n: 'Telejornal' },
]

export interface DirecaoKit {
  /** O que vem da referência (vazio = tudo) e quão perto dela. */
  copiar: ParteRef[]
  fiel: '' | 'igual' | 'livre'
  estilo: string
  anim: string
  energia: string
  quadros: '' | 'liso' | 'mao'
  letra: string
  caixa: '' | 'alta' | 'normal'
  /** A primária, a secundária e a terciária da pessoa (null = as da referência, ou as que a IA achar melhores). */
  cores: Esquema | null
  luz: '' | 'claro' | 'escuro' | 'cor'
  fundo: string
  cantos: string
  enfase: string
  textura: string
  elementos: string
  som: string
}
export const SEM_DIRECAO: DirecaoKit = { copiar: [], fiel: '', estilo: '', anim: '', energia: '', quadros: '', letra: '', caixa: '', cores: null, luz: '', fundo: '', cantos: '', enfase: '', textura: '', elementos: '', som: '' }

/** As partes da direção, na ordem da tela, e os campos de cada uma. */
export const SECOES_DIR = [
  { id: 'estilo', n: 'Estilo', campos: ['estilo'] },
  { id: 'animacao', n: 'Animação', campos: ['anim', 'energia', 'quadros'] },
  { id: 'letras', n: 'Letras', campos: ['letra', 'caixa'] },
  { id: 'cores', n: 'Cores', campos: ['cores', 'luz'] },
  { id: 'fundo', n: 'Fundo', campos: ['fundo', 'cantos', 'textura'] },
  { id: 'detalhes', n: 'Detalhes', campos: ['enfase', 'elementos'] },
  { id: 'sons', n: 'Sons', campos: ['som'] },
] as const satisfies readonly { id: string; n: string; campos: readonly (keyof DirecaoKit)[] }[]
export type SecaoDir = (typeof SECOES_DIR)[number]['id']

const LUZES = { claro: 'Fundo claro', escuro: 'Fundo escuro', cor: 'Fundo colorido' } as const
const CAIXAS = { alta: 'Maiúsculas', normal: 'Normais' } as const
const QUADROS = { liso: 'Lisa', mao: 'Quadro a quadro' } as const
const de = <T extends { id: string }>(xs: readonly T[], id: string): T | undefined => xs.find((x) => x.id === id)

const ESCOLHIDO: { [K in keyof DirecaoKit]: (d: DirecaoKit) => string | undefined } = {
  copiar: (d) => (d.copiar.length ? PARTES_REF.filter((p) => d.copiar.includes(p.id)).map((p) => p.n).join(', ') : undefined),
  fiel: (d) => (d.fiel === 'igual' ? 'Bem parecido' : d.fiel === 'livre' ? 'Só a ideia' : undefined),
  estilo: (d) => de(ESTILOS_DIR, d.estilo)?.n,
  anim: (d) => de(ANIMACOES_DIR, d.anim)?.n,
  energia: (d) => de(ENERGIAS_DIR, d.energia)?.n,
  quadros: (d) => d.quadros && QUADROS[d.quadros],
  letra: (d) => de(LETRAS_DIR, d.letra)?.n,
  caixa: (d) => d.caixa && CAIXAS[d.caixa],
  cores: (d) => (d.cores ? 'As minhas' : undefined),
  luz: (d) => d.luz && LUZES[d.luz],
  fundo: (d) => de(FUNDOS_DIR, d.fundo)?.n,
  cantos: (d) => {
    const c = de(CANTOS_DIR, d.cantos)
    return c && 'Cantos ' + c.n.toLowerCase()
  },
  enfase: (d) => de(ENFASES_DIR, d.enfase)?.n,
  textura: (d) => de(TEXTURAS_DIR, d.textura)?.n,
  elementos: (d) => de(ELEMENTOS_DIR, d.elementos)?.n,
  som: (d) => de(SONS_DIR, d.som)?.n,
}
/** O que ela escolheu numa parte ('' = nada: a IA decide). */
export const escolhidoEm = (s: SecaoDir, d: DirecaoKit): string =>
  de(SECOES_DIR, s)!
    .campos.map((c) => ESCOLHIDO[c](d))
    .filter(Boolean)
    .join(' · ')
/** A parte volta para a IA. */
export const semEscolha = (s: SecaoDir): Partial<DirecaoKit> => Object.fromEntries(de(SECOES_DIR, s)!.campos.map((c) => [c, SEM_DIRECAO[c]]))
export const quantasEscolhas = (d: DirecaoKit) => SECOES_DIR.filter((s) => escolhidoEm(s.id, d)).length

const HEX = /^#[0-9a-f]{6}$/i
/** O que ficou guardado no navegador, conferido campo a campo. */
export function direcaoGuardada(x: unknown): DirecaoKit {
  const o = (x ?? {}) as Partial<Record<keyof DirecaoKit, unknown>>
  const um = <T extends string>(v: unknown, ids: readonly T[]): T | '' => (ids.includes(v as T) ? (v as T) : '')
  const ids = (xs: readonly { id: string }[]) => xs.map((q) => q.id)
  return {
    copiar: Array.isArray(o.copiar) ? PARTES_REF.map((p) => p.id).filter((p) => (o.copiar as unknown[]).includes(p)) : [],
    fiel: um(o.fiel, ['igual', 'livre']),
    estilo: um(o.estilo, ids(ESTILOS_DIR)),
    anim: um(o.anim, ids(ANIMACOES_DIR)),
    energia: um(o.energia, ids(ENERGIAS_DIR)),
    quadros: um(o.quadros, ['liso', 'mao']),
    letra: um(o.letra, ids(LETRAS_DIR)),
    caixa: um(o.caixa, ['alta', 'normal']),
    cores: Array.isArray(o.cores) && (o.cores.length === 2 || o.cores.length === 3) && o.cores.every((c) => typeof c === 'string' && HEX.test(c)) ? (o.cores as Esquema) : null,
    luz: um(o.luz, ['claro', 'escuro', 'cor']),
    fundo: um(o.fundo, ids(FUNDOS_DIR)),
    cantos: um(o.cantos, ids(CANTOS_DIR)),
    enfase: um(o.enfase, ids(ENFASES_DIR)),
    textura: um(o.textura, ids(TEXTURAS_DIR)),
    elementos: um(o.elementos, ids(ELEMENTOS_DIR)),
    som: um(o.som, ids(SONS_DIR)),
  }
}

// ---------- para a IA ----------

/** As escolhas por escrito. temRef = há imagens da referência no pedido. */
export function textoDirecao(d: DirecaoKit, temRef: boolean): string {
  const ls: string[] = []
  const diz = (nome: string, v: string | false | undefined | null) => v && ls.push('- ' + nome + ': ' + v)
  if (temRef) {
    diz('Quão perto da referência', d.fiel === 'igual' ? 'bem parecido; quem conhece a peça reconhece na hora' : d.fiel === 'livre' ? 'só a ideia dela; o resto é livre' : null)
    const [sim, nao] = [true, false].map((v) => PARTES_REF.filter((p) => d.copiar.includes(p.id) === v).map((p) => p.ia))
    diz('O que tirar da referência', d.copiar.length > 0 && nao.length > 0 && 'só ' + sim.join(', ') + '. O resto (' + nao.join(', ') + ') não precisa lembrar a peça')
  }
  diz('Estilo', de(ESTILOS_DIR, d.estilo)?.ia)
  const a = de(ANIMACOES_DIR, d.anim)
  diz('Animação', a && a.ia + ' (em "entrada", use ' + a.entradas.join(' ou ') + ')')
  diz('Energia', de(ENERGIAS_DIR, d.energia)?.ia)
  diz('Movimento', d.quadros === 'liso' ? 'liso (quadros = 0)' : d.quadros === 'mao' ? 'quadro a quadro, como animação feita à mão (quadros = 12)' : null)
  const l = de(LETRAS_DIR, d.letra)
  diz('Letras dos títulos', l && l.ia + ' (ids: ' + l.fontes.join(', ') + ')' + (l.peso ? ', com peso de ' + l.peso.join(' a ') : ''))
  diz('Títulos', d.caixa === 'alta' ? 'em maiúsculas' : d.caixa === 'normal' ? 'em maiúsculas e minúsculas normais' : null)
  diz('Cores', d.cores && 'as da pessoa: ' + d.cores[0] + ' (a primária: destaque), ' + d.cores[1] + ' (a secundária: destaque2) e ' + terceiraCor(d.cores) + ' (a terciária, dos detalhes: extra). O fundo e a tinta combinam com elas')
  diz('Fundo dos textos', d.luz === 'claro' ? 'claro, com letras escuras' : d.luz === 'escuro' ? 'escuro, com letras claras' : d.luz === 'cor' ? 'de uma cor viva' : null)
  const f = de(FUNDOS_DIR, d.fundo)
  diz('Placa', f && f.ia + ' (em "placa", use ' + f.placas.join(' ou ') + ')')
  const c = de(CANTOS_DIR, d.cantos)
  diz('Cantos', c && c.ia + ' (raio = ' + c.raio + ')')
  diz('Textura', d.textura)
  diz('Palavra importante', d.enfase && 'enfase = ' + d.enfase)
  diz('Elementos gráficos', d.elementos === 'nao' ? 'nenhum (formas = lista vazia)' : de(ELEMENTOS_DIR, d.elementos)?.ia)
  diz('Sons', d.som && 'som = ' + d.som)
  return ls.join('\n')
}

/** O que mudar num template para criar variações dele. */
export const MUDANCAS_KIT = [
  { id: 'ousado', n: 'Mais ousado', ia: 'mais ousado: contraste maior, letras maiores e mais fortes, movimento mais marcante' },
  { id: 'limpo', n: 'Mais limpo', ia: 'mais limpo: menos enfeites, mais respiro, movimento discreto' },
  { id: 'cores', n: 'Outras cores', ia: 'outra combinação de cores, mantendo o resto' },
  { id: 'letras', n: 'Outras letras', ia: 'outras letras, mantendo as cores e a placa' },
  { id: 'animacao', n: 'Outra animação', ia: 'outro jeito de entrar e de sair, com sons que combinam, mantendo o visual' },
  { id: 'fundo', n: 'Outro fundo', ia: 'outra placa e outra textura, mantendo as cores e as letras' },
] as const
export type MudancaKit = (typeof MUDANCAS_KIT)[number]['id']
export const textoMudancas = (ids: readonly MudancaKit[], livre = '') =>
  [...MUDANCAS_KIT.filter((m) => ids.includes(m.id)).map((m) => '- ' + m.ia), livre.trim() && '- Nas palavras da pessoa: ' + livre.trim()].filter(Boolean).join('\n') ||
  '- Livre: a mesma identidade por outros caminhos (a placa, a letra, a animação ou o jeito das cores)'

// ---------- por cima do que voltou, e na prévia ----------

const PRETO = '#0f0e16'
const croma = (h: string) => {
  const c = rgbDe(h)
  return (Math.max(...c) - Math.min(...c)) / 255
}
/** As cores com o fundo claro, escuro ou colorido que ela pediu; o texto continua legível. */
export function comLuz(c: CoresKit, luz: DirecaoKit['luz']): CoresKit {
  if (!luz) return c
  const b = brilho(c.fundo)
  let { fundo, tinta, destaque, destaque2 } = c
  if (luz === 'claro' && b < 0.5) {
    ;[fundo, tinta] = brilho(tinta) > 0.6 ? [tinta, fundo] : [mistura(fundo, '#ffffff', 0.92), mistura(fundo, PRETO, 0.6)]
  } else if (luz === 'escuro' && b > 0.12) {
    ;[fundo, tinta] = brilho(tinta) < 0.1 ? [tinta, fundo] : [mistura(fundo, PRETO, 0.88), mistura(fundo, '#ffffff', 0.9)]
    if (brilho(fundo) > 0.12) fundo = mistura(fundo, PRETO, 0.7)
  } else if (luz === 'cor' && croma(fundo) < 0.4) {
    const viva = [destaque, destaque2, c.extra].find((x) => croma(x) >= 0.4)
    if (viva) {
      const antes = fundo
      fundo = viva
      tinta = sobreCor(viva)
      const outros = [destaque, destaque2, c.extra, antes, tinta].filter((x) => x !== viva && contraste(x, viva) >= 1.8)
      destaque = outros[0] ?? tinta
      destaque2 = outros[1] ?? tinta
    }
  } else return c
  return { ...c, fundo, tinta: legivel(tinta, fundo, 7), destaque, destaque2 }
}

/** O que faz uma placa parecer ela mesma: a transparência, o contorno e os cantos do template pronto que a usa. */
const jeitoDaPlaca = (placa: PlacaKit) => {
  const k = KITS.find((x) => x.placa === placa)
  return k && { opaco: k.opaco, traco: k.traco, raio: k.raio }
}
/** O template com o que a pessoa escolheu. i = qual das opções (0, 1, 2): quando a escolha dela aceita mais de um jeito, cada uma leva o seu. */
export function comDirecao(k: FichaKit, d: DirecaoKit, i = 0): FichaKit {
  const n = { ...k, fontes: { ...k.fontes }, pesos: { ...k.pesos } }
  const dela = <T>(atual: T, xs: readonly T[] | undefined): T => (!xs || xs.includes(atual) ? atual : xs[i % xs.length])
  const placa = dela(n.placa, de(FUNDOS_DIR, d.fundo)?.placas)
  if (placa !== n.placa) Object.assign(n, { placa }, jeitoDaPlaca(placa))
  n.entrada = dela(n.entrada, de(ANIMACOES_DIR, d.anim)?.entradas)
  if (d.quadros) n.quadros = d.quadros === 'mao' ? 12 : 0
  const l = de(LETRAS_DIR, d.letra)
  if (l) {
    n.fontes.titulo = dela(n.fontes.titulo, l.fontes)
    if (l.peso) n.pesos.titulo = Math.max(l.peso[0], Math.min(l.peso[1], n.pesos.titulo))
  }
  if (d.caixa) n.caixa = d.caixa === 'alta'
  n.cores = comLuz(n.cores, d.luz)
  if (d.cores) n.cores = coresNoPar(n.cores, d.cores)
  const c = de(CANTOS_DIR, d.cantos)
  if (c) n.raio = c.raio
  if (d.enfase) n.enfase = d.enfase as EnfaseKit
  if (d.textura) n.textura = d.textura as TexturaKit
  if (d.som) n.som = d.som as SomKit
  if (d.elementos === 'nao') delete n.formas
  return n
}

/** Um template pronto com as escolhas dela: a prévia do caminho, enquanto a IA não cria o dela. ref = as cores medidas na referência. */
export function kitDaDirecao(d: DirecaoKit, ref: readonly string[] = [], i = 0): FichaKit {
  const pronto = de(ESTILOS_DIR, d.estilo)?.kit ?? de(FUNDOS_DIR, d.fundo)?.kit ?? 'aurora'
  const { grupo: _, ...base } = KITS.find((k) => k.id === pronto) ?? KITS[0]
  const daRef = !d.cores && ref.length > 1 && (!d.copiar.length || d.copiar.includes('cores'))
  return comDirecao({ ...base, id: 'previa', cores: daRef ? coresNoPar(base.cores, [ref[0], ref[1], ref[2]]) : base.cores }, d, i)
}
