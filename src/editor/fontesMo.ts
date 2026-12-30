// As fontes do editor (motions, legendas, abertura e miniatura): a lista, os pesos de cada uma e a chegada delas pelo Google Fonts.
const RESERVA = '"Poppins","Segoe UI",Arial,sans-serif'

/** As categorias da lista de fontes, na ordem em que aparecem. */
export const MO_FONTE_CATS = [
  ['sans', 'Modernas'],
  ['impacto', 'Impacto e condensadas'],
  ['serif', 'Com serifa'],
  ['mao', 'Manuscritas'],
  ['display', 'Decorativas'],
  ['mono', 'Monoespaçadas'],
] as const
export type CatFonte = (typeof MO_FONTE_CATS)[number][0]
export interface FonteMo {
  id: string
  /** Nome na lista. */
  n: string
  /** Família no Google Fonts (e no CSS). */
  fam: string
  c: CatFonte
  /** Os pesos que ela tem (100 a 900). */
  pesos: number[]
  /** Tem o itálico desenhado (sem ele, o navegador só inclina as letras). */
  ital?: boolean
}
/** O nome de cada peso (variação da fonte). */
export const NOMES_PESO: Record<number, string> = { 100: 'Thin', 200: 'ExtraLight', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold', 900: 'Black' }
/** O peso que a fonte tem mais perto do pedido (no empate, o mais grosso). */
export function pesoPerto(f: FonteMo, w: number): number {
  return f.pesos.reduce((a, b) => (Math.abs(b - w) <= Math.abs(a - w) ? b : a))
}
// [id, família, categoria, nome na lista (se diferente da família)] — os 9 primeiros ids não mudam (já gravados em motions)
const LISTA: [string, string, CatFonte, string?][] = [
  ['poppins', 'Poppins', 'sans'],
  ['inter', 'Inter', 'sans'],
  ['montserrat', 'Montserrat', 'sans'],
  ['jakarta', 'Plus Jakarta Sans', 'sans', 'Jakarta'],
  ['space', 'Space Grotesk', 'sans'],
  ['oswald', 'Oswald', 'impacto'],
  ['bebas', 'Bebas Neue', 'impacto'],
  ['playfair', 'Playfair Display', 'serif', 'Playfair'],
  ['caveat', 'Caveat', 'mao'],
  // modernas
  ['dmsans', 'DM Sans', 'sans'],
  ['manrope', 'Manrope', 'sans'],
  ['outfit', 'Outfit', 'sans'],
  ['sora', 'Sora', 'sans'],
  ['urbanist', 'Urbanist', 'sans'],
  ['lexend', 'Lexend', 'sans'],
  ['figtree', 'Figtree', 'sans'],
  ['rubik', 'Rubik', 'sans'],
  ['nunito', 'Nunito', 'sans'],
  ['worksans', 'Work Sans', 'sans'],
  ['raleway', 'Raleway', 'sans'],
  ['lato', 'Lato', 'sans'],
  ['opensans', 'Open Sans', 'sans'],
  ['roboto', 'Roboto', 'sans'],
  ['archivo', 'Archivo', 'sans'],
  ['redhat', 'Red Hat Display', 'sans'],
  ['kanit', 'Kanit', 'sans'],
  ['barlow', 'Barlow', 'sans'],
  ['josefin', 'Josefin Sans', 'sans'],
  ['quicksand', 'Quicksand', 'sans'],
  ['mulish', 'Mulish', 'sans'],
  ['syne', 'Syne', 'sans'],
  ['spartan', 'League Spartan', 'sans'],
  ['epilogue', 'Epilogue', 'sans'],
  ['onest', 'Onest', 'sans'],
  ['geist', 'Geist', 'sans'],
  ['hanken', 'Hanken Grotesk', 'sans'],
  ['bricolage', 'Bricolage Grotesque', 'sans', 'Bricolage'],
  ['funnel', 'Funnel Display', 'sans'],
  ['unbounded', 'Unbounded', 'sans'],
  ['intertight', 'Inter Tight', 'sans'],
  ['jost', 'Jost', 'sans'],
  ['plexsans', 'IBM Plex Sans', 'sans', 'Plex Sans'],
  ['rajdhani', 'Rajdhani', 'sans'],
  ['varela', 'Varela Round', 'sans'],
  ['comfortaa', 'Comfortaa', 'sans'],
  // impacto e condensadas
  ['anton', 'Anton', 'impacto'],
  ['archivoblack', 'Archivo Black', 'impacto'],
  ['barlowcond', 'Barlow Condensed', 'impacto'],
  ['teko', 'Teko', 'impacto'],
  ['fjalla', 'Fjalla One', 'impacto'],
  ['bigshoulders', 'Big Shoulders Display', 'impacto', 'Big Shoulders'],
  ['staatliches', 'Staatliches', 'impacto'],
  ['russo', 'Russo One', 'impacto'],
  ['passion', 'Passion One', 'impacto'],
  ['titan', 'Titan One', 'impacto'],
  ['luckiest', 'Luckiest Guy', 'impacto'],
  ['alfaslab', 'Alfa Slab One', 'impacto'],
  ['robotocond', 'Roboto Condensed', 'impacto'],
  ['sairacond', 'Saira Condensed', 'impacto'],
  ['archivonarrow', 'Archivo Narrow', 'impacto'],
  ['sairaextra', 'Saira Extra Condensed', 'impacto'],
  ['specialexp', 'Special Gothic Expanded One', 'impacto', 'Special Gothic larga'],
  ['specialcond', 'Special Gothic Condensed One', 'impacto', 'Special Gothic estreita'],
  ['dela', 'Dela Gothic One', 'impacto', 'Dela Gothic'],
  ['lilita', 'Lilita One', 'impacto'],
  ['paytone', 'Paytone One', 'impacto'],
  ['londrina', 'Londrina Solid', 'impacto'],
  ['bigstencil', 'Big Shoulders Stencil', 'impacto'],
  // com serifa
  ['merriweather', 'Merriweather', 'serif'],
  ['lora', 'Lora', 'serif'],
  ['dmserif', 'DM Serif Display', 'serif', 'DM Serif'],
  ['abril', 'Abril Fatface', 'serif'],
  ['baskerville', 'Libre Baskerville', 'serif', 'Baskerville'],
  ['cormorant', 'Cormorant Garamond', 'serif', 'Cormorant'],
  ['bodoni', 'Bodoni Moda', 'serif'],
  ['fraunces', 'Fraunces', 'serif'],
  ['cinzel', 'Cinzel', 'serif'],
  ['prata', 'Prata', 'serif'],
  ['robotoslab', 'Roboto Slab', 'serif'],
  ['zillaslab', 'Zilla Slab', 'serif'],
  ['ebgaramond', 'EB Garamond', 'serif'],
  ['crimson', 'Crimson Pro', 'serif'],
  ['instrument', 'Instrument Serif', 'serif'],
  ['newsreader', 'Newsreader', 'serif'],
  ['gloock', 'Gloock', 'serif'],
  ['oldstandard', 'Old Standard TT', 'serif', 'Old Standard'],
  ['youngserif', 'Young Serif', 'serif'],
  ['marcellus', 'Marcellus', 'serif'],
  ['cinzeldeco', 'Cinzel Decorative', 'serif'],
  // manuscritas
  ['pacifico', 'Pacifico', 'mao'],
  ['dancing', 'Dancing Script', 'mao'],
  ['greatvibes', 'Great Vibes', 'mao'],
  ['satisfy', 'Satisfy', 'mao'],
  ['kaushan', 'Kaushan Script', 'mao'],
  ['marker', 'Permanent Marker', 'mao'],
  ['shadows', 'Shadows Into Light', 'mao'],
  ['sacramento', 'Sacramento', 'mao'],
  ['amatic', 'Amatic SC', 'mao'],
  ['indie', 'Indie Flower', 'mao'],
  ['gochi', 'Gochi Hand', 'mao'],
  ['patrick', 'Patrick Hand', 'mao'],
  ['yellowtail', 'Yellowtail', 'mao'],
  ['rocksalt', 'Rock Salt', 'mao'],
  ['homemade', 'Homemade Apple', 'mao'],
  ['kalam', 'Kalam', 'mao'],
  ['caveatbrush', 'Caveat Brush', 'mao'],
  ['reenie', 'Reenie Beanie', 'mao'],
  ['schoolbell', 'Schoolbell', 'mao'],
  ['architects', 'Architects Daughter', 'mao'],
  ['mrdafoe', 'Mr Dafoe', 'mao'],
  ['parisienne', 'Parisienne', 'mao'],
  ['allura', 'Allura', 'mao'],
  ['covered', 'Covered By Your Grace', 'mao'],
  ['knewave', 'Knewave', 'mao'],
  ['sedgwick', 'Sedgwick Ave Display', 'mao', 'Sedgwick Ave'],
  ['comicneue', 'Comic Neue', 'mao'],
  ['gaegu', 'Gaegu', 'mao'],
  // decorativas
  ['lobster', 'Lobster', 'display'],
  ['righteous', 'Righteous', 'display'],
  ['bungee', 'Bungee', 'display'],
  ['orbitron', 'Orbitron', 'display'],
  ['audiowide', 'Audiowide', 'display'],
  ['chakra', 'Chakra Petch', 'display'],
  ['monoton', 'Monoton', 'display'],
  ['pressstart', 'Press Start 2P', 'display', 'Press Start'],
  ['fredoka', 'Fredoka', 'display'],
  ['bowlby', 'Bowlby One', 'display'],
  ['rubikmono', 'Rubik Mono One', 'display'],
  ['blackops', 'Black Ops One', 'display'],
  ['shrikhand', 'Shrikhand', 'display'],
  ['chango', 'Chango', 'display'],
  ['bagel', 'Bagel Fat One', 'display'],
  ['pixelify', 'Pixelify Sans', 'display'],
  ['silkscreen', 'Silkscreen', 'display'],
  ['jersey', 'Jersey 15', 'display', 'Jersey'],
  ['tiltneon', 'Tilt Neon', 'display'],
  ['michroma', 'Michroma', 'display'],
  ['krona', 'Krona One', 'display'],
  ['syncopate', 'Syncopate', 'display'],
  ['oxanium', 'Oxanium', 'display'],
  ['graduate', 'Graduate', 'display'],
  ['bangers', 'Bangers', 'display'],
  ['reggae', 'Reggae One', 'display'],
  ['modak', 'Modak', 'display'],
  ['chewy', 'Chewy', 'display'],
  ['baloo', 'Baloo 2', 'display'],
  ['limelight', 'Limelight', 'display'],
  ['poiret', 'Poiret One', 'display'],
  ['fredericka', 'Fredericka the Great', 'display'],
  ['cabinsketch', 'Cabin Sketch', 'display'],
  ['stardos', 'Stardos Stencil', 'display'],
  ['rye', 'Rye', 'display'],
  ['wetpaint', 'Rubik Wet Paint', 'display'],
  ['spraypaint', 'Rubik Spray Paint', 'display'],
  ['pirata', 'Pirata One', 'display'],
  ['unifraktur', 'UnifrakturMaguntia', 'display'],
  ['unifrakturcook', 'UnifrakturCook', 'display'],
  ['grenze', 'Grenze Gotisch', 'display'],
  ['doto', 'Doto', 'display'],
  // monoespaçadas
  ['jetbrains', 'JetBrains Mono', 'mono'],
  ['spacemono', 'Space Mono', 'mono'],
  ['plexmono', 'IBM Plex Mono', 'mono', 'Plex Mono'],
  ['firacode', 'Fira Code', 'mono'],
  ['robotomono', 'Roboto Mono', 'mono'],
  ['courier', 'Courier Prime', 'mono'],
  ['specialelite', 'Special Elite', 'mono'],
  ['geistmono', 'Geist Mono', 'mono'],
  ['vt323', 'VT323', 'mono'],
  ['sharetech', 'Share Tech Mono', 'mono'],
  ['dotgothic', 'DotGothic16', 'mono'],
]
/** As que só escrevem os textos traduzidos, nas escritas que as da lista não têm (fonteNo, mais abaixo): não aparecem para escolher. */
const LISTA_ESCRITAS: [string, string, CatFonte][] = [
  ['notojp', 'Noto Sans JP', 'sans'],
  ['notoserifjp', 'Noto Serif JP', 'serif'],
  ['yusei', 'Yusei Magic', 'mao'],
  ['notosc', 'Noto Sans SC', 'sans'],
  ['notoserifsc', 'Noto Serif SC', 'serif'],
  ['mashan', 'Ma Shan Zheng', 'mao'],
  ['kuaile', 'ZCOOL KuaiLe', 'display'],
  ['notokr', 'Noto Sans KR', 'sans'],
  ['blackhan', 'Black Han Sans', 'impacto'],
  ['notoserifkr', 'Noto Serif KR', 'serif'],
  ['jua', 'Jua', 'display'],
  ['cairo', 'Cairo', 'sans'],
  ['lalezar', 'Lalezar', 'display'],
  ['amiri', 'Amiri', 'serif'],
  ['ruqaa', 'Aref Ruqaa', 'mao'],
  ['heebo', 'Heebo', 'sans'],
  ['frankruhl', 'Frank Ruhl Libre', 'serif'],
  ['martel', 'Martel', 'serif'],
  ['trirong', 'Trirong', 'serif'],
  ['mali', 'Mali', 'mao'],
  ['sofiaxc', 'Sofia Sans Extra Condensed', 'impacto'],
  ['mynerve', 'Mynerve', 'mao'],
]
/** Os pesos de cada família no Google Fonts (de 100 a 900; "a-b" = todos de a a b). Sem nome aqui: só o 400. */
const PESOS_FAM: Record<string, string> = {
  // (as asiáticas vêm em mais de cem arquivos por peso: só os pesos que fazem falta)
  notojp: '400,700,900',
  notoserifjp: '400,700,900',
  notosc: '400,700,900',
  notoserifsc: '400,700,900',
  notokr: '400,700,900',
  notoserifkr: '400,700,900',
  cairo: '300-900',
  amiri: '400,700',
  ruqaa: '400,700',
  heebo: '100-900',
  frankruhl: '300-900',
  martel: '200,300,400,600,700,800,900',
  trirong: '100-900',
  mali: '200-700',
  sofiaxc: '100-900',
  poppins: '100-900',
  inter: '100-900',
  montserrat: '100-900',
  jakarta: '200-800',
  space: '300-700',
  oswald: '200-700',
  playfair: '400-900',
  caveat: '400-700',
  dmsans: '100-900',
  manrope: '200-800',
  outfit: '100-900',
  sora: '100-800',
  urbanist: '100-900',
  lexend: '100-900',
  figtree: '300-900',
  rubik: '300-900',
  nunito: '200-900',
  worksans: '100-900',
  raleway: '100-900',
  lato: '100,300,400,700,900',
  opensans: '300-800',
  roboto: '100-900',
  archivo: '100-900',
  redhat: '300-900',
  kanit: '100-900',
  barlow: '100-900',
  josefin: '100-700',
  quicksand: '300-700',
  mulish: '200-900',
  syne: '400-800',
  spartan: '100-900',
  epilogue: '100-900',
  onest: '100-900',
  barlowcond: '100-900',
  teko: '300-700',
  bigshoulders: '100-900',
  passion: '400,700,900',
  robotocond: '100-900',
  sairacond: '100-900',
  merriweather: '300-900',
  lora: '400-700',
  baskerville: '400-700',
  cormorant: '300-700',
  bodoni: '400-900',
  fraunces: '100-900',
  cinzel: '400-900',
  robotoslab: '100-900',
  zillaslab: '300,400,500,600,700',
  ebgaramond: '400-800',
  crimson: '200-900',
  dancing: '400-700',
  amatic: '400,700',
  orbitron: '400-900',
  chakra: '300,400,500,600,700',
  fredoka: '300-700',
  jetbrains: '100-800',
  spacemono: '400,700',
  plexmono: '100,200,300,400,500,600,700',
  firacode: '300-700',
  robotomono: '100-700',
  courier: '400,700',
  geist: '100-900',
  geistmono: '100-900',
  hanken: '100-900',
  bricolage: '200-800',
  funnel: '300-800',
  unbounded: '200-900',
  newsreader: '200-800',
  pixelify: '400-700',
  silkscreen: '400,700',
  intertight: '100-900',
  jost: '100-900',
  plexsans: '100-700',
  rajdhani: '300-700',
  comfortaa: '300-700',
  archivonarrow: '400-700',
  sairaextra: '100-900',
  londrina: '100,300,400,900',
  bigstencil: '100-900',
  oldstandard: '400,700',
  cinzeldeco: '400,700,900',
  kalam: '300,400,700',
  comicneue: '300,400,700',
  gaegu: '300,400,700',
  syncopate: '400,700',
  oxanium: '200-800',
  baloo: '400-800',
  cabinsketch: '400,700',
  stardos: '400,700',
  unifrakturcook: '700',
  grenze: '100-900',
  doto: '100-900',
}
/** As que têm o itálico desenhado. */
const COM_ITALICO = new Set(['instrument', 'newsreader', 'playfair', 'fraunces', 'cormorant', 'lora', 'ebgaramond', 'crimson', 'dmserif', 'bodoni', 'baskerville', 'merriweather', 'intertight', 'jost', 'oldstandard'])
/** Os pesos que a família tem (para escolher a variação e pedir só esses ao Google). */
function pesosDe(id: string): number[] {
  const s = PESOS_FAM[id]
  if (!s) return [400]
  const ab = s.split('-')
  if (ab.length === 2) {
    const out: number[] = []
    for (let w = +ab[0]; w <= +ab[1]; w += 100) out.push(w)
    return out
  }
  return s.split(',').map(Number)
}
const comoFonte = ([id, fam, c, n]: [string, string, CatFonte, string?]): FonteMo => ({ id, fam, c, n: n || fam, pesos: pesosDe(id), ...(COM_ITALICO.has(id) && { ital: true }) })
export const MO_FONTES: FonteMo[] = LISTA.map(comoFonte)
export const IDS_FONTES: ReadonlySet<string> = new Set(MO_FONTES.map((f) => f.id))
/** Todas, com as dos textos traduzidos. */
export const TODAS_FONTES: FonteMo[] = [...MO_FONTES, ...LISTA_ESCRITAS.map(comoFonte)]
const PORID = new Map(TODAS_FONTES.map((f) => [f.id, f]))
export const fonteMo = (id: string | undefined) => PORID.get(id ?? '') || MO_FONTES[0]

// ---------- os textos traduzidos ----------
type Escrita = 'latim' | 'viet' | 'ciri' | 'grego' | 'deva' | 'thai' | 'heb' | 'arab' | 'ja' | 'zh' | 'ko'
/** A escrita dos idiomas que usam letras além das do português. */
const ESCRITA: Record<string, Escrita> = {
  pl: 'latim', tr: 'latim', cs: 'latim', ro: 'latim', hu: 'latim', vi: 'viet', ru: 'ciri', uk: 'ciri', el: 'grego', hi: 'deva', th: 'thai', he: 'heb', ar: 'arab', ja: 'ja', zh: 'zh', ko: 'ko',
}
/** As fontes da lista que têm cada escrita (com "não" na frente, as que não têm). */
const TEM: Record<Escrita, string> = {
  latim: 'não satisfy marker gochi rocksalt homemade reenie schoolbell comicneue londrina orbitron bowlby graduate chewy cabinsketch stardos unifraktur unifrakturcook sharetech prata',
  viet: 'inter montserrat jakarta space oswald playfair manrope lexend nunito worksans raleway opensans roboto archivo kanit barlow josefin quicksand mulish spartan epilogue onest geist hanken bricolage unbounded intertight plexsans varela comfortaa anton barlowcond fjalla bigshoulders alfaslab robotocond sairacond archivonarrow sairaextra dela paytone bigstencil merriweather lora cormorant fraunces prata robotoslab ebgaramond crimson newsreader oldstandard pacifico dancing greatvibes amatic patrick allura sedgwick lobster bungee chakra blackops tiltneon bangers reggae baloo grenze jetbrains spacemono plexmono robotomono geistmono vt323 dotgothic',
  ciri: 'inter montserrat oswald playfair caveat manrope rubik nunito raleway opensans roboto mulish onest geist unbounded intertight jost plexsans comfortaa russo robotocond dela merriweather lora cormorant prata robotoslab ebgaramond oldstandard pacifico greatvibes amatic lobster pressstart rubikmono pixelify reggae poiret wetpaint spraypaint jetbrains plexmono firacode robotomono geistmono dotgothic',
  grego: 'inter manrope opensans roboto syne onest intertight plexsans comfortaa robotocond dela lora bodoni robotoslab ebgaramond pressstart jetbrains firacode robotomono',
  deva: 'poppins rajdhani teko kalam modak baloo',
  thai: 'kanit chakra',
  heb: 'rubik opensans varela amatic fredoka wetpaint spraypaint',
  arab: 'rubik',
  ja: 'dela reggae dotgothic',
  zh: '',
  ko: 'gaegu bagel',
}
/** A parecida, para as que não têm: das modernas, das grossas, das estreitas, das com serifa, das manuscritas, das decorativas e das monoespaçadas. */
const PARECIDA: Record<Escrita, [string, string, string, string, string, string, string]> = {
  latim: ['montserrat', 'montserrat', 'oswald', 'playfair', 'patrick', 'baloo', 'jetbrains'],
  viet: ['montserrat', 'montserrat', 'oswald', 'playfair', 'patrick', 'baloo', 'jetbrains'],
  ciri: ['montserrat', 'montserrat', 'sofiaxc', 'playfair', 'caveat', 'rubik', 'jetbrains'],
  grego: ['manrope', 'inter', 'sofiaxc', 'ebgaramond', 'mynerve', 'inter', 'jetbrains'],
  deva: ['poppins', 'baloo', 'teko', 'martel', 'kalam', 'baloo', 'poppins'],
  thai: ['kanit', 'kanit', 'kanit', 'trirong', 'mali', 'chakra', 'chakra'],
  heb: ['heebo', 'heebo', 'heebo', 'frankruhl', 'amatic', 'fredoka', 'heebo'],
  arab: ['cairo', 'cairo', 'cairo', 'amiri', 'ruqaa', 'lalezar', 'cairo'],
  ja: ['notojp', 'dela', 'notojp', 'notoserifjp', 'yusei', 'reggae', 'notojp'],
  zh: ['notosc', 'notosc', 'notosc', 'notoserifsc', 'mashan', 'kuaile', 'notosc'],
  ko: ['notokr', 'blackhan', 'blackhan', 'notoserifkr', 'gaegu', 'jua', 'notokr'],
}
const TEM_IDS = Object.fromEntries(Object.entries(TEM).map(([k, v]) => [k, new Set(v.split(' '))])) as Record<Escrita, Set<string>>
const ESTREITAS = new Set('oswald bebas anton barlowcond teko fjalla bigshoulders staatliches robotocond sairacond archivonarrow sairaextra specialcond bigstencil londrina sofiaxc'.split(' '))
const ORDEM: Record<CatFonte, number> = { sans: 0, impacto: 1, serif: 3, mao: 4, display: 5, mono: 6 }
/** Letras que toda fonte tem: as do português, a pontuação e o euro. */
const DE_TODAS = /[^\u0000-\u00ff\u0131\u0152\u0153\u2000-\u206f\u20ac\u2122]/
/**
 * A fonte e o peso para um texto traduzido. A letra do template quase nunca tem o japonês, o árabe ou o hindi, e a que o sistema põe no lugar é fina e
 * igual para todos: cada uma ganha a parecida dela naquela escrita. As que só têm um peso (Anton, Dela Gothic) são grossas, embora ele se chame 400.
 */
export function fonteNo(id: string, peso: number, idioma: string | undefined, texto: string): { id: string; peso: number } {
  const e = idioma ? ESCRITA[idioma] : undefined
  if (!e || !DE_TODAS.test(texto)) return { id, peso }
  const tem = TEM_IDS[e]
  if (tem.has('não') ? !tem.has(id) : tem.has(id)) return { id, peso }
  const f = fonteMo(id)
  const grossa = f.pesos.length === 1 && (f.c === 'impacto' || f.c === 'display')
  return { id: PARECIDA[e][f.c === 'impacto' && ESTREITAS.has(f.id) ? 2 : ORDEM[f.c]], peso: grossa ? 900 : peso }
}
/** As que desenham a escrita delas menor do que o latino (quanto aumentar). */
export const AUMENTO: Record<string, number> = { amiri: 1.24, ruqaa: 1.12, martel: 1.1, lalezar: 1.08, teko: 1.06, mali: 1.06, trirong: 1.06 }
/** Quanto a linha cresce nas escritas que sobem ou descem mais que a nossa. */
export const altoDaLinha = (idioma: string | undefined): number => ({ latim: 1.04, viet: 1.1, ciri: 1, grego: 1, deva: 1.2, thai: 1.22, heb: 1, arab: 1.14, ja: 1.1, zh: 1.1, ko: 1.08 })[ESCRITA[idioma ?? ''] ?? 'ciri']
// cada família na sua própria folha: uma que falhe não derruba as outras. Pede os pesos que ela tem (PESOS_FAM); se o
// Google recusar, só 400 e 700, e por fim o peso padrão dela.
const folhas = new Map<string, Promise<void>>()
const pesosUrl = (f: FonteMo) => [
  ...(f.ital ? [f.pesos.length > 1 ? ':ital,wght@' + [0, 1].flatMap((i) => f.pesos.map((p) => i + ',' + p)).join(';') : ':ital@0;1'] : []),
  ...(f.pesos.length > 1 ? [':wght@' + f.pesos.join(';')] : []),
  ':wght@400;700',
  '',
]
/** Liga a folha do Google Fonts de uma família (uma vez só); resolve quando ela chega (ou desiste). */
export function ligarFonte(f: FonteMo): Promise<void> {
  if (typeof document === 'undefined') return Promise.resolve()
  let p = folhas.get(f.id)
  if (!p) {
    p = new Promise<void>((ok) => {
      const urls = pesosUrl(f)
      const tenta = (i: number) => {
        const l = document.createElement('link')
        l.rel = 'stylesheet'
        l.dataset.moFonte = f.id
        l.href = 'https://fonts.googleapis.com/css2?family=' + f.fam.replace(/ /g, '+') + urls[i] + '&display=swap'
        l.onload = () => ok()
        l.onerror = () => {
          l.remove()
          if (i + 1 < urls.length) tenta(i + 1)
          else ok()
        }
        document.head.appendChild(l)
      }
      tenta(0)
    })
    folhas.set(f.id, p)
  }
  return p
}
/** Liga as folhas de todas as fontes (a lista de fontes mostra cada nome na própria fonte). */
export function ligarFontes() {
  for (const f of MO_FONTES) void ligarFonte(f)
}

const pedidas = new Set<string>()
/** A família pronta para o canvas. Na primeira vez que um peso é usado, pede o arquivo dele (quando chega, as medidas são refeitas). */
export function familiaMo(id: string, peso: number, ital = false): string {
  const f = fonteMo(id)
  const k = f.id + peso + (ital ? 'i' : '')
  if (!pedidas.has(k)) {
    pedidas.add(k)
    void carregarFonte(f, peso, ital)
  }
  return '"' + f.fam + '",' + RESERVA
}
/** O arquivo de um peso da fonte: resolve quando ele chega (ou desiste). */
export async function carregarFonte(f: FonteMo, peso: number, ital = false): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return
  await ligarFonte(f)
  await document.fonts.load((ital ? 'italic ' : '') + peso + ' 40px "' + f.fam + '"').catch(() => undefined)
}
/** Os textos em outra escrita já pedidos (a letra e o texto) e os que ainda estão chegando. */
const comLetras = new Set<string>()
const chegando = new Set<Promise<unknown>>()
/**
 * Os arquivos das letras deste texto: cada fonte vem dividida (o latino, o cirílico, o grego…), e só o latino é baixado sem ninguém pedir. `css` = a letra
 * como vai no canvas. O que a fonte não tem, o sistema escreve com uma dele.
 */
