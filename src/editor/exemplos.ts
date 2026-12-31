// O exemplo ao lado de cada pergunta de "Editar o vídeo todo com Zivo IA" (Questao.tsx): uma cena do Zivo, em três
// momentos. No tipo de vídeo, cada um tem o dele, que aparece com o mouse em cima do cartão: diz o mesmo que vai no recado (pede, no
// escolhasIA.ts). Nas cores, a cena usa as que a pessoa escolheu. Mudou o que uma escolha faz: mude aqui também.
import type { Esquema } from '../core/kits'
import type { CenaDados, Peca, Pose } from './cenaDados'
import { PALETAS, type AbaEscolha } from './escolhasIA'

export interface Exemplo {
  cena: CenaDados
}

const MOTION = 'var(--cor-motion)'
const ABRE = 'var(--cor-abre)'
const TRILHA = 'var(--cor-trilha)'
const VIDEO = '#6f86b8'
const TODA = { x: 0, y: 0, w: 100, h: 100 }
const EM_PE = { x: 36, y: 5, w: 28, h: 90 }
const zivo: Peca = { t: 'pessoa', de: TODA }
type Lugar = [x: number, y: number, w: number, h: number]

const diz = (txt: string, em?: Peca['em']): Peca => ({ t: 'balao', txt, de: { x: 60, y: 7, w: 37, h: 24 }, em })
const some = (q: number) => ({ [q]: { o: 0 } })
/** Entra no quadro q (e sai no ate). */
const entra = (p: Pick<Peca, 't' | 'txt' | 'pe'> & { cl?: string }, [x, y, w, h]: Lugar, q: number, ate?: number, mais?: Peca['em']): Peca => {
  const { cl, ...resto } = p
  const de: Pose = { x, y, w, h, cl, o: q ? 0 : 1, s: q ? 0.7 : 1, on: true }
  return { ...resto, de, em: { ...mais, ...(q ? { [q]: { ...mais?.[q], o: 1, s: 1 } } : {}), ...(ate ? { [ate]: { ...mais?.[ate], o: 0 } } : {}) } }
}
const texto = (txt: string, cl: string, l: Lugar, q: number, ate?: number, mais?: Peca['em']) => entra({ t: 'titulo', txt, cl }, l, q, ate, mais)
const linha = (txt: string, cl: string, l: Lugar, q: number, ate?: number) => entra({ t: 'barra', txt, cl }, l, q, ate)
/** Ele numa imagem que cobre a tela, do quadro q ao ate. */
const imagem = (mundo: Pose['mundo'], q: number, ate?: number, em?: Peca['em']): Peca => ({ t: 'foto', de: { ...TODA, mundo, o: q ? 0 : 1 }, em: { ...em, ...(q ? { [q]: { ...em?.[q], o: 1 } } : {}), ...(ate ? { [ate]: { ...em?.[ate], o: 0 } } : {}) } })
const onda = (cl: string, v: number, em?: Peca['em'], o = 1): Peca => ({ t: 'onda', de: { x: 5, y: 66, w: 90, h: 30, cl, v, o }, em })
const cena = (quadros: number[], ...pecas: Peca[]): CenaDados => ({ quadros, pecas })
const Q = [0, 1, 1, 2]

