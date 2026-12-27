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
/** Os pesos de cada família no Google Fonts (de 100 a 900; "a-b" = todos de a a b). Sem nome aqui: só o 400. */
const PESOS_FAM: Record<string, string> = {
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
export const MO_FONTES: FonteMo[] = LISTA.map(([id, fam, c, n]) => ({ id, fam, c, n: n || fam, pesos: pesosDe(id), ...(COM_ITALICO.has(id) && { ital: true }) }))
export const IDS_FONTES: ReadonlySet<string> = new Set(MO_FONTES.map((f) => f.id))
export const fonteMo = (id: string | undefined) => MO_FONTES.find((f) => f.id === id) || MO_FONTES[0]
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
/** Muda quando uma fonte acaba de chegar: as medidas de texto guardadas não valem mais. */
export const versaoFontes = { v: 0 }
if (typeof document !== 'undefined') document.fonts?.addEventListener?.('loadingdone', () => void versaoFontes.v++)