export function pedirLetras(css: string, texto: string) {
  if (typeof document === 'undefined' || !document.fonts || !/[^\u0000-\u00ff\u2000-\u206f\u20ac]/.test(texto)) return
  // (o tamanho não muda o arquivo)
  const letra = css.replace(/[\d.]+px/, '40px')
  const k = letra + '|' + texto
  if (comLetras.has(k)) return
  comLetras.add(k)
  // (a primeira da pilha: a Poppins está em todas, como reserva)
  const fam = letra.match(/"([^"]+)"/)?.[1]
  const f = TODAS_FONTES.find((x) => x.fam === fam)
  const p = (f ? ligarFonte(f) : Promise.resolve()).then(() => document.fonts.load(letra, texto)).catch(() => undefined)
  chegando.add(p)
  void p.finally(() => chegando.delete(p))
}
/** Todas as letras pedidas já chegaram (ou desistiram), e o que foi medido antes delas é medido de novo. */
export async function letrasProntas(): Promise<void> {
  if (!chegando.size) return
  await Promise.all(chegando)
  versaoFontes.v++
}
/** Muda quando uma fonte acaba de chegar: as medidas de texto guardadas não valem mais. */
export const versaoFontes = { v: 0 }
if (typeof document !== 'undefined') document.fonts?.addEventListener?.('loadingdone', () => void versaoFontes.v++)
