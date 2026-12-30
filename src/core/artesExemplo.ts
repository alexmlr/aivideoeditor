// As artes de exemplo da criação da abertura (feitas por nós): mostram a animação de cada movimento antes de a pessoa enviar a arte dela.
import { ARTE_, type ArteAbertura, type LogoArte } from './arteAbertura'
import type { FormaKit } from './formasKit'
import { contraste, KITS, legivel, sobreCor, type CoresKit, type FichaKit, type FontesKit } from './kits'

const FORMAS = {
  flor: 'M50 28C43 -8.5 100.1 19.1 67.2 36.3C91.3 8 105.4 69.9 71.4 54.9C108.6 56.1 69 105.7 59.5 69.8C81.7 99.6 18.3 99.6 40.5 69.8C31 105.7 -8.6 56.1 28.6 54.9C-5.4 69.9 8.7 8 32.8 36.3C-0.1 19.1 57 -8.5 50 28ZM60 50C60 44.5 55.5 40 50 40C44.5 40 40 44.5 40 50C40 55.5 44.5 60 50 60C55.5 60 60 55.5 60 50Z',
  faisca: 'M50 0Q55 45 100 50Q55 55 50 100Q45 55 0 50Q45 45 50 0Z',
  raio: 'M60 0L16 56L46 56L36 100L84 38L54 38L72 0Z',
  folha: 'M47 4C8 22 6 74 47 97ZM53 4C92 22 94 74 53 97Z',
  onda: 'M2 50C12 14 24 14 34 50C44 86 56 86 66 50C76 14 88 14 98 50',
  arco: 'M4 92L4 54C4 -8 96 -8 96 54L96 92L78 92L78 54C78 16 22 16 22 54L22 92ZM32 92L32 54C32 30 68 30 68 54L68 92Z',
  cursor: 'M14 6L88 44L55 55L43 90Z',
  mais: 'M36 4L64 4L64 36L96 36L96 64L64 64L64 96L36 96L36 64L4 64L4 36L36 36Z',
  sol: 'M50 1L58.5 18.1L74.5 7.6L73.3 26.7L92.4 25.5L81.9 41.5L99 50L81.9 58.5L92.4 74.5L73.3 73.3L74.5 92.4L58.5 81.9L50 99L41.5 81.9L25.5 92.4L26.7 73.3L7.6 74.5L18.1 58.5L1 50L18.1 41.5L7.6 25.5L26.7 26.7L25.5 7.6L41.5 18.1Z',
  disco: 'M98 50C98 76.5 76.5 98 50 98C23.5 98 2 76.5 2 50C2 23.5 23.5 2 50 2C76.5 2 98 23.5 98 50Z',
  janela: 'M4 98L4 46C4 -14 96 -14 96 46L96 98Z',
  meia: 'M2 72C2 8 98 8 98 72Z',
  gota: 'M50 2C62 26 84 44 84 66C84 86 69 98 50 98C31 98 16 86 16 66C16 44 38 26 50 2Z',
  fatia: 'M0 34L100 34C100 102 0 102 0 34ZM57.4 41.1L78.1 62Q89.7 54.5 86.9 40.9ZM53.1 45.4L52.9 74.9Q66.5 77.7 74 66.1ZM46.9 45.4L26 66.1Q33.5 77.7 47.1 74.9ZM42.6 41.1L13.1 40.9Q10.3 54.5 21.9 62Z',
  setas: 'M6 10L30 10L66 50L30 90L6 90L42 50ZM42 10L62 10L96 50L62 90L42 90L76 50Z',
  zigue: 'M2 66L20 34L38 66L56 34L74 66L92 34',
}
const LINHAS = new Set<keyof typeof FORMAS>(['onda', 'zigue'])
const f = (nome: keyof typeof FORMAS, cor: FormaKit['cor']): FormaKit => ({ d: FORMAS[nome], tipo: LINHAS.has(nome) ? 'linha' : 'cheia', cor })
const exemplo = (n: string, base: string, cores: CoresKit, fontes: FontesKit, titulo: number, formas: FormaKit[], resto: Pick<ArteAbertura, 'arranjo' | 'cenario'> & Partial<FichaKit>): ArteAbertura => {
  const { arranjo, cenario, ...kit } = resto
  const id = ARTE_ + 'ex-' + n
  const { grupo: _, ...ficha } = KITS.find((k) => k.id === base)!
  return { id, arranjo, cenario, ritmo: 'vivo', kit: { ...ficha, id, n, desc: '', cores, fontes, pesos: { ...ficha.pesos, titulo }, formas, ...kit } }
}
export const ARTES_EXEMPLO: ArteAbertura[] = [
  exemplo('Feira', 'painel', { fundo: '#fff1d9', tinta: '#2a1710', destaque: '#ff5f2e', destaque2: '#1f8f62', extra: '#ff9db0' }, { titulo: 'dela', texto: 'outfit', detalhe: 'outfit' }, 400,
    [f('fatia', 'destaque'), f('flor', 'extra'), f('folha', 'destaque2'), f('sol', 'destaque'), f('gota', 'destaque2'), f('onda', 'tinta')], { arranjo: 'moldura', cenario: 'liso', entrada: 'mola' }),
  exemplo('Arena', 'impacto', { fundo: '#190b3d', tinta: '#ffffff', destaque: '#c6ff3d', destaque2: '#ff4fd8', extra: '#58d0ff' }, { titulo: 'russo', texto: 'barlowcond', detalhe: 'barlowcond' }, 400,
    [f('raio', 'destaque'), f('mais', 'destaque2'), f('cursor', 'extra'), f('setas', 'destaque'), f('faisca', 'tinta'), f('zigue', 'destaque2')], { arranjo: 'explode', cenario: 'duas', esp: 0.01 }),
  exemplo('Ateliê', 'revista', { fundo: '#f3e7d7', tinta: '#2b201a', destaque: '#c65428', destaque2: '#36584a', extra: '#e9ab78' }, { titulo: 'playfair', texto: 'jost', detalhe: 'jost' }, 700,
    [f('janela', 'destaque'), f('folha', 'destaque2'), f('meia', 'extra'), f('disco', 'destaque'), f('flor', 'destaque2'), f('onda', 'tinta')], { arranjo: 'lado', cenario: 'liso' }),
  exemplo('Recreio', 'bloco', { fundo: '#4b36ff', tinta: '#ffffff', destaque: '#ffd22e', destaque2: '#ff5d62', extra: '#7af0c6' }, { titulo: 'fredoka', texto: 'nunito', detalhe: 'nunito' }, 700,
    [f('faisca', 'destaque'), f('arco', 'destaque2'), f('disco', 'extra'), f('onda', 'destaque'), f('flor', 'destaque2'), f('meia', 'extra')], { arranjo: 'gigante', cenario: 'estampa', placa: 'solida', traco: 0, raio: 40 }),
]
/** A abertura de exemplo com a logo da pessoa: o fundo em que a logo vive e, nos enfeites, as cores dela. */
export function exemploComLogo(logo: LogoArte): ArteAbertura {
  const pior = (f: string) => Math.min(21, ...logo.cores.map((c) => contraste(c, f)))
  const fundo = logo.fundo || (pior('#ffffff') >= pior('#101018') ? '#ffffff' : '#101018')
  const [a, b = a, c = b] = (logo.cores.length ? logo.cores : ['#7c5cff']).map((x) => legivel(x, fundo, 1.7))
  return {
    ...exemplo('Sua logo', 'vidro', { fundo, tinta: sobreCor(fundo), destaque: a, destaque2: b, extra: c }, { titulo: 'outfit', texto: 'outfit', detalhe: 'outfit' }, 700,
      [f('onda', 'destaque'), f('disco', 'destaque2'), f('faisca', 'extra')], { arranjo: 'moldura', cenario: 'degrade' }),
    logo, revela: 'luz',
  }
}