/** Um para cada tipo de vídeo (os nomes são os de TIPOS_VIDEO). */
export const EXEMPLO_TIPO: Record<string, Exemplo> = {
  redes: {
    cena: cena(
      Q,
      { t: 'pessoa', de: { ...TODA, o: 0.22, s: 1.3 } },
      { t: 'pessoa', pe: true, de: EM_PE, em: { 1: { s: 1.2 }, 2: { s: 1 } } },
      ...['Olha', 'isso!'].map((txt, i): Peca => ({ t: 'palavra', txt, de: { x: 37 + i * 12.5, y: 70, w: 13, h: 13, cl: '#ffd84a', o: 0 }, em: { 1: { o: 1, on: i === 0 }, 2: { on: i === 1 }, 3: { o: 0 } } })),
      { t: 'foto', pe: true, de: { ...EM_PE, mundo: 'heroi', o: 0 }, em: { 3: { o: 1 } } },
      texto('UAU!', MOTION, [31, 14, 38, 19], 3),
    ),
  },
  youtube: {
    cena: {
      ...cena(
        Q,
        zivo,
        imagem('cinema', 0, 1),
        texto('Canal do Zivo', ABRE, [20, 62, 60, 26], 0, 1),
        texto('3 passos', MOTION, [62, 9, 35, 22], 1, 3),
        linha('Gravar', MOTION, [66, 36, 31, 14], 2, 3),
        linha('Publicar', ABRE, [66, 54, 31, 14], 2, 3),
        { t: 'botao', txt: 'Inscreva-se', de: { x: 28, y: 73, w: 44, h: 19, o: 0 }, em: { 3: { o: 1, on: true } } },
      ),
      mouse: { 3: { x: 58, y: 84 } },
    },
  },
  vlog: {
    cena: cena([0, 0, 1, 2], imagem('montanha', 0, undefined, { 1: { mundo: 'surf' }, 3: { mundo: 'cozinha' } }), texto('Praia, 10h', MOTION, [5, 68, 46, 24], 2, 3), onda(TRILHA, 20, { 3: { o: 1, v: 90 } }, 0)),
  },
  gameplay: {
    cena: cena(Q, zivo, imagem('jogo', 1, 3, { 2: { s: 1.18 } }), texto('Fase 3', MOTION, [5, 9, 33, 22], 2, 3), diz('Bora jogar?', { 1: { o: 0 }, 3: { o: 1, txt: 'Ganhei!' } })),
  },
  tutorial: {
    cena: {
      ...cena(
        Q,
        { t: 'painel', de: { x: 3, y: 5, w: 94, h: 90 } },
        ...[0, 1, 2, 3].map((i): Peca => ({ t: 'barra', de: { x: 6, y: 12 + i * 20, w: 11, h: 16, cl: VIDEO }, em: { 1: { on: i === 1 }, 2: { on: i === 2 } } })),
        { t: 'foto', de: { x: 20, y: 12, w: 74, h: 76, mundo: 'pintura' } },
        texto('Passo 1', MOTION, [58, 8, 38, 22], 1, 3, { 2: { txt: 'Passo 2' } }),
        texto('Ctrl + Z', ABRE, [34, 66, 44, 25], 3),
      ),
      mouse: { 0: { x: 60, y: 60 }, 1: { x: 12, y: 41, clica: true }, 2: { x: 12, y: 61, clica: true }, 3: { x: 70, y: 48 } },
    },
  },
  aula: {
    cena: cena(Q, zivo, diz('Hoje: ondas', { 1: { o: 0 } }), linha('1. O vento', MOTION, [61, 14, 36, 18], 1, 3), linha('2. A maré', ABRE, [61, 37, 36, 18], 2, 3), texto('Maré = Lua', MOTION, [20, 68, 60, 25], 3)),
  },
  review: {
    cena: cena(Q, imagem('detetive', 0, undefined, { 0: { s: 1.18 }, 1: { s: 1 } }), linha('Leve', '#12b886', [5, 68, 42, 24], 1, 3), linha('Caro', '#e8364f', [53, 68, 42, 24], 2, 3), texto('Nota 9', MOTION, [29, 63, 42, 30], 3)),
  },
  podcast: {
    cena: cena(
      Q,
      { t: 'pessoa', de: { ...TODA, mundo: 'podcast' } },
      texto('Zivo, surfista', ABRE, [5, 70, 48, 22], 0, 1),
      texto('“Caí 20 vezes”', MOTION, [20, 71, 60, 24], 1, 3),
      { t: 'barra', de: { x: 21, y: 72, w: 58, h: 22, cl: '#140d33', on: true, o: 0 }, em: { 3: { o: 1 } } },
      ...['e', 'levantei'].map((txt, i): Peca => ({ t: 'palavra', txt, de: { x: [26, 35][i], y: 72.5, w: [12, 42][i], h: 21, cl: '#ffd84a', o: 0, on: i === 1 }, em: { 3: { o: 1 } } })),
    ),
  },
  vendas: {
    cena: {
      ...cena(Q, zivo, texto('Pronto em 5 min', MOTION, [17, 67, 66, 26], 0, 1), imagem('cozinha', 1, 3, { 2: { s: 1.15 } }), diz('Quer uma?', { 0: { o: 0 }, 3: { o: 1 } }), { t: 'botao', txt: 'Comprar agora', de: { x: 24, y: 72, w: 52, h: 20, o: 0 }, em: { 3: { o: 1, on: true } } }),
      mouse: { 3: { x: 62, y: 84 } },
    },
  },
  institucional: {
    cena: cena(Q, zivo, imagem('foguete', 0, 1), texto('Zivo Foguetes', ABRE, [20, 66, 60, 26], 0, 1), texto('120 voos', MOTION, [60, 10, 37, 24], 1, 3), linha('0 atrasos', ABRE, [60, 40, 37, 17], 2, 3), imagem('espaco', 3), texto('Zivo Foguetes', ABRE, [20, 66, 60, 26], 3)),
  },
  historia: {
    cena: cena(Q, zivo, diz('Eu tinha medo…', { 1: { o: 0 } }), imagem('montanha', 1, undefined, { 2: { s: 1.2 }, 3: { mundo: 'heroi', s: 1 } }), onda(TRILHA, 14, { 1: { o: 1, v: 24 }, 2: { v: 46 }, 3: { v: 100 } }, 0)),
  },
}

const cores = ([a, b, c]: Esquema): Exemplo => ({
  cena: cena([0, 1, 2], zivo, texto('3 dicas', a, [60, 9, 37, 27], 0), linha('Vá cedo', b, [64, 41, 33, 17], 1), { t: 'marca', de: { x: 64, y: 64, w: 0, h: 5, cl: c }, em: { 2: { w: 33 } } }, { t: 'marca', de: { x: 5, y: 86, w: 0, h: 6, cl: c }, em: { 2: { w: 90 } } }),
})

const EXEMPLO: Record<Exclude<AbaEscolha, 'cores'>, Exemplo> = {
  // (sem um tipo escolhido: quem escolhe é a IA)
  estilo: {
    cena: cena(
      Q,
      zivo,
      diz('Escolhe pra mim?', { 1: { o: 0 } }),
      ...['Aula', 'Vlog', 'Vendas'].map((txt, i) => linha(txt, i === 1 ? MOTION : VIDEO, [66, 14 + i * 25, 30, 20], 1, 3)),
      { t: 'anel', de: { x: 64.5, y: 36.5, w: 33, h: 25, o: 0, cl: '#fff' }, em: { 2: { o: 1 }, 3: { o: 0 } } },
      imagem('surf', 3),
      texto('Vlog', MOTION, [5, 66, 36, 26], 3),
    ),
  },
  trilha: {
    cena: cena(Q, zivo, imagem('show', 0, 3), onda(TRILHA, 14, { 1: { v: 60 }, 2: { v: 100 }, 3: { v: 26 } }), diz('Fui surfar!', { 0: { o: 0 }, 3: { o: 1 } })),
  },
  motions: {
    cena: cena(Q, zivo, diz('A receita é…', { 1: { txt: '3 ovos' }, 2: { txt: '1 banana' }, 3: { o: 0 } }), texto('3 ovos', MOTION, [4, 45, 29, 21], 1), linha('1 banana', ABRE, [4, 71, 29, 17], 2), { t: 'anel', de: { x: 37, y: 13, w: 27, h: 60, o: 0, cl: '#fff' }, em: { 3: { o: 1 } } }),
  },
  legendas: {
    cena: cena(
      [0, 1, 1, 2],
      zivo,
      diz('Bora surfar!', some(3)),
      { t: 'barra', de: { x: 17, y: 68, w: 66, h: 25, cl: '#140d33', on: true } },
      ...['Bora', 'surfar!'].map((txt, i): Peca => ({ t: 'palavra', txt, de: { x: [20, 42][i], y: 69.5, w: [22, 38][i], h: 22, cl: '#ffd84a' }, em: { 1: { on: i === 0 }, 2: { on: i === 1 }, 3: { on: true } } })),
    ),
  },
  midias: {
    cena: cena(Q, zivo, diz('Fui surfar!', some(1)), imagem('surf', 1, undefined, { 2: { mundo: 'cozinha' }, 3: { mundo: 'surf' } }), onda('#fff', 20, { 3: { o: 1, v: 84 } }, 0)),
  },
}

/** O exemplo da pergunta. tipo e cores = o que está escolhido, ou com o mouse em cima. */
export function exemploDe(aba: AbaEscolha, tipo = '', esquema: Esquema | null = null): Exemplo {
  if (aba === 'cores') return cores(esquema ?? (PALETAS[0].c as Esquema))
  return (aba === 'estilo' && EXEMPLO_TIPO[tipo]) || EXEMPLO[aba]
}
